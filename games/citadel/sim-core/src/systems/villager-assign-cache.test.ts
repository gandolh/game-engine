import { describe, it, expect } from "vitest";
import { bootstrapSim, loadFromSave } from "../sim-bootstrap";
import type { CitadelSimResult } from "../sim-bootstrap";
import { localPlayer, playerById } from "../sim-state";
import type { SimState, PlayerState } from "../sim-state";
import { getProductionDef } from "../entities/building";
import type { BuildingRuntimeState } from "../entities/building";
import type { VillagerComponent } from "../entities/villager";
import { VillagerSystem } from "./villager-system";

const SEED = 0x51a55;
const TICKS_PER_DAY = 20;

function addBuilding(state: SimState, type: string, x: number, y: number, w = 2, h = 2, ownerId = 0): number {
  const entity = state.buildingWorld.spawn({ building: { type, x, y, w, h, ownerId } });
  const rs: BuildingRuntimeState = {
    outputBuffer: 0,
    workerCount: 0,
    connected: true,
    productionTick: 0,
    level: 1,
  };
  state.buildingState.set(entity.id!, rs);
  return entity.id!;
}

function addIdleVillager(state: SimState, homeX: number, homeY: number, ownerId = 0): VillagerComponent {
  const v: VillagerComponent = {
    id: state.nextVillagerId++,
    ownerId,
    homeX,
    homeY,
    workX: 0,
    workY: 0,
    storeX: 0,
    storeY: 0,
    fsm: "idle",
    pathX: [],
    pathY: [],
    pathStep: 0,
    carryGood: null,
    carryAmount: 0,
    ticksAtWork: 0,
  };
  state.villagerWorld.spawn({ villager: v });
  return v;
}

function buildScenario(): {
  sim: CitadelSimResult;
  farmAId: number;
  farmBId: number;
  millId: number;
  chapelId: number;
} {
  const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
  const state = sim.state;

  for (let i = 0; i < 15; i++) addBuilding(state, "road", 60 + i, 60, 1, 1);

  const farmAId = addBuilding(state, "farm", 10, 10);
  const farmBId = addBuilding(state, "farm", 30, 10);
  const millId = addBuilding(state, "mill", 10, 30);
  const chapelId = addBuilding(state, "chapel", 30, 30);
  addBuilding(state, "storehouse", 50, 50);

  addIdleVillager(state, 21, 11);
  addIdleVillager(state, 29, 11);
  addIdleVillager(state, 29, 31);
  addIdleVillager(state, 33, 31);
  addIdleVillager(state, 33, 29);

  return { sim, farmAId, farmBId, millId, chapelId };
}

const OLD_GLUT_WORKER_DAYS = 8;

function oldFirstStore(state: SimState, ownerId: number): { x: number; y: number } | null {
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.ownerId !== ownerId) continue;
    const def = getProductionDef(entity.building.type);
    if (def?.isStorage === true) {
      const b = entity.building;
      return { x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) };
    }
  }
  return null;
}

function oldTryAssignPass(
  state: SimState,
  v: VillagerComponent,
  staffedTypes: Set<string>,
  tiers: ReadonlyArray<readonly [boolean, boolean, boolean]>,
  owner: PlayerState | undefined,
  skipGlut: boolean,
): boolean {
  for (const [wantGoods, wantPrimary, wantUnstaffedType] of tiers) {
    let best: { id: number; x: number; y: number; w: number; h: number } | null = null;
    let bestDist = Infinity;
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== v.ownerId) continue;
      const id = entity.id;
      if (id === undefined) continue;
      const rs = state.buildingState.get(id);
      if (rs === undefined || !rs.connected) continue;
      const def = getProductionDef(entity.building.type);
      if (def === undefined || def.workerSlots <= 0) continue;
      if (rs.workerCount >= def.workerSlots) continue;
      const producesGoods = def.outputGood !== undefined || def.inputGood !== undefined;
      if (wantGoods !== producesGoods) continue;
      const isPrimary = def.inputGood === undefined;
      if (wantPrimary !== isPrimary) continue;
      const typeStaffed = staffedTypes.has(entity.building.type);
      if (wantUnstaffedType !== !typeStaffed) continue;
      if (
        skipGlut &&
        typeStaffed &&
        def.outputGood !== undefined &&
        owner !== undefined &&
        owner.stockpiles[def.outputGood] >= OLD_GLUT_WORKER_DAYS * Math.max(1, owner.population)
      ) {
        continue;
      }
      const b = entity.building;
      const cx = b.x + Math.floor(b.w / 2);
      const cy = b.y + Math.floor(b.h / 2);
      const d = Math.abs(cx - v.homeX) + Math.abs(cy - v.homeY);
      if (d < bestDist) {
        bestDist = d;
        best = { id, x: b.x, y: b.y, w: b.w, h: b.h };
      }
    }
    if (best !== null) {
      const rs = state.buildingState.get(best.id);
      if (rs === undefined) return false;
      rs.workerCount++;
      v.workX = best.x + Math.floor(best.w / 2);
      v.workY = best.y + Math.floor(best.h / 2);
      const store = oldFirstStore(state, v.ownerId);
      if (store !== null) {
        v.storeX = store.x;
        v.storeY = store.y;
      } else {
        v.storeX = v.workX;
        v.storeY = v.workY;
      }
      return true;
    }
  }
  return false;
}

