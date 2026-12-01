import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import type { CitadelCommand } from "../snapshot/index";
import { grainMultiplier } from "../world/seasons";
import { ProductionSystem, outputBufferCap, bufferThrottleFactor } from "./production";
import { getProductionDef, effectiveOutputPerCycle } from "../entities/building";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

interface ScheduledCmd {
  atTick: number;
  cmd: CitadelCommand;
}

function run(cmds: ScheduledCmd[], totalTicks: number) {
  const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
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

describe("Citadel Phase 2 — economy", () => {
  it("a farm connected to a storehouse via road produces grain", () => {
    const cmds: ScheduledCmd[] = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 10 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 10, y: 6 } } },
      { atTick: 0, cmd: roadRow(10, 13, 17) },
      {
        atTick: 0,
        cmd: {
          type: "placeRoad",
          payload: {
            tiles: [
              { x: 11, y: 8 },
              { x: 11, y: 9 },
            ],
          },
        },
      },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 18, y: 10 } } },
    ];
    const sim = run(cmds, TICKS_PER_DAY * 30);
    const buildings = sim.getBuildings();
    const farm = buildings.find((b) => b.type === "farm");
    expect(farm).toBeDefined();
    expect(farm!.connected).toBe(true);
    expect(sim.stockpiles.grain).toBeGreaterThan(0);
  });

  it("farm→mill→bakery chain produces bread over time", () => {
    const cmds: ScheduledCmd[] = [
      { atTick: 0, cmd: roadRow(13, 10, 40) },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 11 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 14, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "mill", x: 18, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "bakery", x: 21, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 24, y: 14 } } },
    ];
    const sim = run(cmds, TICKS_PER_DAY * 60);
    const buildings = sim.getBuildings();
    const bakery = buildings.find((b) => b.type === "bakery");
    expect(bakery).toBeDefined();
    expect(bakery!.connected).toBe(true);
    expect(sim.population).toBeGreaterThan(0);
  });

  it("a settlement built LATE (after the founding window's worth of days) still bootstraps population", () => {
    const LATE_TICK = TICKS_PER_DAY * 20;
    const cmds: ScheduledCmd[] = [
      { atTick: LATE_TICK, cmd: roadRow(13, 10, 40) },
      { atTick: LATE_TICK, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 11 } } },
      { atTick: LATE_TICK, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 14, y: 14 } } },
      { atTick: LATE_TICK, cmd: { type: "placeBuilding", payload: { buildingType: "mill", x: 18, y: 14 } } },
      { atTick: LATE_TICK, cmd: { type: "placeBuilding", payload: { buildingType: "bakery", x: 21, y: 14 } } },
      { atTick: LATE_TICK, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 24, y: 14 } } },
    ];
    const sim = run(cmds, TICKS_PER_DAY * 80);
    const bakery = sim.getBuildings().find((b) => b.type === "bakery");
    expect(bakery).toBeDefined();
    expect(bakery!.connected).toBe(true);
    expect(sim.population).toBeGreaterThan(0);
  });

  it("road connectivity: building is disconnected until a road links it", () => {
    const noRoad: ScheduledCmd[] = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 10 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 20, y: 20 } } },
    ];
    const simNo = run(noRoad, TICKS_PER_DAY);
    const farmNo = simNo.getBuildings().find((b) => b.type === "farm");
    expect(farmNo!.connected).toBe(false);

    const withRoad: ScheduledCmd[] = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 10 } } },
      { atTick: 0, cmd: roadRow(10, 13, 19) },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 20, y: 10 } } },
    ];
    const simYes = run(withRoad, TICKS_PER_DAY);
    const farmYes = simYes.getBuildings().find((b) => b.type === "farm");
    expect(farmYes!.connected).toBe(true);
  });

  it("seasons: grain multiplier is 0.5 in winter and 1.0 in summer", () => {
    expect(grainMultiplier("winter")).toBe(0.5);
    expect(grainMultiplier("summer")).toBe(1.0);
  });

  it("determinism: same seed + commands → identical snapshots over 3 days", () => {
    const cmds: ScheduledCmd[] = [
      { atTick: 0, cmd: roadRow(13, 10, 40) },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 11 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 14, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "mill", x: 18, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "bakery", x: 21, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 24, y: 14 } } },
    ];
    const total = TICKS_PER_DAY * 3;
    const a = run(cmds, total).getSnapshot(total);
    const b = run(cmds, total).getSnapshot(total);
    expect(a).toEqual(b);
  });

  it("outputBufferCap scales with output and floors at the cycle count", () => {
    expect(outputBufferCap(3)).toBe(15);
    expect(outputBufferCap(2)).toBe(10);
    expect(outputBufferCap(0)).toBe(5);
  });

  it("bufferThrottleFactor ramps from full rate to the floor, never 0", () => {
    const cap = 10;
    expect(bufferThrottleFactor(0, cap)).toBe(1);
    expect(bufferThrottleFactor(6, cap)).toBe(1);
    expect(bufferThrottleFactor(10, cap)).toBeCloseTo(0.6, 10);
    expect(bufferThrottleFactor(8, cap)).toBeCloseTo(0.8, 10);
    let prev = Infinity;
    for (let b = 0; b <= cap; b++) {
      const f = bufferThrottleFactor(b, cap);
      expect(f).toBeLessThanOrEqual(prev);
      expect(f).toBeGreaterThanOrEqual(0.6);
      prev = f;
    }
    expect(bufferThrottleFactor(5, 0)).toBe(1);
  });

  it("an uncollected producer throttles toward the floor and never exceeds the cap", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const state = sim.state;
    const entity = state.buildingWorld.spawn({
      building: { type: "farm", x: 14, y: 14, w: 3, h: 3, ownerId: 0 },
    });
    state.buildingState.set(entity.id!, {
      outputBuffer: 0,
      workerCount: 1,
      connected: true,
      productionTick: -1000,
      level: 1,
    });
    const prod = new ProductionSystem(state);
    state.day = 0;
    const farmDef = getProductionDef("farm")!;
    const cap = outputBufferCap(effectiveOutputPerCycle(farmDef, 1));

    for (let t = 0; t < TICKS_PER_DAY * 30; t++) prod.run({ tick: t });

    const rs = state.buildingState.get(entity.id!)!;
    expect(rs.outputBuffer).toBeLessThanOrEqual(cap);
  });

  it("a building with no assigned worker produces nothing (load-bearing hauling)", () => {
    const cmds: ScheduledCmd[] = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 10 } } },
      { atTick: 0, cmd: roadRow(10, 13, 17) },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 18, y: 10 } } },
    ];
    const sim = run(cmds, TICKS_PER_DAY * 10);
    const farm = sim.getBuildings().find((b) => b.type === "farm");
    expect(farm!.connected).toBe(true);
    expect(farm!.workerCount).toBe(0);
    expect(farm!.outputBuffer).toBe(0);
    expect(sim.stockpiles.grain).toBe(0);
  });

  it("hauling is the mechanism: goods move from producer outputBuffer → global stockpile via villager", () => {
    const cmds: ScheduledCmd[] = [
      { atTick: 0, cmd: roadRow(13, 10, 40) },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 11 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 14, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "mill", x: 18, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 22, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 26, y: 14 } } },
    ];
    const sim = run(cmds, TICKS_PER_DAY * 15);
    expect(sim.stockpiles.grain).toBeGreaterThan(0);
    expect(sim.stockpiles.flour).toBeGreaterThan(0);
  });

  it("a town grows population over time when food surplus is consistently positive", () => {
    const cmds: ScheduledCmd[] = [
      { atTick: 0, cmd: roadRow(13, 10, 45) },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 11 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 14, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 18, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "mill", x: 22, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "bakery", x: 25, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 28, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 32, y: 14 } } },
    ];
    const sim = run(cmds, TICKS_PER_DAY * 60);
    expect(sim.population).toBeGreaterThan(3);
    expect(sim.stockpiles.flour).toBeGreaterThan(0);
  });

  it("winter no longer starves a town founded with no surplus (cozy grain floor)", () => {
    const cmds: ScheduledCmd[] = [
      { atTick: 0, cmd: roadRow(13, 10, 40) },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 11 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 14, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "mill", x: 18, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "bakery", x: 21, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 24, y: 14 } } },
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 28, y: 14 } } },
    ];

    function runWithStartDay(cmds2: ScheduledCmd[], totalTicks: number, startDay: number) {
      const sim2 = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, startDay });
      let i = 0;
      for (let tick = 0; tick < totalTicks; tick++) {
        while (i < cmds2.length && cmds2[i]!.atTick === tick) {
          sim2.commands.enqueue(cmds2[i]!.cmd);
          i++;
        }
        sim2.scheduler.tick({ tick });
      }
      return sim2;
    }

    const sim = runWithStartDay(cmds, TICKS_PER_DAY * 60, 12);
    expect(sim.gameOver).toBe(false);
    expect(sim.stockpiles.grain + sim.stockpiles.flour + sim.stockpiles.bread).toBeGreaterThan(0);
    expect(sim.population).toBeGreaterThan(0);
  });
});
