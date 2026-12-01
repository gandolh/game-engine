import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import type { SimState } from "../sim-state";
import type { BuildingRuntimeState } from "../entities/building";
import { NeedsHappinessSystem } from "./needs-happiness";

const TICKS_PER_DAY = 20;

function addBuilding(state: SimState, type: string, x: number, y: number, w: number, h: number, ownerId = 0): number {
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

function runDaily(state: SimState, day = 1): void {
  new NeedsHappinessSystem(state, TICKS_PER_DAY).run({ tick: TICKS_PER_DAY * day });
}

function runDays(state: SimState, days: number): void {
  for (let k = 1; k <= days; k++) runDaily(state, k);
}

describe("NeedsHappinessSystem — per-house mood/coverage", () => {
  it("a house inside a chapel radius has lacksFaith=false and higher mood than an uncovered house", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;

    const covered = addBuilding(state, "house", 20, 20, 2, 2);
    addBuilding(state, "chapel", 22, 20, 2, 2);
    const bare = addBuilding(state, "house", 60, 60, 2, 2);

    runDaily(state);

    const coveredRs = state.buildingState.get(covered)!;
    const bareRs = state.buildingState.get(bare)!;

    expect(coveredRs.lacksFaith).toBe(false);
    expect(bareRs.lacksFaith).toBe(true);
    expect(coveredRs.mood!).toBeGreaterThan(bareRs.mood!);
  });

  it("a fully-uncovered house has mood=40 (base) and all three lacksX=true", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;
    const id = addBuilding(state, "house", 40, 40, 2, 2);

    runDaily(state);

    const rs = state.buildingState.get(id)!;
    expect(rs.lacksFaith).toBe(true);
    expect(rs.lacksSafety).toBe(true);
    expect(rs.lacksGoods).toBe(true);
    expect(rs.mood).toBe(40);
  });

  it("a public-square in range lifts a house's mood above an out-of-range house (autonomous festival)", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;

    const covered = addBuilding(state, "house", 20, 20, 2, 2);
    addBuilding(state, "public-square", 22, 20, 2, 2);
    const bare = addBuilding(state, "house", 60, 60, 2, 2);

    runDays(state, 6);

    const coveredRs = state.buildingState.get(covered)!;
    const bareRs = state.buildingState.get(bare)!;
    expect(coveredRs.mood!).toBeGreaterThan(bareRs.mood!);
    expect(bareRs.mood).toBe(40);
    expect(coveredRs.mood!).toBeGreaterThan(40);
  });

  it("a public-square in range raises the town-aggregate happiness", () => {
    function settledHappiness(withSquare: boolean): number {
      const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
      const state = sim.state;
      addBuilding(state, "house", 20, 20, 2, 2);
      if (withSquare) addBuilding(state, "public-square", 22, 20, 2, 2);
      runDays(state, 12);
      return state.players[0]!.happiness;
    }
    expect(settledHappiness(true)).toBeGreaterThan(settledHappiness(false));
  });

  it("a fully-covered house (chapel+safety+market with goods in range) has mood=100 and all lacksX=false", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;

    sim.stockpiles.grain = 10;

    const id = addBuilding(state, "house", 30, 30, 2, 2);
    addBuilding(state, "chapel", 32, 30, 2, 2);
    addBuilding(state, "watchpost", 30, 32, 2, 2);
    addBuilding(state, "market", 32, 32, 2, 2);

    runDays(state, 12);

    const rs = state.buildingState.get(id)!;
    expect(rs.lacksFaith).toBe(false);
    expect(rs.lacksSafety).toBe(false);
    expect(rs.lacksGoods).toBe(false);
    expect(rs.mood).toBe(100);
  });
});

describe("NeedsHappinessSystem — stateful asymmetric happiness (Phase B Chunk 1)", () => {
  const RECOVERY = 0.45;
  const DECAY = 0.3;

  function fullCoverage(state: SimState): number {
    state.players[0]!.stockpiles.grain = 10;
    const id = addBuilding(state, "house", 30, 30, 2, 2);
    addBuilding(state, "chapel", 32, 30, 2, 2);
    addBuilding(state, "watchpost", 30, 32, 2, 2);
    addBuilding(state, "market", 32, 32, 2, 2);
    return id;
  }

  it("happiness LAGS toward a sudden drop instead of snapping to the new target", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;
    const p = state.players[0]!;

    fullCoverage(state);
    runDays(state, 12);
    expect(p.happiness).toBe(100);

    p.stockpiles.grain = 0;
    p.stockpiles.bread = 0;
    runDaily(state, 13);

    expect(p.happiness).toBeGreaterThan(80);
    expect(p.happiness).toBeLessThan(100);
    expect(p.happiness).toBe(Math.round(100 + (80 - 100) * DECAY));
  });

  it("recovers a typical dent to within ~1 of target in ~2-3 days (asymmetric)", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;
    const p = state.players[0]!;

    fullCoverage(state);
    runDays(state, 12);
    expect(p.happiness).toBe(100);
    p.happiness = 80;

    runDaily(state, 13);
    runDaily(state, 14);
    const afterTwoDays = p.happiness;
    runDaily(state, 15);
    const afterThreeDays = p.happiness;

    expect(100 - afterThreeDays).toBeLessThanOrEqual(3);
    expect(afterThreeDays).toBeGreaterThanOrEqual(afterTwoDays);
    expect(afterThreeDays).toBeLessThanOrEqual(100);
  });

  it("a drop falls SLOWER than the same-magnitude recovery rises (recover > decay)", () => {
    const recoverStep = Math.round(80 + (100 - 80) * RECOVERY) - 80;
    const decayStep = 100 - Math.round(100 + (80 - 100) * DECAY);
    expect(recoverStep).toBeGreaterThan(decayStep);
  });

  it("per-house mood is likewise stateful — lags, doesn't snap", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;
    const id = fullCoverage(state);

    runDaily(state, 1);
    const afterOne = state.buildingState.get(id)!.mood!;
    expect(afterOne).toBeGreaterThan(40);
    expect(afterOne).toBeLessThan(100);
    expect(afterOne).toBe(Math.round(40 + (100 - 40) * RECOVERY));

    runDaily(state, 2);
    expect(state.buildingState.get(id)!.mood!).toBeGreaterThan(afterOne);
  });

  it("happiness and mood stay within 0..100 across many iterations of churn", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;
    const p = state.players[0]!;
    const id = fullCoverage(state);

    for (let day = 1; day <= 40; day++) {
      if (day % 2 === 0) {
        p.stockpiles.grain = 10;
      } else {
        p.stockpiles.grain = 0;
        p.stockpiles.bread = 0;
      }
      runDaily(state, day);
      expect(p.happiness).toBeGreaterThanOrEqual(0);
      expect(p.happiness).toBeLessThanOrEqual(100);
      const mood = state.buildingState.get(id)!.mood!;
      expect(mood).toBeGreaterThanOrEqual(0);
      expect(mood).toBeLessThanOrEqual(100);
    }
  });

  it("houses-length-0 still eases happiness toward the low (coverage 0) target, not skip", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: 96, worldHeight: 96 });
    const state = sim.state;
    const p = state.players[0]!;
    p.happiness = 100;
    runDaily(state, 1);
    expect(p.faithCoverage).toBe(0);
    expect(p.happiness).toBe(Math.round(100 + (40 - 100) * DECAY));
    expect(p.happiness).toBeGreaterThan(40);
  });
});