function oldAssign(state: SimState, v: VillagerComponent): boolean {
  const staffedTypes = new Set<string>();
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.ownerId !== v.ownerId) continue;
    const id = entity.id;
    if (id === undefined) continue;
    const rs = state.buildingState.get(id);
    if (rs !== undefined && rs.workerCount > 0) staffedTypes.add(entity.building.type);
  }
  const tiers: Array<[boolean, boolean, boolean]> = [
    [true, true, true],
    [true, false, true],
    [true, true, false],
    [true, false, false],
    [false, true, true],
    [false, false, true],
    [false, true, false],
    [false, false, false],
  ];
  const owner = playerById(state, v.ownerId);
  if (oldTryAssignPass(state, v, staffedTypes, tiers, owner, true)) return true;
  return oldTryAssignPass(state, v, staffedTypes, tiers, owner, false);
}

interface AssignLogEntry {
  readonly id: number;
  readonly assigned: boolean;
  readonly workX: number;
  readonly workY: number;
  readonly storeX: number;
  readonly storeY: number;
}

function runAllIdle(state: SimState, assignFn: (v: VillagerComponent) => boolean): AssignLogEntry[] {
  const log: AssignLogEntry[] = [];
  for (const entity of state.villagerWorld.query("villager")) {
    const v = entity.villager;
    if (v.fsm !== "idle") continue;
    const assigned = assignFn(v);
    log.push({ id: v.id, assigned, workX: v.workX, workY: v.workY, storeX: v.storeX, storeY: v.storeY });
  }
  return log;
}

describe("audit-09 — VillagerSystem candidate cache equivalence", () => {
  it("produces IDENTICAL assignments in IDENTICAL order to the old uncached scan", () => {
    const oldScenario = buildScenario();
    const newScenario = buildScenario();

    const oldLog = runAllIdle(oldScenario.sim.state, (v) => oldAssign(oldScenario.sim.state, v));

    const sys = new VillagerSystem(newScenario.sim.state);
    const assignDirect = (sys as unknown as { assign: (v: VillagerComponent) => boolean }).assign.bind(sys);
    const newLog = runAllIdle(newScenario.sim.state, assignDirect);

    expect(newLog).toEqual(oldLog);
    expect(oldLog).toHaveLength(5);
    expect(oldLog.filter((e) => e.assigned)).toHaveLength(4);
    expect(oldLog.filter((e) => !e.assigned)).toHaveLength(1);

    for (const id of [oldScenario.farmAId, oldScenario.farmBId, oldScenario.millId, oldScenario.chapelId]) {
      const oldRs = oldScenario.sim.state.buildingState.get(id);
      const newRs = newScenario.sim.state.buildingState.get(id);
      expect(newRs?.workerCount).toBe(oldRs?.workerCount);
    }

    const byId = new Map(newLog.map((e) => [e.id, e]));
    const [vTie, v2, v3, v4, v5] = [...newScenario.sim.state.villagerWorld.query("villager")].map((e) => e.villager.id);
    expect(byId.get(vTie!)).toMatchObject({ workX: 11, workY: 11 });
    expect(byId.get(v2!)).toMatchObject({ workX: 11, workY: 31 });
    expect(byId.get(v3!)).toMatchObject({ workX: 31, workY: 11 });
    expect(byId.get(v4!)).toMatchObject({ workX: 31, workY: 31 });
    expect(byId.get(v5!)).toMatchObject({ assigned: false });
  });

  it("stays identical when a glut-skip forces the fallback (no-skip-glut) pass", () => {
    const buildReal = (): { sim: CitadelSimResult; farmId: number; farm2Id: number } => {
      const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, worldWidth: 64, worldHeight: 64 });
      const state = sim.state;
      const farmId = addBuilding(state, "farm", 10, 10);
      state.buildingState.get(farmId)!.workerCount = 1;
      const farm2Id = addBuilding(state, "farm", 14, 10);
      const owner = playerById(state, 0)!;
      owner.population = 1;
      owner.stockpiles.grain = OLD_GLUT_WORKER_DAYS * Math.max(1, owner.population) + 5;
      addIdleVillager(state, 10, 10);
      return { sim, farmId, farm2Id };
    };

    const oldS = buildReal();
    const newS = buildReal();

    const oldLog = runAllIdle(oldS.sim.state, (v) => oldAssign(oldS.sim.state, v));
    const sys = new VillagerSystem(newS.sim.state);
    const assignDirect = (sys as unknown as { assign: (v: VillagerComponent) => boolean }).assign.bind(sys);
    const newLog = runAllIdle(newS.sim.state, assignDirect);

    expect(newLog).toEqual(oldLog);
    expect(oldLog[0]?.assigned).toBe(true);
    expect(oldLog[0]).toMatchObject({ workX: 15, workY: 11 });
  });

  it("an idle villager backs off after a failed attempt and retries the next sim day, not every tick", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, worldWidth: 64, worldHeight: 64 });
    const state = sim.state;
    addIdleVillager(state, 5, 5);
    state.day = 0;

    const sys = new VillagerSystem(state);
    let calls = 0;
    const real = (sys as unknown as { assign: (v: VillagerComponent) => boolean }).assign.bind(sys);
    (sys as unknown as { assign: (v: VillagerComponent) => boolean }).assign = (v: VillagerComponent) => {
      calls++;
      return real(v);
    };

    for (let t = 0; t < 5; t++) sys.run({ tick: t });
    expect(calls).toBe(1);

    state.day = 1;
    sys.run({ tick: 100 });
    expect(calls).toBe(2);

    sys.run({ tick: 101 });
    expect(calls).toBe(2);
  });
});

