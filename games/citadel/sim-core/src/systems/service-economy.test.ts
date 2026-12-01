import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import {
  ProductionSystem,
  bufferThrottleFactor,
  bufferServiceFactor,
  updateServiceEma,
  outputBufferCap,
  SERVICE_BONUS_BAND,
  PRODUCTIVITY_BONUS_CEIL,
} from "./production";
import { arrivalFactor } from "./immigration";
import { getProductionDef, effectiveOutputPerCycle } from "../entities/building";
import type { SimState } from "../sim-state";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;
const FLOOR = 0.6;

function spawnWoodcutter(state: SimState, x: number, y: number): number {
  const e = state.buildingWorld.spawn({
    building: { type: "woodcutter", x, y, w: 2, h: 2, ownerId: 0 },
  });
  state.buildingState.set(e.id!, {
    outputBuffer: 0,
    workerCount: 1,
    connected: true,
    productionTick: -1000,
    level: 1,
  });
  return e.id!;
}

function freshState(): SimState {
  const state = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY }).state;
  state.players[0]!.happiness = 100;
  return state;
}

describe("updateServiceEma — the rolling service signal", () => {
  it("climbs toward 1 while the buffer is drained (fill 0), never overshoots", () => {
    let ema = 0;
    for (let i = 0; i < 200; i++) ema = updateServiceEma(ema, 0);
    expect(ema).toBeGreaterThan(0.99);
    expect(ema).toBeLessThanOrEqual(1);
  });

  it("decays toward 0 while the buffer stays full (fill 1)", () => {
    let ema = 1;
    for (let i = 0; i < 200; i++) ema = updateServiceEma(ema, 1);
    expect(ema).toBeLessThan(0.01);
    expect(ema).toBeGreaterThanOrEqual(0);
  });

  it("is SUSTAINED: one drained cycle does not clear the bonus band", () => {
    expect(updateServiceEma(0, 0)).toBeLessThan(SERVICE_BONUS_BAND);
  });

  it("clamps out-of-range fill instead of running away", () => {
    expect(updateServiceEma(0.5, 5)).toBeGreaterThanOrEqual(0);
    expect(updateServiceEma(0.5, -5)).toBeLessThanOrEqual(1);
  });
});

describe("bufferServiceFactor — ONE curve, throttle and bonus never fight", () => {
  const cap = 10;

  it("above the knee it IS the Phase H throttle — a backed-up buffer earns no bonus", () => {
    for (const buffer of [7, 8, 9, 10]) {
      expect(bufferServiceFactor(buffer, cap, 1)).toBeCloseTo(bufferThrottleFactor(buffer, cap), 10);
      expect(bufferServiceFactor(buffer, cap, 1)).toBeLessThanOrEqual(1);
    }
  });

  it("below the knee an unproven building runs at exactly 1.0 (no penalty, no bonus)", () => {
    expect(bufferServiceFactor(0, cap, 0)).toBeCloseTo(1, 10);
    expect(bufferServiceFactor(0, cap, SERVICE_BONUS_BAND)).toBeCloseTo(1, 10);
  });

  it("below the knee a perfectly-served building hits the ceiling", () => {
    expect(bufferServiceFactor(0, cap, 1)).toBeCloseTo(PRODUCTIVITY_BONUS_CEIL, 10);
  });

  it("ramps smoothly across the bonus band, never stepping", () => {
    let prev = -Infinity;
    for (let i = 0; i <= 100; i++) {
      const f = bufferServiceFactor(0, cap, SERVICE_BONUS_BAND + (i / 100) * (1 - SERVICE_BONUS_BAND));
      expect(f).toBeGreaterThanOrEqual(prev);
      prev = f;
    }
    expect(prev).toBeCloseTo(PRODUCTIVITY_BONUS_CEIL, 10);
  });

  it("stays inside [floor, ceil] for every buffer × ema — the cozy floor holds", () => {
    for (let buffer = 0; buffer <= cap; buffer++) {
      for (let e = 0; e <= 10; e++) {
        const f = bufferServiceFactor(buffer, cap, e / 10);
        expect(f).toBeGreaterThanOrEqual(FLOOR);
        expect(f).toBeLessThanOrEqual(PRODUCTIVITY_BONUS_CEIL);
      }
    }
  });

  it("delivers the brief's 2.08x thriving-vs-starved spread", () => {
    const thriving = bufferServiceFactor(0, cap, 1);
    const starved = bufferServiceFactor(cap, cap, 0);
    expect(thriving / starved).toBeCloseTo(PRODUCTIVITY_BONUS_CEIL / FLOOR, 6);
    expect(thriving / starved).toBeGreaterThan(2);
  });
});

