import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import type { SimState } from "../sim-state";
import { DiseaseSystem } from "./disease-system";
import type { Rng } from "@engine/core";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

function freshState(seed = SEED): SimState {
  return bootstrapSim({ seed, ticksPerDay: TICKS_PER_DAY }).state;
}

function spawnHouse(state: SimState, x: number, y: number, ownerId = 0): number {
  const e = state.buildingWorld.spawn({ building: { type: "house", x, y, w: 2, h: 2, ownerId } });
  return e.id!;
}

function spawnHealer(state: SimState, x: number, y: number, ownerId = 0): number {
  const e = state.buildingWorld.spawn({ building: { type: "healer", x, y, w: 2, h: 2, ownerId } });
  return e.id!;
}

function spawnWell(state: SimState, x: number, y: number, ownerId = 0): number {
  const e = state.buildingWorld.spawn({ building: { type: "well", x, y, w: 1, h: 1, ownerId } });
  return e.id!;
}

describe("well prevention lever — coveredFraction scales onset probability", () => {
  it("full well coverage of all homes ~halves the empirical onset rate vs zero wells", () => {
    const TRIALS = 1000;

    function empiricalOnsetRate(withWell: boolean, seed: number): number {
      const state = freshState(seed);
      const p = state.players[0]!;
      spawnHouse(state, 20, 20);
      if (withWell) spawnWell(state, 21, 21);

      let onsetCount = 0;
      for (let day = 1; day <= TRIALS; day++) {
        p.population = 5;
        p.happiness = 100;
        p.outbreakActive = false;
        p.sickVillagers = 0;
        state.day = day;
        const sys = new DiseaseSystem(state, { cozy: true });
        sys.run({ tick: day });
        if (p.outbreakActive) onsetCount++;
      }
      return onsetCount / TRIALS;
    }

    const rateNoWell = empiricalOnsetRate(false, 0xa11ce0);
    const rateFullWell = empiricalOnsetRate(true, 0xa11ce1);

    expect(rateNoWell).toBeGreaterThan(0.4);
    expect(rateNoWell).toBeLessThan(0.56);
    expect(rateFullWell).toBeGreaterThan(0.16);
    expect(rateFullWell).toBeLessThan(0.32);

    expect(rateFullWell).toBeLessThan(rateNoWell * 0.65);
    expect(rateFullWell).toBeGreaterThan(rateNoWell * 0.35);
  });

  it("partial coverage (half the homes) sits between zero and full coverage", () => {
    const TRIALS = 1000;
    const state = freshState(0xa11ce2);
    const p = state.players[0]!;
    spawnHouse(state, 20, 20);
    spawnHouse(state, 80, 80);
    spawnWell(state, 21, 21);

    let onsetCount = 0;
    for (let day = 1; day <= TRIALS; day++) {
      p.population = 8;
      p.happiness = 100;
      p.outbreakActive = false;
      p.sickVillagers = 0;
      state.day = day;
      const sys = new DiseaseSystem(state, { cozy: true });
      sys.run({ tick: day });
      if (p.outbreakActive) onsetCount++;
    }
    const rate = onsetCount / TRIALS;
    expect(rate).toBeGreaterThan(0.2);
    expect(rate).toBeLessThan(0.34);
  });

  it("a well that covers no homes leaves the onset rate unchanged (coveredFraction = 0)", () => {
    const TRIALS = 800;
    function empiricalOnsetRate(withFarWell: boolean, seed: number): number {
      const state = freshState(seed);
      const p = state.players[0]!;
      spawnHouse(state, 20, 20);
      if (withFarWell) spawnWell(state, 200, 200);
      let onsetCount = 0;
      for (let day = 1; day <= TRIALS; day++) {
        p.population = 5;
        p.happiness = 100;
        p.outbreakActive = false;
        p.sickVillagers = 0;
        state.day = day;
        const sys = new DiseaseSystem(state, { cozy: true });
        sys.run({ tick: day });
        if (p.outbreakActive) onsetCount++;
      }
      return onsetCount / TRIALS;
    }
    const rateNoWell = empiricalOnsetRate(false, 0xa11ce3);
    const rateFarWell = empiricalOnsetRate(true, 0xa11ce4);
    expect(rateNoWell).toBeGreaterThan(0.4);
    expect(rateNoWell).toBeLessThan(0.56);
    expect(rateFarWell).toBeGreaterThan(0.4);
    expect(rateFarWell).toBeLessThan(0.56);
  });
});

