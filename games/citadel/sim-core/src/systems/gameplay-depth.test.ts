import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import { localPlayer } from "../sim-state";
import { resolveSiege, computeDefensiveStrength } from "./siege-resolution";
import { TraderSystem } from "./trader";
import { createRng } from "@engine/core";
import type { RaiderState } from "../sim-state";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

function boot() {
  return bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
}

function dummyRaider(id: number, strength = 10): RaiderState {
  return { id, x: 0, y: 0, tileX: 0, tileY: 0, path: [], pathStep: 0, strength, resolved: false };
}

describe("siege variance", () => {
  it("consumes the rng fork — the same inputs with different seeds can differ", () => {
    const results = new Set<string>();
    for (let s = 0; s < 200; s++) {
      results.add(resolveSiege(10, 10, createRng(s).fork("siege")));
    }
    expect(results.has("repelled")).toBe(true);
    expect(results.has("damage")).toBe(true);
  });

  it("is deterministic — same seed + inputs → same result", () => {
    const a = resolveSiege(10, 8, createRng(123).fork("x"));
    const b = resolveSiege(10, 8, createRng(123).fork("x"));
    expect(a).toBe(b);
  });

  it("high defense overwhelmingly repels; weak defense overwhelmingly sacks", () => {
    let strongRepel = 0;
    let weakSack = 0;
    for (let s = 0; s < 200; s++) {
      if (resolveSiege(10, 30, createRng(s).fork("a")) === "repelled") strongRepel++;
      if (resolveSiege(30, 3, createRng(s).fork("b")) === "sacked") weakSack++;
    }
    expect(strongRepel).toBeGreaterThan(160);
    expect(weakSack).toBeGreaterThan(140);
  });

  it("low raider morale shifts the odds toward the defender", () => {
    let highMoraleRepel = 0;
    let lowMoraleRepel = 0;
    for (let s = 0; s < 300; s++) {
      if (resolveSiege(10, 6, createRng(s).fork("a"), 100) === "repelled") highMoraleRepel++;
      if (resolveSiege(10, 6, createRng(s).fork("a"), 0) === "repelled") lowMoraleRepel++;
    }
    expect(lowMoraleRepel).toBeGreaterThan(highMoraleRepel);
  });
});

describe("threat consequence — defense pressure", () => {
  it("raises defensive strength under threat (and is a no-op at threat 0)", () => {
    const sim = boot();
    const p = localPlayer(sim.state);
    p.population = 20;
    p.raiders.push(dummyRaider(1));
    p.threatLevel = 0;
    const calm = computeDefensiveStrength(sim.state, p, false);
    p.threatLevel = 100;
    const pressured = computeDefensiveStrength(sim.state, p, false);

    expect(pressured).toBeGreaterThan(calm);
  });
});

describe("disease → conscription interlock", () => {
  it("an outbreak reduces the conscription defense term", () => {
    const sim = boot();
    const p = localPlayer(sim.state);
    p.population = 20;
    p.raiders.push(dummyRaider(1));
    p.threatLevel = 0;

    const healthy = computeDefensiveStrength(sim.state, p, false);
    p.outbreakActive = true;
    p.sickVillagers = 10;
    const sick = computeDefensiveStrength(sim.state, p, false);

    expect(sick).toBeLessThan(healthy);
  });
});

describe("festival (autonomous, no lever)", () => {
  it("a stray setDecree festival command is a no-op — no bread spent, no timed bump", () => {
    const sim = boot();
    const p = localPlayer(sim.state);
    p.stockpiles.bread = 20;

    sim.commands.enqueue({ type: "setDecree", payload: { decree: "festival", active: true } });
    sim.scheduler.tick({ tick: 0 });

    expect(p.stockpiles.bread).toBe(20);
    expect(p.activeDecrees.has("festival")).toBe(false);
  });
});

describe("player-driven trading post", () => {
  const DAY_TICK = TICKS_PER_DAY;

  function placeTradingPost(sim: ReturnType<typeof boot>, workerCount: number, connected: boolean): void {
    const e = sim.world.spawn({
      building: { type: "tradingpost", x: 20, y: 20, w: 3, h: 2, ownerId: localPlayer(sim.state).id },
    });
    if (e.id !== undefined) {
      sim.state.buildingState.set(e.id, {
        outputBuffer: 0,
        workerCount,
        connected,
        productionTick: 0,
        level: 1,
      });
    }
  }

  it("trade affordance stays closed while the trading post is unstaffed or disconnected", () => {
    const sim = boot();
    const p = localPlayer(sim.state);
    const trader = new TraderSystem(sim.state, TICKS_PER_DAY);

    placeTradingPost(sim, 0, false);
    trader.run({ tick: DAY_TICK });
    expect(p.traderPresent).toBe(false);
    expect(p.traderOffers).toHaveLength(0);
  });

  it("offers the player's scarce goods in exchange for their plentiful ones", () => {
    const sim = boot();
    const p = localPlayer(sim.state);
    const trader = new TraderSystem(sim.state, TICKS_PER_DAY);
    placeTradingPost(sim, 1, true);

    p.stockpiles.wood = 200;
    p.stockpiles.bread = 0;
    trader.run({ tick: DAY_TICK });

    expect(p.traderPresent).toBe(true);
    expect(p.traderOffers.length).toBeGreaterThan(0);
    expect(p.traderOffers.length).toBeLessThanOrEqual(3);
    expect(p.traderOffers.some((o) => o.give === "wood")).toBe(true);
    expect(p.traderOffers.every((o) => o.receive !== "wood")).toBe(true);
  });

  it("offers are deterministic — same stockpiles yield the same menu (no RNG)", () => {
    const build = () => {
      const sim = boot();
      const p = localPlayer(sim.state);
      const trader = new TraderSystem(sim.state, TICKS_PER_DAY);
      placeTradingPost(sim, 1, true);
      p.stockpiles.wood = 200;
      p.stockpiles.stone = 120;
      p.stockpiles.bread = 0;
      p.stockpiles.tools = 1;
      trader.run({ tick: DAY_TICK });
      return p.traderOffers.map((o) => `${o.giveQty}${o.give}->${o.receiveQty}${o.receive}`).join("|");
    };
    expect(build()).toBe(build());
  });
});
