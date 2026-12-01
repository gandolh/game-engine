import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import type { CitadelSimResult } from "../sim-bootstrap";
import { playerById } from "../sim-state";
import type { SimState, PlayerState } from "../sim-state";
import { getProductionDef } from "../entities/building";
import type { BuildingRuntimeState } from "../entities/building";
import type { VillagerComponent } from "../entities/villager";
import { VillagerSystem } from "./villager-system";

const OLD_GLUT_WORKER_DAYS = 8;
const OLD_TIERS: Array<[boolean, boolean, boolean]> = [
  [true, true, true],
  [true, false, true],
  [true, true, false],
  [true, false, false],
  [false, true, true],
  [false, false, true],
  [false, true, false],
  [false, false, false],
];

function oldAssign(state: SimState, v: VillagerComponent): boolean {
  const staffedTypes = new Set<string>();
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.ownerId !== v.ownerId) continue;
    const id = entity.id;
    if (id === undefined) continue;
    const rs = state.buildingState.get(id);
    if (rs !== undefined && rs.workerCount > 0) staffedTypes.add(entity.building.type);
  }
  const owner: PlayerState | undefined = playerById(state, v.ownerId);
  for (const skipGlut of [true, false]) {
    for (const [wantGoods, wantPrimary, wantUnstaffedType] of OLD_TIERS) {
      let bestId = -1;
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
        )
          continue;
        const b = entity.building;
        const cx = b.x + Math.floor(b.w / 2);
        const cy = b.y + Math.floor(b.h / 2);
        const d = Math.abs(cx - v.homeX) + Math.abs(cy - v.homeY);
        if (d < bestDist) {
          bestDist = d;
          bestId = id;
        }
      }
      if (bestId !== -1) {
        const rs = state.buildingState.get(bestId);
        if (rs !== undefined) rs.workerCount++;
        return true;
      }
    }
  }
  return false;
}

const SEED = 0xba1a5;
const TICKS_PER_DAY = 20;
const ROAD_FILLERS = 550;
const IDLE_VILLAGERS = 30;

function addBuilding(state: SimState, type: string, x: number, y: number, w = 2, h = 2): number {
  const entity = state.buildingWorld.spawn({ building: { type, x, y, w, h, ownerId: 0 } });
  const rs: BuildingRuntimeState = { outputBuffer: 0, workerCount: 0, connected: true, productionTick: 0, level: 1 };
  state.buildingState.set(entity.id!, rs);
  return entity.id!;
}

function buildMatureTown(): { sim: CitadelSimResult; B: number } {
  const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, worldWidth: 256, worldHeight: 256 });
  const state = sim.state;
  const farmId = addBuilding(state, "farm", 5, 5);
  state.buildingState.get(farmId)!.workerCount = 1;
  for (let i = 0; i < ROAD_FILLERS; i++) addBuilding(state, "road", 10 + (i % 200), 20 + Math.floor(i / 200), 1, 1);
  let B = 0;
  for (const _e of state.buildingWorld.query("building")) B++;
  for (let i = 0; i < IDLE_VILLAGERS; i++) {
    state.villagerWorld.spawn({
      villager: {
        id: state.nextVillagerId++,
        ownerId: 0,
        homeX: 100 + i,
        homeY: 100,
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
      },
    });
  }
  return { sim, B };
}

function instrumentBuildingQuery(sim: CitadelSimResult): { count: () => number; stop: () => void } {
  const q = sim.state.buildingWorld.query("building");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test-only instrumentation of an instance's own iterator
  const target = q as any;
  const original: () => Iterator<unknown> = target[Symbol.iterator].bind(q);
  let visits = 0;
  target[Symbol.iterator] = function patchedIterator(): Iterator<unknown> {
    const it = original();
    return {
      next(): IteratorResult<unknown> {
        const r = it.next();
        if (!r.done) visits++;
        return r;
      },
      return(v?: unknown): IteratorResult<unknown> {
        return it.return ? it.return(v) : { value: v, done: true };
      },
    };
  };
  return {
    count: () => visits,
    stop: () => {
      target[Symbol.iterator] = original;
    },
  };
}

describe("VillagerSystem — per-tick assign() scan volume (audit-09)", () => {
  it("30 permanently-idle villagers no longer scale the scan with (villagers x tiers x B)", () => {
    const oldTown = buildMatureTown();
    expect(oldTown.B).toBe(ROAD_FILLERS + 1);
    const oldProbe = instrumentBuildingQuery(oldTown.sim);
    for (const entity of oldTown.sim.state.villagerWorld.query("villager")) {
      oldAssign(oldTown.sim.state, entity.villager);
    }
    const oldPerTickVisits = oldProbe.count();
    oldProbe.stop();

    const { sim, B } = buildMatureTown();
    expect(B).toBe(ROAD_FILLERS + 1);

    const probe = instrumentBuildingQuery(sim);
    const sys = new VillagerSystem(sim.state);

    sys.run({ tick: 0 });
    const firstTickVisits = probe.count();

    sys.run({ tick: 1 });
    const secondTickVisits = probe.count() - firstTickVisits;

    probe.stop();

    // eslint-disable-next-line no-console -- an audit line the run prints on purpose
    console.log(
      `[audit-09] B=${B}, villagers=${IDLE_VILLAGERS}, ` +
        `MEASURED old-code visits for one tick's worth of attempts=${oldPerTickVisits}, ` +
        `new cold-cache first-idle-tick visits=${firstTickVisits}, ` +
        `new steady-state (backed-off) tick visits=${secondTickVisits}`,
    );

    expect(oldPerTickVisits).toBeGreaterThan(200_000);

    expect(secondTickVisits).toBeLessThan(5);
    expect(secondTickVisits).toBeLessThan(oldPerTickVisits);

    expect(firstTickVisits).toBeLessThan(oldPerTickVisits);
    expect(firstTickVisits).toBeLessThan(3 * B);
  });
});