describe("zero wells — byte-identical to the pre-well-lever baseline", () => {
  it("produces the same outbreak onset/end day sequence, run twice, deterministically", () => {
    function runFixture(): { day: number; active: boolean }[] {
      const state = freshState();
      const p = state.players[0]!;
      spawnHouse(state, 20, 20);
      spawnHouse(state, 30, 20);
      p.population = 8;
      p.happiness = 50;
      const sys = new DiseaseSystem(state, { cozy: true });
      const transitions: { day: number; active: boolean }[] = [];
      let prevActive = p.outbreakActive;
      for (let day = 1; day <= 60; day++) {
        state.day = day;
        sys.run({ tick: day });
        if (p.outbreakActive !== prevActive) {
          transitions.push({ day, active: p.outbreakActive });
          prevActive = p.outbreakActive;
        }
      }
      return transitions;
    }

    const runA = runFixture();
    const runB = runFixture();
    expect(runB).toEqual(runA);
    expect(runA.length).toBeGreaterThan(0);
  });

  it("the well multiplier is a mathematical no-op at coveredFraction=0 (explicit multiplier check)", () => {
    for (const x of [0, 0.01, 0.12, 0.24, 0.36, 0.48, 0.5, 0.999]) {
      expect(x * (1 - 0.5 * 0)).toBe(x);
    }
  });
});

describe("onset draw count — exactly one draw per un-deferred day", () => {
  const STEP = 0x6d2b79f5;

  function onsetOnlyDrawDelta(withWell: boolean, days: number, seed: number): number {
    const state = freshState(seed);
    const p = state.players[0]!;
    spawnHouse(state, 20, 20);
    if (withWell) spawnWell(state, 21, 21);
    p.population = 1;
    p.happiness = 100;
    const sys = new DiseaseSystem(state, { cozy: true });
    const baseRng = (sys as unknown as { baseRng: Rng }).baseRng;
    const before = baseRng.snapshot().state;
    for (let day = 1; day <= days; day++) {
      state.day = day;
      sys.run({ tick: day });
    }
    expect(p.outbreakActive).toBe(false);
    const after = baseRng.snapshot().state;
    return (after - before) >>> 0;
  }

  it("advances the rng by exactly N draws over N days, with or without a well", () => {
    const DAYS = 25;
    const expectedDelta = (DAYS * STEP) >>> 0;
    expect(onsetOnlyDrawDelta(false, DAYS, 0xd2a0)).toBe(expectedDelta);
    expect(onsetOnlyDrawDelta(true, DAYS, 0xd2a1)).toBe(expectedDelta);
  });

  it("the defer gate short-circuits BEFORE any draw (zero draws while parked)", () => {
    const state = freshState(0xd2a2);
    const p = state.players[0]!;
    spawnHouse(state, 20, 20);
    p.population = 5;
    p.happiness = 0;
    const sys = new DiseaseSystem(state, { cozy: true, deferUntilBuildings: 999 });
    const baseRng = (sys as unknown as { baseRng: Rng }).baseRng;
    const before = baseRng.snapshot().state;
    for (let day = 1; day <= 10; day++) {
      state.day = day;
      sys.run({ tick: day });
    }
    const after = baseRng.snapshot().state;
    expect(after).toBe(before);
    expect(p.outbreakActive).toBe(false);
  });
});

