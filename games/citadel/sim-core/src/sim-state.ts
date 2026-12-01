import type { World } from "@engine/core";
import type { OccupancyGrid } from "@engine/core";
import type { GoodType, BuildingRuntimeState, BuildingEntity } from "./entities/building";
import { getProductionDef } from "./entities/building";
import type { VillagerEntity } from "./entities/villager";
import type { Rng } from "@engine/core";
import type { SettlementTier } from "./systems/tiers";
import type { CitadelCommand } from "./snapshot/index";

export interface BuildingFireState {
  burning: boolean;
  burnTicksLeft: number;
  destroyed: boolean;
}

export interface BarterOffer {
  give: GoodType;
  giveQty: number;
  receive: GoodType;
  receiveQty: number;
}

export type Stockpiles = Record<GoodType, number>;

export function emptyStockpiles(): Stockpiles {
  return { grain: 0, flour: 0, bread: 0, wood: 0, stone: 0, planks: 0, tools: 0 };
}

export function totalGoods(s: Stockpiles): number {
  let total = 0;
  for (const k of Object.keys(s) as GoodType[]) total += s[k];
  return total;
}

export interface RaiderState {
  id: number;
  x: number;
  y: number;
  tileX: number;
  tileY: number;
  path: Array<{ x: number; y: number }>;
  pathStep: number;
  strength: number;
  resolved: boolean;
  morale?: number;
  defenseAtSpawn?: number;
  scouted?: boolean;
  intercepted?: boolean;
  leaving?: boolean;
}

export interface ArmyState {
  id: number;
  attackerId: number;
  targetPlayerId: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  tileX: number;
  tileY: number;
  path: Array<{ x: number; y: number }>;
  pathStep: number;
  strength: number;
  resolved: boolean;
}

export interface PlayerState {
  readonly id: number;

  readonly stockpiles: Stockpiles;
  readonly reliefReserve: Stockpiles;

  population: number;
  popCap: number;
  hungerDays: number;
  gameOver: boolean;

  foodSurplus: number;
  lastDayBreadStart: number;

  happiness: number;
  faithCoverage: number;
  safetyCoverage: number;
  goodsCoverage: number;

  readonly activeDecrees: Set<string>;

  traderPresent: boolean;
  readonly traderOffers: BarterOffer[];

  readonly wallTiles: Set<number>;
  readonly gateTiles: Set<number>;
  threatLevel: number;
  nextRaidTick: number;
  scoutWarned: boolean;
  raidCount: number;
  defensiveStrength: number;
  readonly raiders: RaiderState[];
  keepPosition: { x: number; y: number } | null;
  keepSacked: boolean;

  readonly fireState: Map<number, BuildingFireState>;
  sickVillagers: number;
  outbreakActive: boolean;

  tier: SettlementTier;
  peakTier: SettlementTier;

  readonly territory: Set<number>;
}

export function makePlayerState(id: number): PlayerState {
  return {
    id,
    stockpiles: emptyStockpiles(),
    reliefReserve: emptyStockpiles(),
    population: 0,
    popCap: 0,
    hungerDays: 0,
    gameOver: false,
    foodSurplus: 0,
    lastDayBreadStart: 0,
    happiness: 40,
    faithCoverage: 0,
    safetyCoverage: 0,
    goodsCoverage: 0,
    activeDecrees: new Set<string>(),
    traderPresent: false,
    traderOffers: [],
    wallTiles: new Set<number>(),
    gateTiles: new Set<number>(),
    threatLevel: 0,
    nextRaidTick: -1,
    scoutWarned: false,
    raidCount: 0,
    defensiveStrength: 0,
    raiders: [],
    keepPosition: null,
    keepSacked: false,
    fireState: new Map<number, BuildingFireState>(),
    sickVillagers: 0,
    outbreakActive: false,
    tier: "Hamlet",
    peakTier: "Hamlet",
    territory: new Set<number>(),
  };
}

export interface SimState {
  readonly width: number;
  readonly height: number;
  readonly ticksPerDay: number;
  readonly daysPerYear: number;

