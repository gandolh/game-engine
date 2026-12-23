import { Scheduler, World, CommandQueue, CommandSystem, OccupancyGrid, createRng } from "@engine/core";
import type { System, SimContext } from "@engine/core";
import type { CitadelCommand, BuildingSnapshot, RenderSnapshot, CitadelSave, CitadelTown } from "./snapshot/index";
import { DayClockSystem } from "./systems/day-clock";
import { TierSystem, tierAtLeast, unlockTier } from "./systems/tiers";
import {
  generateTerrain,
  findCoreBox,
  CORE_BOX_W,
  WORLD_WIDTH as DEFAULT_WORLD_WIDTH,
  WORLD_HEIGHT as DEFAULT_WORLD_HEIGHT,
} from "./world/terrain";
import type { TerrainGrid } from "./world/terrain";
import type { BuildingEntity, BuildingRuntimeState, GoodType } from "./entities/building";
import { getProductionDef, effectiveHousingCapacity, upgradeCost, BUILDING_MAX_LEVEL } from "./entities/building";
import type { VillagerEntity } from "./entities/villager";
import type { SimState, Stockpiles, ArmyState } from "./sim-state";
import { pushEvent, makePlayerState, localPlayer, playerById, releaseWorkersAt } from "./sim-state";
import { RoadConnectivitySystem } from "./systems/road-connectivity";
import { TerritorySystem, DEFAULT_TERRITORY_RADIUS } from "./systems/territory";
import { ProductionSystem } from "./systems/production";
import { VillagerSystem } from "./systems/villager-system";
import { ImmigrationSystem } from "./systems/immigration";
import { NeedsHappinessSystem } from "./systems/needs-happiness";
import { TraderSystem } from "./systems/trader";
import { RaidSpawnSystem, computeRaiderPath } from "./systems/raid-spawn";
import { ArmySystem } from "./systems/army";
import { RaiderMovementSystem } from "./systems/raider-movement";
import { SiegeResolutionSystem } from "./systems/siege-resolution";
import { dropBuildingState, FireSystem } from "./systems/fire-system";
import { DiseaseSystem } from "./systems/disease-system";
import {
  placeOne,
  placeDragged,
  describeReject,
  createPlacementContext,
  rebakeWalkable,
  removeBuildingTiles,
} from "./systems/placement";
import { getBuildings, getSnapshot } from "./snapshot-builder";

export interface CitadelSimOptions {
  seed: number;
  ticksPerDay: number;
  startDay?: number;
  worldWidth?: number;
  worldHeight?: number;
  enforceTerritory?: boolean;
  territoryRadius?: number;
  multiplayer?: boolean;
  chargeBuildCost?: boolean;
  startingStock?: Partial<Record<GoodType, number>>;
  cozyThreats?: boolean;
  enableArmy?: boolean;
  seedTown?: boolean;
  deferThreatsUntilBuildings?: number;
}

function creditStock(stock: Stockpiles, grant: Partial<Record<GoodType, number>>): void {
  for (const g of Object.keys(grant) as GoodType[]) {
    stock[g] += grant[g] ?? 0;
  }
}

const DAYS_PER_YEAR = 16;

export interface CitadelSimResult {
  scheduler: Scheduler;
  dayClock: DayClockSystem;
  terrain: TerrainGrid;
  world: World<BuildingEntity>;
  villagerWorld: World<VillagerEntity>;
  commands: CommandQueue<CitadelCommand>;
  applyCommands(ctx: SimContext): void;
  getBuildings(): readonly BuildingSnapshot[];
  getSnapshot(tick?: number): RenderSnapshot;
  /** Global goods pool (live reference). */
  stockpiles: Stockpiles;
  population: number;
  gameOver: boolean;
  roadGrid: Uint8Array;
  walkable: Uint8Array;
  state: SimState;
  serializeSave(currentTick: number): CitadelSave & { readonly town: CitadelTown };
}