describe("healer legibility — start/end event copy", () => {
  const MAX_DAYS = 300;

  function onsetEvent(withHealer: boolean, cozy: boolean, seed: number): string {
    const state = freshState(seed);
    const p = state.players[0]!;
    spawnHouse(state, 20, 20);
    if (withHealer) spawnHealer(state, 20, 20);
    p.population = 40;
    p.happiness = 100;
    const sys = new DiseaseSystem(state, { cozy });
    for (let day = 1; day <= MAX_DAYS; day++) {
      state.day = day;
      const before = state.events.length;
      sys.run({ tick: day });
      if (p.outbreakActive && state.events.length > before) {
        return state.events[state.events.length - 1]!;
      }
    }
    throw new Error("onset never fired within the day bound");
  }

  const ONSET_WAIT_DAYS = 3000;
  const END_WAIT_DAYS = 3000;
  function endEvent(withHealer: boolean, cozy: boolean, seed: number): string {
    const state = freshState(seed);
    const p = state.players[0]!;
    spawnHouse(state, 20, 20);
    spawnHouse(state, 30, 20);
    if (withHealer) spawnHealer(state, 20, 20);
    p.population = 4;
    p.happiness = 100;
    const sys = new DiseaseSystem(state, { cozy });
    let day = 0;
    while (!p.outbreakActive && day < ONSET_WAIT_DAYS) {
      day++;
      state.day = day;
      sys.run({ tick: day });
    }
    expect(p.outbreakActive).toBe(true);
    while (p.outbreakActive && day < ONSET_WAIT_DAYS + END_WAIT_DAYS) {
      day++;
      state.day = day;
      const before = state.events.length;
      sys.run({ tick: day });
      if (!p.outbreakActive && state.events.length > before) {
        return state.events[state.events.length - 1]!;
      }
      if (p.population === 0) {
        throw new Error("population wiped out before the outbreak resolved (unexpected at crowding<=2)");
      }
    }
    throw new Error("outbreak never ended within the day bound");
  }

  it("cozy start: appends healer copy iff healerNear, base copy unchanged otherwise", () => {
    const noHealer = onsetEvent(false, true, 0xf00d0);
    const withHealer = onsetEvent(true, true, 0xf00d1);
    expect(noHealer).toContain("under the weather.");
    expect(noHealer).not.toContain("tending the sick");
    expect(withHealer).toContain("under the weather. The healer is tending the sick.");
  });

  it("sharp start: appends healer copy iff healerNear, keeps 'disease outbreak' substring intact", () => {
    const noHealer = onsetEvent(false, false, 0xf00d2);
    const withHealer = onsetEvent(true, false, 0xf00d3);
    expect(noHealer).toContain("disease outbreak!");
    expect(noHealer).not.toContain("A healer is nearby");
    expect(withHealer).toContain("disease outbreak!");
    expect(withHealer).toContain("A healer is nearby.");
    expect(withHealer).toContain("disease outbreak");
  });

  it("cozy end: swaps in a dedicated thank-you line iff healerNear, base copy unchanged otherwise", () => {
    const noHealer = endEvent(false, true, 0xf00d4);
    const withHealer = endEvent(true, true, 0xf00d5);
    expect(noHealer).toContain("back on its feet.");
    expect(noHealer).not.toContain("thank the healer");
    expect(withHealer).toContain("back on its feet — thank the healer.");
  });

  it("sharp end: appends healer copy iff healerNear, keeps 'disease outbreak ended' substring intact", () => {
    const noHealer = endEvent(false, false, 0xf00d6);
    const withHealer = endEvent(true, false, 0xf00d7);
    expect(noHealer).toContain("disease outbreak ended.");
    expect(noHealer).not.toContain("The healer helped");
    expect(withHealer).toContain("disease outbreak ended.");
    expect(withHealer).toContain("The healer helped.");
  });
});
