import { describe, it, expect } from "vitest";
import { bootstrapSim, loadFromSave } from "../sim-bootstrap";
import { makePlayerState } from "../sim-state";
import type { CitadelSimResult } from "../sim-bootstrap";
import { countActiveFires } from "./fire-system";

const TPD = 20;

function placeTownHall(sim: CitadelSimResult, ownerId: number, x: number, y: number): void {
  const e = sim.world.spawn({ building: { type: "town-hall", x, y, w: 3, h: 3, ownerId } });
  if (e.id !== undefined) {
    sim.state.buildingState.set(e.id, {
      outputBuffer: 0,
      workerCount: 0,
      connected: false,
      productionTick: 0,
      level: 1,
    });
  }
  const p = sim.state.players.find((q) => q.id === ownerId)!;
  p.keepPosition = { x: x + 1, y: y + 1 };
}

function boot() {
  const sim = bootstrapSim({
    seed: 1,
    ticksPerDay: TPD,
    worldWidth: 96,
    worldHeight: 96,
    cozyThreats: false,
    enableArmy: true,
  });
  sim.state.players.push(makePlayerState(1));
  return sim;
}

describe("Citadel 32 — PvP armies", () => {
  it("a strong army sacks an enemy town hall → that player is eliminated", () => {
    const sim = boot();
    const p0 = sim.state.players[0]!;
    const p1 = sim.state.players[1]!;
    placeTownHall(sim, 0, 10, 10);
    placeTownHall(sim, 1, 40, 40);
    p0.stockpiles.tools = 100;

    expect(p1.gameOver).toBe(false);
    sim.commands.enqueue({ type: "launchAttack", payload: { targetX: 40, targetY: 40, strength: 50 } });
    for (let t = 0; t < 400; t++) sim.scheduler.tick({ tick: t });

    expect(p1.keepSacked).toBe(true);
    expect(p1.gameOver).toBe(true);
    expect(sim.state.armies.length).toBe(0);
    expect(p0.stockpiles.tools).toBe(50);
  });

  it("a burning building an army razes is no longer a fire", () => {
    const sim = boot();
    const p0 = sim.state.players[0]!;
    const p1 = sim.state.players[1]!;
    placeTownHall(sim, 0, 10, 10);
    placeTownHall(sim, 1, 40, 40);
    const house = sim.world.spawn({ building: { type: "house", x: 13, y: 10, w: 2, h: 2, ownerId: 1 } });
    p1.fireState.set(house.id!, { burning: true, burnTicksLeft: 200, destroyed: false });
    p0.stockpiles.tools = 100;
    expect(countActiveFires(sim.state)).toBe(1);

    sim.commands.enqueue({ type: "launchAttack", payload: { targetX: 13, targetY: 10, strength: 50 } });
    for (let t = 0; t < 15; t++) sim.scheduler.tick({ tick: t });

    expect([...sim.world.query("building")].map((e) => e.building.type)).toEqual(["town-hall", "town-hall"]);
    expect(countActiveFires(sim.state)).toBe(0);
  });

  it("a weak army is repelled by a town hall's defense (no elimination)", () => {
    const sim = boot();
    const p0 = sim.state.players[0]!;
    const p1 = sim.state.players[1]!;
    placeTownHall(sim, 0, 10, 10);
    placeTownHall(sim, 1, 40, 40);
    p0.stockpiles.tools = 100;

    sim.commands.enqueue({ type: "launchAttack", payload: { targetX: 40, targetY: 40, strength: 4 } });
    for (let t = 0; t < 400; t++) sim.scheduler.tick({ tick: t });

    expect(p1.gameOver).toBe(false);
    expect(p1.keepSacked).toBe(false);
    expect(sim.state.armies.length).toBe(0);
  });

  it("rejects launching at your own building and when you can't afford it", () => {
    const sim = boot();
    const p0 = sim.state.players[0]!;
    placeTownHall(sim, 0, 10, 10);
    placeTownHall(sim, 1, 40, 40);

    p0.stockpiles.tools = 0;
    sim.commands.enqueue({ type: "launchAttack", payload: { targetX: 40, targetY: 40, strength: 10 } });
    sim.scheduler.tick({ tick: 0 });
    expect(sim.state.armies.length).toBe(0);

    p0.stockpiles.tools = 100;
    sim.commands.enqueue({ type: "launchAttack", payload: { targetX: 10, targetY: 10, strength: 10 } });
    sim.scheduler.tick({ tick: 1 });
    expect(sim.state.armies.length).toBe(0);
    expect(p0.stockpiles.tools).toBe(100);
  });
});