function buildMillTown(): CitadelSimResult {
  const sim = bootstrapSim({ seed: 0xc17ade1, ticksPerDay: TICKS_PER_DAY });
  const tiles = Array.from({ length: 36 }, (_, i) => ({ x: 10 + i, y: 13 }));
  sim.commands.enqueue({ type: "placeRoad", payload: { tiles } });
  const buildings = [
    ["storehouse", 10, 11],
    ["farm", 14, 14],
    ["farm", 18, 14],
    ["mill", 22, 14],
    ["bakery", 25, 14],
    ["house", 28, 14],
    ["house", 32, 14],
  ] as const;
  for (const [buildingType, x, y] of buildings) {
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType, x, y } });
  }
  return sim;
}

function runTicks(sim: CitadelSimResult, from: number, to: number): void {
  for (let tick = from; tick < to; tick++) sim.scheduler.tick({ tick });
}

function millAt(sim: CitadelSimResult, x: number): number {
  for (const entity of sim.state.buildingWorld.query("building")) {
    if (entity.building.type === "mill" && entity.building.x === x) {
      return sim.state.buildingState.get(entity.id!)!.workerCount;
    }
  }
  throw new Error(`no mill at x ${x}`);
}

function replaceMillWhilePaused(sim: CitadelSimResult, tick: number): void {
  sim.commands.enqueue({ type: "demolish", payload: { x: 22, y: 14 } });
  sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "mill", x: 36, y: 14 } });
  sim.applyCommands({ tick });
}

describe("a building replaced during one pause", () => {
  const PAUSE = 30 * TICKS_PER_DAY;

  it("the new mill has a worker on the next day, with the building count unchanged", () => {
    const sim = buildMillTown();
    runTicks(sim, 0, PAUSE);
    expect(millAt(sim, 22)).toBeGreaterThan(0);
    const before = sim.getBuildings().length;

    replaceMillWhilePaused(sim, PAUSE);
    expect(sim.getBuildings()).toHaveLength(before);
    expect(millAt(sim, 36)).toBe(0);

    runTicks(sim, PAUSE, PAUSE + TICKS_PER_DAY);
    expect(millAt(sim, 36)).toBeGreaterThan(0);
  });

  it("a save that holds such a pause loads and gives the new mill its worker", () => {
    const sim = buildMillTown();
    runTicks(sim, 0, PAUSE);
    replaceMillWhilePaused(sim, PAUSE);
    runTicks(sim, PAUSE, PAUSE + TICKS_PER_DAY);

    const loaded = loadFromSave(sim.serializeSave(PAUSE + TICKS_PER_DAY));

    expect(millAt(loaded, 36)).toBeGreaterThan(0);
  });
});

describe("demolishing a house", () => {
  it("lowers the room for people by what the house held", () => {
    const sim = buildMillTown();
    runTicks(sim, 0, 1);
    const before = localPlayer(sim.state).popCap;

    sim.commands.enqueue({ type: "demolish", payload: { x: 28, y: 14 } });
    runTicks(sim, 1, 2);

    expect(localPlayer(sim.state).popCap).toBe(before - getProductionDef("house")!.housingCapacity!);
  });
});