  readonly buildingWorld: World<BuildingEntity>;
  readonly villagerWorld: World<VillagerEntity>;

  readonly occupancy: OccupancyGrid;

  readonly roadGrid: Uint8Array;

  readonly buildingTiles: Map<number, number>;

  readonly buildingState: Map<number, BuildingRuntimeState>;

  nextVillagerId: number;

  connectivityDirty: boolean;

  readonly events: string[];

  eventsSeq: number;

  readonly rng: Rng;

  day: number;

  readonly players: PlayerState[];
  localId: number;

  readonly armies: ArmyState[];
  nextArmyId: number;

  readonly commandLog: Array<{ tick: number; command: CitadelCommand }>;
}

const MAX_EVENTS = 20;

export function pushEvent(state: SimState, msg: string): void {
  state.events.push(msg);
  while (state.events.length > MAX_EVENTS) state.events.shift();
  state.eventsSeq++;
}

export function localPlayer(state: SimState): PlayerState {
  const p = state.players.find((q) => q.id === state.localId);
  if (p === undefined) throw new Error(`no local player (id ${state.localId})`);
  return p;
}

export function playerById(state: SimState, id: number): PlayerState | undefined {
  return state.players.find((p) => p.id === id);
}

export function villagerWalkable(state: SimState, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) return false;
  const idx = ty * state.width + tx;
  return state.roadGrid[idx] === 1 || state.buildingTiles.has(idx);
}

const GLUT_WORKER_DAYS = 8;

export function removeOneVillager(state: SimState, p: PlayerState, opts: { preferRedundant?: boolean } = {}): boolean {
  const glutThreshold = GLUT_WORKER_DAYS * Math.max(1, p.population);
  const isRedundant = (v: VillagerEntity["villager"]): boolean => {
    for (const be of state.buildingWorld.query("building")) {
      const b = be.building;
      if (v.workX >= b.x && v.workX < b.x + b.w && v.workY >= b.y && v.workY < b.y + b.h) {
        const def = getProductionDef(b.type);
        return def?.outputGood !== undefined && p.stockpiles[def.outputGood] >= glutThreshold;
      }
    }
    return false;
  };

  let victimId = -1;
  let victim: VillagerEntity | null = null;
  let redundantId = -1;
  let redundant: VillagerEntity | null = null;
  for (const entity of state.villagerWorld.query("villager")) {
    if (entity.villager.ownerId !== p.id) continue;
    const vid = entity.villager.id;
    if (vid > victimId) {
      victimId = vid;
      victim = entity;
    }
    if (opts.preferRedundant === true && isRedundant(entity.villager) && vid > redundantId) {
      redundantId = vid;
      redundant = entity;
    }
  }
  if (redundant !== null) victim = redundant;
  if (victim === null) return false;
  const v = victim.villager;
  const idx = v.workY * state.width + v.workX;
  if (idx >= 0 && idx < state.width * state.height) {
    for (const be of state.buildingWorld.query("building")) {
      const b = be.building;
      if (v.workX >= b.x && v.workX < b.x + b.w && v.workY >= b.y && v.workY < b.y + b.h) {
        const bid = be.id;
        if (bid !== undefined) {
          const rs = state.buildingState.get(bid);
          if (rs !== undefined && rs.workerCount > 0) rs.workerCount--;
        }
        break;
      }
    }
  }
  state.villagerWorld.despawn(victim);
  p.population = Math.max(0, p.population - 1);
  return true;
}

export function releaseWorkersAt(state: SimState, x: number, y: number, w: number, h: number): void {
  for (const entity of state.villagerWorld.query("villager")) {
    const v = entity.villager;
    if (v.workX < x || v.workX >= x + w || v.workY < y || v.workY >= y + h) continue;
    v.fsm = "idle";
    v.carryGood = null;
    v.carryAmount = 0;
    v.ticksAtWork = 0;
    v.workX = v.homeX;
    v.workY = v.homeY;
    v.storeX = v.homeX;
    v.storeY = v.homeY;
  }
}