export function loadFromSave(save: CitadelSave): CitadelSimResult {
  const sim = bootstrapSim({
    seed: save.seed,
    ticksPerDay: save.ticksPerDay,
    startDay: save.startDay,
    chargeBuildCost: save.chargeBuildCost ?? false,
    cozyThreats: save.cozyThreats ?? true,
    enableArmy: save.enableArmy ?? false,
    multiplayer: save.multiplayer ?? false,
    ...(save.worldWidth !== undefined ? { worldWidth: save.worldWidth } : {}),
    ...(save.worldHeight !== undefined ? { worldHeight: save.worldHeight } : {}),
    seedTown: save.seedTown ?? false,
    deferThreatsUntilBuildings: save.deferThreatsUntilBuildings ?? 0,
    ...(save.startingStock !== undefined ? { startingStock: save.startingStock } : {}),
  });

  const byTick = new Map<number, CitadelCommand[]>();
  for (const entry of save.commandLog) {
    let list = byTick.get(entry.tick);
    if (list === undefined) {
      list = [];
      byTick.set(entry.tick, list);
    }
    list.push(entry.command);
  }

  for (let tick = 0; tick < save.currentTick; tick++) {
    const cmds = byTick.get(tick);
    if (cmds !== undefined) {
      for (const cmd of cmds) {
        sim.commands.enqueue(cmd);
      }
    }
    sim.scheduler.tick({ tick });
  }

  const pausedCommands = byTick.get(save.currentTick);
  if (pausedCommands !== undefined) {
    for (const cmd of pausedCommands) sim.commands.enqueue(cmd);
    sim.applyCommands({ tick: save.currentTick });
  }

  return sim;
}

