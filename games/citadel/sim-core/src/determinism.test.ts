import { describe, expect, it } from "vitest";
import { bootstrapSim } from "./sim-bootstrap";
import type { CitadelCommand, RenderSnapshot } from "./snapshot/index";
import { TerrainType, type TerrainGrid } from "./world/terrain";

const TICKS_PER_DAY = 20;
const DAYS = 8;

function findGrass(t: TerrainGrid, size: number, fromX: number, fromY: number): { x: number; y: number } {
  for (let y = fromY; y + size <= t.height; y++) {
    for (let x = fromX; x + size <= t.width; x++) {
      const rows = Array.from({ length: size }, (_, dy) =>
        t.cells.subarray((y + dy) * t.width + x, (y + dy) * t.width + x + size),
      );
      if (rows.every((row) => row.every((cell) => cell === TerrainType.Grass))) return { x, y };
    }
  }
  throw new Error(`no ${size}x${size} grass from (${fromX},${fromY})`);
}

function place(buildingType: string, at: { x: number; y: number }): CitadelCommand {
  return { type: "placeBuilding", payload: { buildingType, x: at.x, y: at.y } };
}

/** The snapshot at the end of each of the 8 days, from a fixed command log. */
function play(seed: number): RenderSnapshot[] {
  const sim = bootstrapSim({ seed, ticksPerDay: TICKS_PER_DAY });
  const log = new Map<number, CitadelCommand>([
    [0, place("house", findGrass(sim.terrain, 2, 20, 20))],
    [5, place("farm", findGrass(sim.terrain, 3, 26, 26))],
    [TICKS_PER_DAY, place("house", findGrass(sim.terrain, 2, 32, 32))],
    [TICKS_PER_DAY * 3, place("farm", findGrass(sim.terrain, 3, 38, 38))],
  ]);
  const days: RenderSnapshot[] = [];
  for (let tick = 0; tick < DAYS * TICKS_PER_DAY; tick++) {
    const command = log.get(tick);
    if (command) sim.commands.enqueue(command);
    sim.scheduler.tick({ tick });
    if ((tick + 1) % TICKS_PER_DAY === 0) days.push(structuredClone(sim.getSnapshot(tick)));
  }
  return days;
}

describe("a Citadel run is deterministic", () => {
  it.each([1, 9, 0xc17ade1])("seed %i gives the same snapshot at the end of each of 8 days", (seed) => {
    const first = play(seed);
    expect(first).toHaveLength(DAYS);
    expect(first.at(-1)?.buildings.length).toBe(4);
    expect(play(seed)).toEqual(first);
  });
});