describe("ProductionSystem — a served building outproduces a starved one", () => {
  function makeClock(state: SimState, id: number) {
    const prod = new ProductionSystem(state);
    const def = getProductionDef("woodcutter")!;
    let tick = 0;
    return function run(cycles: number, drain: boolean, pinEma?: number): number {
      let total = 0;
      for (let c = 0; c < cycles; c++) {
        const rs = state.buildingState.get(id)!;
        if (pinEma !== undefined) rs.serviceEma = pinEma;
        const before = rs.outputBuffer;
        prod.run({ tick });
        tick += def.ticksPerCycle;
        total += rs.outputBuffer - before;
        if (drain) rs.outputBuffer = 0;
      }
      return total;
    };
  }

  it("the served one emits measurably more over a sustained run", () => {
    const served = freshState();
    const servedId = spawnWoodcutter(served, 14, 14);
    const servedTotal = makeClock(served, servedId)(60, true);

    const starved = freshState();
    const starvedId = spawnWoodcutter(starved, 14, 14);
    const starvedTotal = makeClock(starved, starvedId)(60, false);

    expect(servedTotal).toBeGreaterThan(starvedTotal);
    expect(served.buildingState.get(servedId)!.serviceEma ?? 0).toBeGreaterThan(SERVICE_BONUS_BAND);
    expect(starved.buildingState.get(starvedId)!.serviceEma ?? 0).toBeLessThan(SERVICE_BONUS_BAND);
  });

  it("a served building eventually beats its own un-bonused base rate", () => {
    const state = freshState();
    const id = spawnWoodcutter(state, 14, 14);
    const run = makeClock(state, id);
    const base = effectiveOutputPerCycle(getProductionDef("woodcutter")!, 1);

    run(40, true);
    expect(state.buildingState.get(id)!.serviceEma!).toBeGreaterThan(SERVICE_BONUS_BAND);

    const cycles = 40;
    const emitted = run(cycles, true);
    expect(emitted).toBeGreaterThan(base * cycles);
  });

  it("the remainder carry makes a fractional multiplier mean what it says", () => {
    const state = freshState();
    const id = spawnWoodcutter(state, 14, 14);
    const cycles = 40;
    const emitted = makeClock(state, id)(cycles, true, 1);
    expect(emitted / cycles).toBeCloseTo(2.5, 1);
  });

  it("a starved converter never accrues service credit (an empty buffer it never filled)", () => {
    const state = freshState();
    state.players[0]!.stockpiles.flour = 0;
    const e = state.buildingWorld.spawn({
      building: { type: "bakery", x: 20, y: 20, w: 2, h: 2, ownerId: 0 },
    });
    state.buildingState.set(e.id!, {
      outputBuffer: 0,
      workerCount: 1,
      connected: true,
      productionTick: -1000,
      level: 1,
    });

    const prod = new ProductionSystem(state);
    for (let tick = 0; tick < 2000; tick++) prod.run({ tick });

    const rs = state.buildingState.get(e.id!)!;
    expect(rs.outputBuffer).toBe(0);
    expect(rs.serviceEma ?? 0).toBeLessThan(SERVICE_BONUS_BAND);
  });

  it("never goes dark: a chronically unserved building still trickles at the floor", () => {
    const state = freshState();
    const id = spawnWoodcutter(state, 14, 14);
    const rs = state.buildingState.get(id)!;
    const def = getProductionDef("woodcutter")!;
    const cap = outputBufferCap(effectiveOutputPerCycle(def, 1));

    rs.outputBuffer = cap - 1;
    rs.serviceEma = 0;
    const prod = new ProductionSystem(state);
    prod.run({ tick: 0 });

    expect(rs.outputBuffer).toBe(cap);
    expect(rs.outputBuffer).toBeLessThanOrEqual(cap);
  });
});

describe("arrivalFactor — service coverage re-weights growth inside the old band", () => {
  it("stays within 0.7..1.0 across the whole input space", () => {
    for (let h = 0; h <= 100; h += 5) {
      for (let s = 0; s <= 1; s += 0.05) {
        const f = arrivalFactor(h, s);
        expect(f).toBeGreaterThanOrEqual(0.7);
        expect(f).toBeLessThanOrEqual(1);
      }
    }
  });

  it("a perfectly-served town out-attracts an unserved one at equal happiness", () => {
    expect(arrivalFactor(80, 1)).toBeGreaterThan(arrivalFactor(80, 0));
    expect(arrivalFactor(80, 1) - arrivalFactor(80, 0)).toBeCloseTo(0.1, 10);
  });

  it("a stocked-but-stagnant town stops attracting people at the old ceiling", () => {
    expect(arrivalFactor(100, 0)).toBeCloseTo(0.9, 10);
    expect(arrivalFactor(100, 1)).toBeCloseTo(1.0, 10);
  });

  it("holds the 0.7 baseline for a miserable, unserved town", () => {
    expect(arrivalFactor(0, 0)).toBeCloseTo(0.7, 10);
  });

  it("clamps out-of-range inputs", () => {
    expect(arrivalFactor(-50, -1)).toBeCloseTo(0.7, 10);
    expect(arrivalFactor(500, 5)).toBeCloseTo(1.0, 10);
  });
});
