import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim } from "../sim-bootstrap";
import { totalGoods } from "../sim-state";
import { computeDefensiveStrength } from "./siege-resolution";
import { ImmigrationSystem } from "./immigration";
import type { RaiderState } from "../sim-state";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

function boot(seed = SEED) {
  return bootstrapSim({ seed, ticksPerDay: TICKS_PER_DAY });
}

function bootSharp(seed = SEED) {
  return bootstrapSim({ seed, ticksPerDay: TICKS_PER_DAY, cozyThreats: false });
}

function tickRange(sim: ReturnType<typeof boot>, from: number, to: number): void {
  for (let tick = from; tick < to; tick++) sim.scheduler.tick({ tick });
}

function dummyRaider(id: number): RaiderState {
  return { id, x: 0, y: 0, tileX: 0, tileY: 0, path: [], pathStep: 0, strength: 10, resolved: false };
}

function seedVillagers(sim: ReturnType<typeof boot>, n: number): void {
  for (let i = 0; i < n; i++) {
    sim.state.villagerWorld.spawn({
      villager: {
        id: sim.state.nextVillagerId++,
        ownerId: 0,
        homeX: 1,
        homeY: 1,
        workX: 1,
        workY: 1,
        storeX: 1,
        storeY: 1,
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
  localPlayer(sim.state).population = n;
}

describe("Citadel 09 — tithe siphon", () => {
  it("siphons 10% of stored BREAD (and only bread) into the relief reserve each day (sharp mode)", () => {
    const sim = bootSharp();
    localPlayer(sim.state).stockpiles.grain = 100;
    localPlayer(sim.state).stockpiles.wood = 50;
    localPlayer(sim.state).stockpiles.bread = 30;

    tickRange(sim, 0, 3 * TICKS_PER_DAY);

    const p = localPlayer(sim.state);
    expect(p.reliefReserve.bread).toBe(5);
    expect(p.stockpiles.bread).toBe(25);
    expect(p.stockpiles.grain).toBe(100);
    expect(p.stockpiles.wood).toBe(50);
    expect(p.reliefReserve.grain).toBe(0);
    expect(p.reliefReserve.wood).toBe(0);
    expect(totalGoods(p.reliefReserve)).toBe(5);
    expect(sim.getSnapshot().reliefReserve).toBe(5);
  });

  it("does NOT siphon in cozy mode — byte-identity guard", () => {
    const sim = boot();
    localPlayer(sim.state).stockpiles.grain = 100;
    tickRange(sim, 0, 3 * TICKS_PER_DAY);
    expect(totalGoods(localPlayer(sim.state).reliefReserve)).toBe(0);
    expect(localPlayer(sim.state).stockpiles.grain).toBe(100);
  });
});

describe("Citadel 09 — tithe starvation cushion", () => {
  function deficitDay(reserveBread: number) {
    const sim = boot();
    seedVillagers(sim, 4);
    localPlayer(sim.state).reliefReserve.bread = reserveBread;
    localPlayer(sim.state).stockpiles.bread = 1;
    tickRange(sim, 0, TICKS_PER_DAY);
    localPlayer(sim.state).stockpiles.bread = 1;
    tickRange(sim, TICKS_PER_DAY, 2 * TICKS_PER_DAY);
    return sim;
  }

  it("reserve bread absorbs a deficit that would otherwise register as starvation", () => {
    const without = deficitDay(0);
    expect(localPlayer(without.state).foodSurplus).toBeLessThan(0);
    expect(localPlayer(without.state).hungerDays).toBe(1);

    const withReserve = deficitDay(100);
    expect(localPlayer(withReserve.state).foodSurplus).toBe(0);
    expect(localPlayer(withReserve.state).hungerDays).toBe(0);
    expect(localPlayer(withReserve.state).reliefReserve.bread).toBeLessThan(100);
    expect(localPlayer(withReserve.state).reliefReserve.bread).toBeGreaterThan(90);
  });

  it("over repeated deficit days the cushion suppresses the starvation removal path", () => {
    function multiDay(reserveBread: number): { peakHunger: number; starvedEvents: number } {
      const sim = boot();
      seedVillagers(sim, 4);
      localPlayer(sim.state).reliefReserve.bread = reserveBread;
      let peakHunger = 0;
      let starved = 0;
      for (let day = 0; day < 6; day++) {
        localPlayer(sim.state).stockpiles.bread = 1;
        tickRange(sim, day * TICKS_PER_DAY, (day + 1) * TICKS_PER_DAY);
        peakHunger = Math.max(peakHunger, localPlayer(sim.state).hungerDays);
        for (const e of sim.state.events) if (e.includes("starved") || e.includes("larder is bare")) starved = 1;
      }
      return { peakHunger, starvedEvents: starved };
    }
    const without = multiDay(0);
    const withReserve = multiDay(1000);
    expect(without.peakHunger).toBeGreaterThan(0);
    expect(without.starvedEvents).toBe(1);
    expect(withReserve.peakHunger).toBe(0);
    expect(withReserve.starvedEvents).toBe(0);
  });
});

describe("brief 103 — autonomous rationing (sharp, deficit-gated)", () => {
  function rationDay(cozy: boolean, pop: number, bread: number) {
    const sim = boot();
    const imm = new ImmigrationSystem(sim.state, { cozy });
    const p = localPlayer(sim.state);
    p.happiness = 100;
    sim.state.day = 0;
    p.population = pop;
    p.stockpiles.bread = bread;
    imm.run({ tick: 0 });
    sim.state.day = 1;
    p.population = pop;
    p.stockpiles.bread = bread;
    imm.run({ tick: 1 });
    return p;
  }

  it("cuts consumption by 25% in sharp mode while in bread deficit", () => {
    const p = rationDay(false, 8, 6);
    expect(p.foodSurplus).toBe(-6);
    expect(p.stockpiles.bread).toBe(0);
  });

  it("does NOT cut consumption in cozy mode even in deficit — byte-identity guard", () => {
    const p = rationDay(true, 8, 6);
    expect(p.foodSurplus).toBe(-8);
    expect(p.stockpiles.bread).toBe(0);
  });

  it("does NOT cut consumption in sharp mode when NOT in deficit", () => {
    const p = rationDay(false, 8, 9);
    expect(p.stockpiles.bread).toBe(1);
    expect(p.foodSurplus).toBe(-8);
  });
});

describe("Citadel 09 — conscription defense", () => {
  it("raises defensive strength when a raid is active in sharp mode", () => {
    const sim = boot();
    localPlayer(sim.state).population = 12;
    localPlayer(sim.state).raiders.push(dummyRaider(1));

    const baseline = computeDefensiveStrength(sim.state, localPlayer(sim.state), true);

    const withConscription = computeDefensiveStrength(sim.state, localPlayer(sim.state), false);

    expect(withConscription).toBe(baseline + 6);
    expect(withConscription).toBeGreaterThan(baseline);
  });

  it("adds NO defense in sharp mode when no raid is active", () => {
    const sim = boot();
    localPlayer(sim.state).population = 12;
    expect(computeDefensiveStrength(sim.state, localPlayer(sim.state), false)).toBe(0);
  });

  it("adds NO defense in cozy mode even under an active raid — byte-identity guard", () => {
    const sim = boot();
    localPlayer(sim.state).population = 12;
    localPlayer(sim.state).raiders.push(dummyRaider(1));
    expect(computeDefensiveStrength(sim.state, localPlayer(sim.state), true)).toBe(0);
  });
});
