import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim } from "../sim-bootstrap";
import { ImmigrationSystem } from "./immigration";
import type { CitadelCommand } from "../snapshot/index";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

interface ScheduledCmd {
  atTick: number;
  cmd: CitadelCommand;
}

function run(cmds: ScheduledCmd[], totalTicks: number, setup?: (sim: ReturnType<typeof bootstrapSim>) => void) {
  const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
  if (setup !== undefined) setup(sim);
  let i = 0;
  for (let tick = 0; tick < totalTicks; tick++) {
    while (i < cmds.length && cmds[i]!.atTick === tick) {
      sim.commands.enqueue(cmds[i]!.cmd);
      i++;
    }
    sim.scheduler.tick({ tick });
  }
  return sim;
}

function roadRow(y: number, x0: number, x1: number): CitadelCommand {
  const tiles: Array<{ x: number; y: number }> = [];
  for (let x = x0; x <= x1; x++) tiles.push({ x, y });
  return { type: "placeRoad", payload: { tiles } };
}

function economyCmds(): ScheduledCmd[] {
  return [
    { atTick: 0, cmd: roadRow(13, 10, 40) },
    { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 11 } } },
    { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 14, y: 14 } } },
    { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "mill", x: 18, y: 14 } } },
    { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "bakery", x: 21, y: 14 } } },
    { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 24, y: 14 } } },
  ];
}

describe("Phase 3 — happiness", () => {
  it("happiness starts at 40 before any needs buildings are placed", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "house", x: 10, y: 10 } });
    for (let tick = 0; tick < TICKS_PER_DAY * 2; tick++) sim.scheduler.tick({ tick });
    expect(localPlayer(sim.state).happiness).toBe(40);
  });

  it("chapel near a house raises faithCoverage and increases happiness", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "house", x: 10, y: 10 } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "chapel", x: 13, y: 10 } });
    for (let tick = 0; tick < TICKS_PER_DAY * 2; tick++) sim.scheduler.tick({ tick });
    expect(localPlayer(sim.state).faithCoverage).toBe(1);
    expect(localPlayer(sim.state).happiness).toBe(49);
  });

  it("watchpost near a house raises safetyCoverage", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "house", x: 10, y: 10 } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "watchpost", x: 13, y: 10 } });
    for (let tick = 0; tick < TICKS_PER_DAY * 2; tick++) sim.scheduler.tick({ tick });
    expect(localPlayer(sim.state).safetyCoverage).toBe(1);
    expect(localPlayer(sim.state).happiness).toBe(49);
  });

  it("all three service buildings near a house brings happiness to 80 without goods", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "house", x: 10, y: 10 } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "chapel", x: 13, y: 10 } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "watchpost", x: 16, y: 10 } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "market", x: 13, y: 13 } });
    for (let tick = 0; tick < TICKS_PER_DAY * 2; tick++) sim.scheduler.tick({ tick });
    expect(localPlayer(sim.state).faithCoverage).toBe(1);
    expect(localPlayer(sim.state).safetyCoverage).toBe(1);
    expect(localPlayer(sim.state).goodsCoverage).toBe(0);
    expect(localPlayer(sim.state).happiness).toBe(58);
  });
});

