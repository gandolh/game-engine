import { describe, it, expect } from "vitest";
import { bootstrapSim } from "./sim-bootstrap";
import { WORLD_WIDTH } from "./world/terrain";
import type { CitadelCommand } from "./snapshot/index";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

function runWithCommands(
  commands: Array<{ atTick: number; cmd: CitadelCommand }>,
  totalTicks: number,
): {
  buildings: ReturnType<ReturnType<typeof bootstrapSim>["getBuildings"]>;
  walkable: Uint8Array;
} {
  const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });

  let cmdIdx = 0;
  for (let tick = 0; tick < totalTicks; tick++) {
    while (cmdIdx < commands.length && commands[cmdIdx]!.atTick === tick) {
      sim.commands.enqueue(commands[cmdIdx]!.cmd);
      cmdIdx++;
    }
    sim.scheduler.tick({ tick });
  }

  return {
    buildings: sim.getBuildings(),
    walkable: sim.walkable.slice(),
  };
}

const COMMAND_LOG: Array<{ atTick: number; cmd: CitadelCommand }> = [
  { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 10, y: 10 } } },
  { atTick: 5, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 20, y: 20 } } },
  { atTick: 10, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 30, y: 30 } } },
];

const TOTAL_TICKS = 30;

describe("CitadelSim Phase 1 — determinism & placement", () => {
  it("replay: same command log → byte-identical walkable grid", () => {
    const run1 = runWithCommands(COMMAND_LOG, TOTAL_TICKS);
    const run2 = runWithCommands(COMMAND_LOG, TOTAL_TICKS);

    expect(run1.walkable).toEqual(run2.walkable);
  });

  it("replay: same command log → identical building set", () => {
    const run1 = runWithCommands(COMMAND_LOG, TOTAL_TICKS);
    const run2 = runWithCommands(COMMAND_LOG, TOTAL_TICKS);

    const sort = (bs: typeof run1.buildings) => [...bs].sort((a, b) => a.x - b.x || a.y - b.y);

    expect(sort(run1.buildings)).toEqual(sort(run2.buildings));
  });

  it("placed 2×2 house footprint tiles are marked non-walkable", () => {
    const log: Array<{ atTick: number; cmd: CitadelCommand }> = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 5, y: 5 } } },
    ];
    const { walkable } = runWithCommands(log, 5);

    const W = WORLD_WIDTH;
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const tx = 5 + dx;
        const ty = 5 + dy;
        const idx = ty * W + tx;
        expect(walkable[idx], `tile (${tx},${ty}) should be blocked`).toBe(0);
      }
    }
  });

  it("tiles adjacent to the house footprint remain walkable (if grass)", () => {
    const log: Array<{ atTick: number; cmd: CitadelCommand }> = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 5, y: 5 } } },
    ];
    const { walkable } = runWithCommands(log, 5);

    const W = WORLD_WIDTH;
    const rightIdx = 5 * W + 7;
    const belowIdx = 7 * W + 5;

    const rightVal = walkable[rightIdx];
    const belowVal = walkable[belowIdx];
    expect(rightVal).toBe(1);
    expect(belowVal).toBe(1);
  });

  it("demolish removes the building and restores walkable tiles", () => {
    const log: Array<{ atTick: number; cmd: CitadelCommand }> = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 5, y: 5 } } },
      { atTick: 3, cmd: { type: "demolish", payload: { x: 5, y: 5 } } },
    ];
    const { buildings, walkable } = runWithCommands(log, 10);

    expect(buildings).toHaveLength(0);

    const W = WORLD_WIDTH;
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const tx = 5 + dx;
        const ty = 5 + dy;
        const idx = ty * W + tx;
        expect(walkable[idx], `tile (${tx},${ty}) should be walkable after demolish`).toBe(1);
      }
    }
  });

  it("invalid placement (water tile) is silently ignored", () => {
    const log: Array<{ atTick: number; cmd: CitadelCommand }> = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 200, y: 200 } } },
    ];
    const { buildings } = runWithCommands(log, 5);
    expect(buildings).toHaveLength(0);
  });

  it("overlapping placement is silently ignored", () => {
    const log: Array<{ atTick: number; cmd: CitadelCommand }> = [
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 10, y: 10 } } },
      { atTick: 1, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 11, y: 11 } } },
    ];
    const { buildings } = runWithCommands(log, 5);
    expect(buildings).toHaveLength(1);
    expect(buildings[0]?.x).toBe(10);
    expect(buildings[0]?.y).toBe(10);
  });
});

describe("Citadel 97/13 — snapshot carries authoritative pacing defaults", () => {
  it("getSnapshot emits transport-agnostic defaults: isHost=true, speed=1, paused=false", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const snap = sim.getSnapshot(0);
    expect(snap.isHost).toBe(true);
    expect(snap.speed).toBe(1);
    expect(snap.paused).toBe(false);
  });
});