describe("Citadel — armies are frozen by default (decision #23)", () => {
  function bootFrozen() {
    const sim = bootstrapSim({
      seed: 1,
      ticksPerDay: TPD,
      worldWidth: 96,
      worldHeight: 96,
      cozyThreats: false,
    });
    sim.state.players.push(makePlayerState(1));
    return sim;
  }

  it("enableArmy defaults to false — a bare bootstrap registers no ArmySystem", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TPD });
    expect(sim.state.armies).toEqual([]);
  });

  it("launchAttack is REJECTED, not silently queued: no tools spent, no army created", () => {
    const sim = bootFrozen();
    placeTownHall(sim, 0, 10, 10);
    placeTownHall(sim, 1, 40, 40);
    const p0 = sim.state.players[0]!;
    p0.stockpiles.tools = 100;

    sim.commands.enqueue({ type: "launchAttack", payload: { targetX: 40, targetY: 40, strength: 50 } });
    for (let t = 0; t < 400; t++) sim.scheduler.tick({ tick: t });

    expect(sim.state.armies.length).toBe(0);
    expect(p0.stockpiles.tools).toBe(100);
  });

  it("repeated rejected launchAttacks never grow state.armies", () => {
    const sim = bootFrozen();
    placeTownHall(sim, 0, 10, 10);
    placeTownHall(sim, 1, 40, 40);
    sim.state.players[0]!.stockpiles.tools = 1000;
    for (let n = 0; n < 20; n++) {
      sim.commands.enqueue({ type: "launchAttack", payload: { targetX: 40, targetY: 40, strength: 5 } });
      sim.scheduler.tick({ tick: n });
    }
    expect(sim.state.armies.length).toBe(0);
    expect(sim.state.players[0]!.stockpiles.tools).toBe(1000);
  });

  it("freezing ArmySystem is byte-identical in a one-player sim", () => {
    const run = (enableArmy: boolean) => {
      const sim = bootstrapSim({
        seed: 0xc0ffee,
        ticksPerDay: TPD,
        worldWidth: 96,
        worldHeight: 96,
        enableArmy,
      });
      for (let t = 0; t < TPD * 20; t++) sim.scheduler.tick({ tick: t });
      const p = sim.state.players[0]!;
      return JSON.stringify({
        day: sim.state.day,
        stockpiles: p.stockpiles,
        popCap: p.popCap,
        gameOver: p.gameOver,
        armies: sim.state.armies.length,
        buildings: [...sim.state.buildingState.values()].map((b) => b.level),
      });
    };
    expect(run(false)).toBe(run(true));
  });
});

describe("enableArmy — save/load round-trip", () => {
  it("enableArmy:true survives save/load: the reloaded sim still resolves an attack (not silently frozen)", () => {
    const sim = bootstrapSim({
      seed: 1,
      ticksPerDay: TPD,
      worldWidth: 96,
      worldHeight: 96,
      cozyThreats: false,
      enableArmy: true,
    });
    const save = sim.serializeSave(0);
    expect(save.enableArmy).toBe(true);

    const reloaded = loadFromSave(save);
    reloaded.state.players.push(makePlayerState(1));
    placeTownHall(reloaded, 0, 10, 10);
    placeTownHall(reloaded, 1, 13, 10);
    const rp0 = reloaded.state.players[0]!;
    const rp1 = reloaded.state.players[1]!;
    rp0.stockpiles.tools = 100;

    reloaded.commands.enqueue({ type: "launchAttack", payload: { targetX: 13, targetY: 10, strength: 50 } });
    for (let t = 0; t < 15; t++) reloaded.scheduler.tick({ tick: t });

    expect(rp1.keepSacked).toBe(true);
    expect(rp1.gameOver).toBe(true);
    expect(reloaded.state.armies.length).toBe(0);
    expect(rp0.stockpiles.tools).toBe(50);
  });

  it("enableArmy omitted (default false) survives save/load: the reloaded sim still rejects launchAttack", () => {
    const sim = bootstrapSim({
      seed: 1,
      ticksPerDay: TPD,
      worldWidth: 96,
      worldHeight: 96,
      cozyThreats: false,
    });
    const save = sim.serializeSave(0);
    expect(save.enableArmy).toBe(false);

    const reloaded = loadFromSave(save);
    reloaded.state.players.push(makePlayerState(1));
    placeTownHall(reloaded, 0, 10, 10);
    placeTownHall(reloaded, 1, 13, 10);
    const rp0 = reloaded.state.players[0]!;
    rp0.stockpiles.tools = 100;

    reloaded.commands.enqueue({ type: "launchAttack", payload: { targetX: 13, targetY: 10, strength: 50 } });
    for (let t = 0; t < 15; t++) reloaded.scheduler.tick({ tick: t });

    expect(reloaded.state.armies.length).toBe(0);
    expect(rp0.stockpiles.tools).toBe(100);
  });
});
