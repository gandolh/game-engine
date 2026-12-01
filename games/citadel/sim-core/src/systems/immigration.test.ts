import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import { ImmigrationSystem, shouldTrickleImmigrant } from "./immigration";
import { getProductionDef } from "../entities/building";
import type { SimState } from "../sim-state";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

describe("shouldTrickleImmigrant — the trickle-floor decision (pure, no RNG)", () => {
  const deadlock = {
    hasCapacity: true,
    unstaffedBuildings: 1,
    fed: true,
    surplusEligible: false,
    daysSinceStarveDepart: Infinity,
    daysSinceLastTrickle: Infinity,
  };

  it("fires on the canonical deadlock signature", () => {
    expect(shouldTrickleImmigrant(deadlock)).toBe(true);
  });

  it("stays OFF while the town is in deficit (not fed) — starvation stays lethal", () => {
    expect(shouldTrickleImmigrant({ ...deadlock, fed: false })).toBe(false);
  });

  it("stays OFF in the grace window right after a hunger departure", () => {
    expect(shouldTrickleImmigrant({ ...deadlock, daysSinceStarveDepart: 0 })).toBe(false);
    expect(shouldTrickleImmigrant({ ...deadlock, daysSinceStarveDepart: 5 })).toBe(false);
    expect(shouldTrickleImmigrant({ ...deadlock, daysSinceStarveDepart: 6 })).toBe(true);
  });

  it("stays OFF when the normal surplus gate is already open (it is not a booster)", () => {
    expect(shouldTrickleImmigrant({ ...deadlock, surplusEligible: true })).toBe(false);
  });

  it("stays OFF when there is no housing headroom", () => {
    expect(shouldTrickleImmigrant({ ...deadlock, hasCapacity: false })).toBe(false);
  });

  it("stays OFF when nothing is sitting unstaffed (no hands needed)", () => {
    expect(shouldTrickleImmigrant({ ...deadlock, unstaffedBuildings: 0 })).toBe(false);
  });

  it("respects the spacing — it does not fire again until IMMIGRATION_TRICKLE_DAYS elapse", () => {
    expect(shouldTrickleImmigrant({ ...deadlock, daysSinceLastTrickle: 7 })).toBe(false);
    expect(shouldTrickleImmigrant({ ...deadlock, daysSinceLastTrickle: 8 })).toBe(true);
  });
});

function spawnUnstaffed(state: SimState, type: string, x: number, y: number): void {
  const e = state.buildingWorld.spawn({ building: { type, x, y, w: 2, h: 2, ownerId: state.players[0]!.id } });
  state.buildingState.set(e.id!, { outputBuffer: 0, workerCount: 0, connected: true, productionTick: -1000, level: 1 });
}

function seedVillagers(state: SimState, n: number): void {
  const p = state.players[0]!;
  for (let i = 0; i < n; i++) {
    state.villagerWorld.spawn({
      villager: {
        id: state.nextVillagerId++,
        ownerId: p.id,
        homeX: 40,
        homeY: 40,
        workX: 40,
        workY: 40,
        storeX: 40,
        storeY: 40,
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
  p.population = n;
}

function driveImmigration(state: SimState, days: number, deficitPerDay: number): number[] {
  const imm = new ImmigrationSystem(state, { cozy: true });
  const p = state.players[0]!;
  const trace: number[] = [];
  for (let day = 0; day <= days; day++) {
    state.day = day;
    if (day > 0) p.stockpiles.bread = Math.max(0, p.population + deficitPerDay);
    imm.run({ tick: day * TICKS_PER_DAY });
    trace.push(p.population);
  }
  return trace;
}

describe("ImmigrationSystem — the break-even deadlock recovers, starvation stays lethal", () => {
  it("lifts a held break-even town out of the pop plateau via the trickle floor", () => {
    const state = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY }).state;
    const p = state.players[0]!;
    spawnUnstaffed(state, "bakery", 40, 40);
    seedVillagers(state, 6);
    p.popCap = 18;
    p.happiness = 60;
    p.stockpiles.bread = 0;

    const trace = driveImmigration(state, 44, 0);

    expect(trace[6]).toBe(6);
    expect(p.population).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < trace.length; i++) expect(trace[i]!).toBeGreaterThanOrEqual(trace[i - 1]!);
    expect(p.gameOver).toBe(false);
  });

  it("never trickles a genuinely starving town — it still dies out (gameOver)", () => {
    const state = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY }).state;
    const p = state.players[0]!;
    spawnUnstaffed(state, "bakery", 40, 40);
    seedVillagers(state, 6);
    p.popCap = 18;
    p.happiness = 60;
    p.stockpiles.bread = 0;

    const trace = driveImmigration(state, 40, -3);

    expect(Math.max(...trace)).toBe(6);
    expect(p.gameOver).toBe(true);
  });

  it("premise check — bakery is a worker-slotted producer (the thing a settler staffs)", () => {
    const def = getProductionDef("bakery");
    expect(def?.workerSlots).toBeGreaterThan(0);
    expect(def?.outputPerCycle).toBeGreaterThan(0);
  });
});