export function bootstrapSim(opts: CitadelSimOptions): CitadelSimResult {
  const { seed, ticksPerDay } = opts;

  const WORLD_WIDTH = opts.worldWidth ?? DEFAULT_WORLD_WIDTH;
  const WORLD_HEIGHT = opts.worldHeight ?? DEFAULT_WORLD_HEIGHT;

  const enforceTerritory = opts.enforceTerritory ?? false;
  const territoryRadius = opts.territoryRadius ?? DEFAULT_TERRITORY_RADIUS;
  const multiplayer = opts.multiplayer ?? false;
  const chargeBuildCost = opts.chargeBuildCost ?? false;
  const startingStock = opts.startingStock;
  const cozyThreats = opts.cozyThreats ?? true;
  const enableArmy = opts.enableArmy ?? false;
  const seedTown = opts.seedTown ?? false;
  const deferThreatsUntilBuildings = opts.deferThreatsUntilBuildings ?? 0;

  const terrain = generateTerrain(seed, WORLD_WIDTH, WORLD_HEIGHT);

  const buildingWorld = new World<BuildingEntity>();
  const villagerWorld = new World<VillagerEntity>();

  const occupancy = new OccupancyGrid(WORLD_WIDTH, WORLD_HEIGHT);

  const state: SimState = {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    ticksPerDay,
    daysPerYear: DAYS_PER_YEAR,
    buildingWorld,
    villagerWorld,
    occupancy,
    roadGrid: new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT),
    buildingTiles: new Map<number, number>(),
    buildingState: new Map<number, BuildingRuntimeState>(),
    nextVillagerId: 1,
    connectivityDirty: true,
    events: [],
    eventsSeq: 0,
    rng: createRng(seed).fork("citadel-sim"),
    day: 0,
    players: [makePlayerState(0)],
    localId: 0,
    armies: [],
    nextArmyId: 1,
    commandLog: [],
  };

  if (startingStock !== undefined) {
    for (const p of state.players) creditStock(p.stockpiles, startingStock);
  }

  const placementCtx = createPlacementContext({ state, terrain, chargeBuildCost, enforceTerritory, multiplayer });

  const commands = new CommandQueue<CitadelCommand>();
  const commandSystem = new CommandSystem<CitadelCommand>(commands);

  function logged<T extends CitadelCommand["type"]>(
    type: T,
    handler: (cmd: Extract<CitadelCommand, { type: T }>, ctx: import("@engine/core").SimContext) => void,
  ): void {
    commandSystem.register(type, (cmd, ctx) => {
      state.commandLog.push({ tick: ctx.tick, command: cmd });
      handler(cmd, ctx);
    });
  }

  logged("placeBuilding", (cmd) => {
    const r = placeOne(placementCtx, cmd.payload.buildingType, cmd.payload.x, cmd.payload.y);
    if (r !== "ok") {
      const msg = describeReject(state, cmd.payload.buildingType, r);
      if (msg !== null) pushEvent(state, msg);
    }
  });

  logged("placeRoad", (cmd) => {
    placeDragged(placementCtx, "road", cmd.payload.tiles);
  });

  logged("placeWall", (cmd) => {
    placeDragged(placementCtx, "wall", cmd.payload.tiles);
  });

  logged("trade", (cmd) => {
    const lp = localPlayer(state);
    const { give, giveQty, receive, receiveQty } = cmd.payload;
    if (!lp.traderPresent) return;
    const offer = lp.traderOffers.find(
      (o) => o.give === give && o.giveQty === giveQty && o.receive === receive && o.receiveQty === receiveQty,
    );
    if (offer === undefined) return;
    const have = lp.stockpiles[offer.give];
    if (have < offer.giveQty) return;
    lp.stockpiles[offer.give] = have - offer.giveQty;
    const received = offer.receiveQty;
    lp.stockpiles[offer.receive] = lp.stockpiles[offer.receive] + received;
    pushEvent(state, `Day ${state.day}: traded ${offer.giveQty} ${offer.give} for ${received} ${offer.receive}.`);
  });

  logged("demolish", (cmd) => {
    const { x, y } = cmd.payload;
    for (const entity of buildingWorld.query("building")) {
      const b = entity.building;
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
        if (b.ownerId !== localPlayer(state).id) break;
        const prod = getProductionDef(b.type);
        const owner = playerById(state, b.ownerId);
        removeBuildingTiles(state, b.x, b.y, b.w, b.h);
        if (prod?.isRoad === true) {
          state.roadGrid[b.y * WORLD_WIDTH + b.x] = 0;
        }
        if (prod?.isGate !== true) {
          const freedFp = { x: b.x, y: b.y, w: b.w, h: b.h };
          occupancy.remove(freedFp);
          rebakeWalkable(placementCtx, "roads", freedFp);
        }
        if (owner !== undefined && prod?.isHousing === true && prod.housingCapacity !== undefined) {
          const rs = entity.id !== undefined ? state.buildingState.get(entity.id) : undefined;
          owner.popCap = Math.max(0, owner.popCap - effectiveHousingCapacity(prod, rs?.level ?? 1));
        }
        if (owner !== undefined && prod?.isGate === true) {
          owner.gateTiles.delete(b.y * WORLD_WIDTH + b.x);
        }
        if (owner !== undefined && prod?.isWall === true) {
          owner.wallTiles.delete(b.y * WORLD_WIDTH + b.x);
        }
        if (owner !== undefined && prod?.isKeep === true) {
          owner.keepPosition = null;
        }
        releaseWorkersAt(state, b.x, b.y, b.w, b.h);
        if (entity.id !== undefined) dropBuildingState(state, entity.id);
        buildingWorld.despawn(entity);
        state.connectivityDirty = true;
        break;
      }
    }
  });

  logged("upgradeBuilding", (cmd) => {
    const { x, y } = cmd.payload;
    for (const entity of buildingWorld.query("building")) {
      const b = entity.building;
      if (!(x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) continue;

      if (b.ownerId !== localPlayer(state).id) return;

      const prod = getProductionDef(b.type);
      if (prod === undefined) return;
      const owner = playerById(state, b.ownerId);
      if (owner === undefined) return;
      const rs = entity.id !== undefined ? state.buildingState.get(entity.id) : undefined;
      if (rs === undefined) return;

      const level = rs.level;
      if (level >= BUILDING_MAX_LEVEL) {
        pushEvent(state, `Day ${state.day}: ${b.type} is already at max level.`);
        return;
      }

      const nextLevel = level + 1;
      const reqTier = level === 1 ? "Village" : "Town";
      if (!tierAtLeast(unlockTier(owner), reqTier)) {
        pushEvent(state, `Day ${state.day}: upgrading ${b.type} to L${nextLevel} requires ${reqTier} tier.`);
        return;
      }

      const cost = upgradeCost(b.type, nextLevel);
      for (const [good, qty] of Object.entries(cost)) {
        if (qty === undefined) continue;
        if (owner.stockpiles[good as GoodType] < qty) {
          const parts = Object.entries(cost)
            .map(([g, q]) => `${q ?? 0} ${g}`)
            .join(", ");
          pushEvent(state, `Day ${state.day}: not enough materials to upgrade ${b.type} (need ${parts}).`);
          return;
        }
      }

      for (const [good, qty] of Object.entries(cost)) {
        if (qty === undefined) continue;
        owner.stockpiles[good as GoodType] -= qty;
      }

      rs.level = nextLevel;
      if (prod.isHousing === true && prod.housingCapacity !== undefined) {
        owner.popCap += effectiveHousingCapacity(prod, nextLevel) - effectiveHousingCapacity(prod, level);
      }
      pushEvent(state, `Day ${state.day}: upgraded ${b.type} to L${nextLevel}.`);
      return;
    }
  });

  logged("launchAttack", (cmd) => {
    if (!enableArmy) {
      pushEvent(state, `Day ${state.day}: armies are disabled in this game.`);
      return;
    }
    const attacker = localPlayer(state);
    const { targetX, targetY, strength } = cmd.payload;
    if (strength <= 0) return;
    if (attacker.keepPosition === null) {
      pushEvent(state, `Day ${state.day}: no town hall to launch an army from.`);
      return;
    }
    if (attacker.stockpiles.tools < strength) {
      pushEvent(state, `Day ${state.day}: not enough tools to field an army (need ${strength}).`);
      return;
    }
    let target: BuildingEntity | undefined;
    for (const entity of buildingWorld.query("building")) {
      const b = entity.building;
      if (targetX >= b.x && targetX < b.x + b.w && targetY >= b.y && targetY < b.y + b.h) {
        target = entity;
        break;
      }
    }
    if (target === undefined) {
      pushEvent(state, `Day ${state.day}: no building to attack at (${targetX}, ${targetY}).`);
      return;
    }
    const defenderId = target.building.ownerId;
    if (defenderId === attacker.id) return;
    const defender = playerById(state, defenderId);
    if (defender === undefined) return;

    attacker.stockpiles.tools -= strength;
    const spawn = attacker.keepPosition;
    const path =
      computeRaiderPath(spawn.x, spawn.y, target.building.x, target.building.y, state, defender, terrain) ?? [];
    const army: ArmyState = {
      id: state.nextArmyId++,
      attackerId: attacker.id,
      targetPlayerId: defenderId,
      targetX: target.building.x,
      targetY: target.building.y,
      x: spawn.x,
      y: spawn.y,
      tileX: spawn.x,
      tileY: spawn.y,
      path,
      pathStep: 0,
      strength,
      resolved: false,
    };
    state.armies.push(army);
    pushEvent(
      state,
      `Day ${state.day + 1}: player ${attacker.id} launched an army (str ${strength}) at player ${defenderId}'s ${target.building.type}.`,
    );
  });

  logged("gift", (cmd) => {
    const sender = localPlayer(state);
    const { to, good, amount } = cmd.payload;
    if (amount <= 0) return;
    const recipient = playerById(state, to);
    if (recipient === undefined || recipient.id === sender.id) return;
    const g = good as GoodType;
    if (sender.stockpiles[g] === undefined) return;
    if (sender.stockpiles[g] < amount) {
      pushEvent(state, `Day ${state.day}: not enough ${good} to gift (have ${sender.stockpiles[g]}, need ${amount}).`);
      return;
    }
    sender.stockpiles[g] -= amount;
    recipient.stockpiles[g] += amount;
    pushEvent(state, `Day ${state.day + 1}: player ${sender.id} gifted ${amount} ${good} to player ${to}.`);
  });

  logged("setActivePlayer", (cmd) => {
    if (playerById(state, cmd.payload.id) !== undefined) state.localId = cmd.payload.id;
  });

  const scheduler = new Scheduler();
  const dayClock = new DayClockSystem(ticksPerDay);
  if (opts.startDay !== undefined && opts.startDay > 0) {
    dayClock.day = opts.startDay;
    state.day = opts.startDay;
  }

  const daySync: System = {
    name: "DaySyncSystem",
    run(_ctx: SimContext): void {
      state.day = dayClock.day;
    },
  };

  const territorySystem = new TerritorySystem(state, territoryRadius);
  const roadConnSystem = new RoadConnectivitySystem(state);
  const productionSystem = new ProductionSystem(state);
  const villagerSystem = new VillagerSystem(state);
  const immigrationSystem = new ImmigrationSystem(state, { cozy: cozyThreats });
  const needsHappinessSystem = new NeedsHappinessSystem(state, ticksPerDay);
  const traderSystem = new TraderSystem(state, ticksPerDay);
  const fireSystem = new FireSystem(state, { cozy: cozyThreats, deferUntilBuildings: deferThreatsUntilBuildings });
  const diseaseSystem = new DiseaseSystem(state, {
    cozy: cozyThreats,
    deferUntilBuildings: deferThreatsUntilBuildings,
  });
  const raidSpawnSystem = new RaidSpawnSystem(state, terrain, { deferUntilBuildings: deferThreatsUntilBuildings });
  const raiderMovementSystem = new RaiderMovementSystem(state, terrain);
  const siegeResolutionSystem = new SiegeResolutionSystem(state, { cozy: cozyThreats });
  const armySystem = new ArmySystem(state);
  const tierSystem = new TierSystem(state);

  scheduler.stage("commands").add(commandSystem);
  scheduler.stage("clock").add(dayClock);
  scheduler.stage("clock").add(daySync);
  if (enforceTerritory) {
    scheduler.stage("connectivity").add(territorySystem);
  }
  scheduler.stage("connectivity").add(roadConnSystem);
  scheduler.stage("economy").add(productionSystem);
  scheduler.stage("villagers").add(villagerSystem);
  scheduler.stage("needs").add(needsHappinessSystem);
  scheduler.stage("trader").add(traderSystem);
  scheduler.stage("hazards").add(fireSystem);
  scheduler.stage("hazards").add(diseaseSystem);
  scheduler.stage("population").add(immigrationSystem);
  scheduler.stage("siege-spawn").add(raidSpawnSystem);
  scheduler.stage("siege-move").add(raiderMovementSystem);
  scheduler.stage("siege-resolve").add(siegeResolutionSystem);
  if (enableArmy) {
    scheduler.stage("armies").add(armySystem);
  }
  scheduler.stage("tiers").add(tierSystem);

  const SEED_CLUSTER_W = CORE_BOX_W;
  function seededLayout(
    ax: number,
    ay: number,
  ): {
    buildings: ReadonlyArray<{ type: string; x: number; y: number }>;
    roads: ReadonlyArray<{ x: number; y: number }>;
  } {
    const roadRow = ay + 3;
    return {
      buildings: [
        { type: "storehouse", x: ax, y: ay + 4 },
        { type: "farm", x: ax, y: ay },
        { type: "mill", x: ax + 4, y: ay + 1 },
        { type: "bakery", x: ax + 7, y: ay + 1 },
        { type: "house", x: ax + 10, y: ay + 1 },
      ],
      roads: Array.from({ length: SEED_CLUSTER_W }, (_v, i) => ({ x: ax + i, y: roadRow })),
    };
  }

  function seedFoundingTown(): void {
    const anchor = findCoreBox(terrain.cells, terrain.width, terrain.height);
    if (anchor === null) return;

    const layout = seededLayout(anchor.x, anchor.y);
    for (const t of layout.roads) placeOne(placementCtx, "road", t.x, t.y, false);
    for (const b of layout.buildings) placeOne(placementCtx, b.type, b.x, b.y, false);
  }

  if (seedTown) seedFoundingTown();

  void pushEvent; // exported via state mutators in systems

  return {
    scheduler,
    dayClock,
    terrain,
    world: buildingWorld,
    villagerWorld,
    commands,
    applyCommands(ctx: SimContext): void {
      commandSystem.run(ctx);
      roadConnSystem.run(ctx);
    },
    getBuildings: () => getBuildings(state),
    getSnapshot: (tick?: number) => getSnapshot(state, dayClock, multiplayer, tick),
    get stockpiles() {
      return localPlayer(state).stockpiles;
    },
    get population() {
      return localPlayer(state).population;
    },
    get gameOver() {
      return localPlayer(state).gameOver;
    },
    get roadGrid() {
      return state.roadGrid;
    },
    get walkable() {
      return placementCtx.walkable;
    },
    state,
    serializeSave(currentTick: number): CitadelSave & { readonly town: CitadelTown } {
      return {
        version: 1,
        seed,
        ticksPerDay,
        startDay: opts.startDay ?? 0,
        currentTick,
        commandLog: state.commandLog.map((e) => ({ tick: e.tick, command: e.command })),
        chargeBuildCost,
        cozyThreats,
        enableArmy,
        multiplayer,
        worldWidth: WORLD_WIDTH,
        worldHeight: WORLD_HEIGHT,
        seedTown,
        deferThreatsUntilBuildings,
        ...(startingStock !== undefined ? { startingStock } : {}),
        town: {
          people: localPlayer(state).population,
          buildings: getBuildings(state).filter((b) => b.type !== "road" && b.type !== "bridge").length,
        },
      };
    },
  };
}