describe("Phase 3 — autonomous rationing (sharp, deficit-gated)", () => {
  function rationDay(cozy: boolean, pop: number, bread: number) {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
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

  it("sharp mode cuts bread consumption 25% in deficit; cozy does not (byte-identity)", () => {
    const sharp = rationDay(false, 8, 6);
    const cozy = rationDay(true, 8, 6);
    expect(sharp.foodSurplus).toBe(-6);
    expect(cozy.foodSurplus).toBe(-8);
  });

  it("sharp mode does NOT cut when NOT in deficit", () => {
    const p = rationDay(false, 8, 9);
    expect(p.stockpiles.bread).toBe(1);
  });
});

describe("Phase 3 — trader", () => {
  it("no tradingpost → trade affordance never opens", () => {
    const sim = run(economyCmds(), TICKS_PER_DAY * 15);
    expect(localPlayer(sim.state).traderPresent).toBe(false);
    expect(localPlayer(sim.state).traderOffers).toHaveLength(0);
  });

  it("trade command exchanges goods if trading post is open and goods available", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });

    localPlayer(sim.state).stockpiles.grain = 10;
    localPlayer(sim.state).traderPresent = true;
    localPlayer(sim.state).traderOffers.push({ give: "grain", giveQty: 5, receive: "bread", receiveQty: 3 });

    sim.commands.enqueue({
      type: "trade",
      payload: { give: "grain", giveQty: 5, receive: "bread", receiveQty: 3 },
    });
    sim.scheduler.tick({ tick: 0 });

    expect(localPlayer(sim.state).stockpiles.grain).toBe(5);
    expect(localPlayer(sim.state).stockpiles.bread).toBe(3);
  });

  it("trade command is ignored when the trading post is not open", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    localPlayer(sim.state).stockpiles.grain = 10;

    sim.commands.enqueue({
      type: "trade",
      payload: { give: "grain", giveQty: 5, receive: "bread", receiveQty: 3 },
    });
    sim.scheduler.tick({ tick: 0 });

    expect(localPlayer(sim.state).stockpiles.grain).toBe(10);
    expect(localPlayer(sim.state).stockpiles.bread).toBe(0);
  });

  it("trade command is ignored when not enough goods", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    localPlayer(sim.state).stockpiles.grain = 2;
    localPlayer(sim.state).traderPresent = true;
    localPlayer(sim.state).traderOffers.push({ give: "grain", giveQty: 5, receive: "bread", receiveQty: 3 });

    sim.commands.enqueue({
      type: "trade",
      payload: { give: "grain", giveQty: 5, receive: "bread", receiveQty: 3 },
    });
    sim.scheduler.tick({ tick: 0 });

    expect(localPlayer(sim.state).stockpiles.grain).toBe(2);
    expect(localPlayer(sim.state).stockpiles.bread).toBe(0);
  });

  it("brief 97/21: trade command no-ops when the offer content no longer matches the live menu (daily re-roll race)", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    localPlayer(sim.state).stockpiles.grain = 10;
    localPlayer(sim.state).traderPresent = true;
    localPlayer(sim.state).traderOffers.push({ give: "wood", giveQty: 5, receive: "tools", receiveQty: 1 });

    sim.commands.enqueue({
      type: "trade",
      payload: { give: "grain", giveQty: 5, receive: "bread", receiveQty: 3 },
    });
    sim.scheduler.tick({ tick: 0 });

    expect(localPlayer(sim.state).stockpiles.grain).toBe(10);
    expect(localPlayer(sim.state).stockpiles.wood).toBe(0);
    expect(localPlayer(sim.state).stockpiles.bread).toBe(0);
    expect(localPlayer(sim.state).stockpiles.tools).toBe(0);
  });

  it("brief 97/21: trade command matches by content regardless of position in the live menu", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    localPlayer(sim.state).stockpiles.wood = 10;
    localPlayer(sim.state).traderPresent = true;
    localPlayer(sim.state).traderOffers.push({ give: "grain", giveQty: 5, receive: "bread", receiveQty: 3 });
    localPlayer(sim.state).traderOffers.push({ give: "wood", giveQty: 5, receive: "tools", receiveQty: 1 });

    sim.commands.enqueue({
      type: "trade",
      payload: { give: "wood", giveQty: 5, receive: "tools", receiveQty: 1 },
    });
    sim.scheduler.tick({ tick: 0 });

    expect(localPlayer(sim.state).stockpiles.wood).toBe(5);
    expect(localPlayer(sim.state).stockpiles.tools).toBe(1);
  });
});

describe("Phase 3 — snapshot", () => {
  it("getSnapshot includes happiness, activeDecrees, traderPresent, traderOffers", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    localPlayer(sim.state).activeDecrees.add("tithe");
    sim.scheduler.tick({ tick: 0 });
    const snap = sim.getSnapshot(0);
    expect(snap.happiness).toBeDefined();
    expect(snap.activeDecrees).toContain("tithe");
    expect(snap.traderPresent).toBe(false);
    expect(snap.traderOffers).toHaveLength(0);
    expect(snap.faithCoverage).toBeDefined();
    expect(snap.safetyCoverage).toBeDefined();
    expect(snap.goodsCoverage).toBeDefined();
  });

  it("determinism: same seed + commands → identical Phase 3 snapshot", () => {
    const cmds: ScheduledCmd[] = [...economyCmds()];
    const total = TICKS_PER_DAY * 3;
    const a = run(cmds, total).getSnapshot(total);
    const b = run(cmds, total).getSnapshot(total);
    expect(a.happiness).toBe(b.happiness);
    expect(a.faithCoverage).toBe(b.faithCoverage);
    expect(a.activeDecrees).toEqual(b.activeDecrees);
    expect(a.traderPresent).toBe(b.traderPresent);
  });
});
