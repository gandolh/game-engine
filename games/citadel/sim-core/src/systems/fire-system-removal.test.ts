import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import type { CitadelSimResult } from "../sim-bootstrap";
import { localPlayer } from "../sim-state";
import { countActiveFires } from "./fire-system";
import { coversRect } from "../entities/building";
import { isWalkable } from "../world/terrain";
import { computeRaiderPath } from "./raid-spawn";

const TICKS_PER_DAY = 20;
const WORLD = 64;

function newSim(cozyThreats: boolean): CitadelSimResult {
  return bootstrapSim({
    seed: 0xc0ffee,
    ticksPerDay: TICKS_PER_DAY,
    worldWidth: WORLD,
    worldHeight: WORLD,
    cozyThreats,
  });
}

function findClear(sim: CitadelSimResult, size: number, ox = 0, oy = 0): { x: number; y: number } {
  const taken = (x: number, y: number): boolean => sim.state.buildingTiles.has(y * WORLD + x);
  for (let r = 0; r < 40; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = WORLD / 2 + ox + dx;
        const y = WORLD / 2 + oy + dy;
        let ok = true;
        for (let yy = 0; yy < size && ok; yy++) {
          for (let xx = 0; xx < size; xx++) {
            if (!isWalkable(sim.terrain, x + xx, y + yy) || taken(x + xx, y + yy)) ok = false;
          }
        }
        if (ok) return { x, y };
      }
    }
  }
  throw new Error("no clear ground");
}

function place(sim: CitadelSimResult, buildingType: string, x: number, y: number): number {
  sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType, x, y } });
  sim.scheduler.tick({ tick: 0 });
  for (const entity of sim.state.buildingWorld.query("building")) {
    if (entity.building.x === x && entity.building.y === y) return entity.id!;
  }
  throw new Error(`${buildingType} was not placed`);
}

function ignite(sim: CitadelSimResult, id: number, burnTicksLeft: number): void {
  localPlayer(sim.state).fireState.set(id, { burning: true, burnTicksLeft, destroyed: false });
}

describe("a burning building that leaves the town takes its fire with it", () => {
  it("demolished", () => {
    const sim = newSim(true);
    const at = findClear(sim, 2);
    ignite(sim, place(sim, "house", at.x, at.y), 200);
    expect(countActiveFires(sim.state)).toBe(1);

    sim.commands.enqueue({ type: "demolish", payload: at });
    sim.scheduler.tick({ tick: 1 });

    expect(countActiveFires(sim.state)).toBe(0);
  });

  it("burned down", () => {
    const sim = newSim(false);
    const at = findClear(sim, 2);
    const id = place(sim, "house", at.x, at.y);
    ignite(sim, id, 1);

    sim.scheduler.tick({ tick: 1 });

    expect(sim.state.buildingState.has(id)).toBe(false);
    expect(countActiveFires(sim.state)).toBe(0);
  });

  it("razed by a raid", () => {
    const sim = newSim(false);
    const lp = localPlayer(sim.state);
    lp.tier = "Town";
    const keepAt = findClear(sim, 3);
    place(sim, "keep", keepAt.x, keepAt.y);
    const farmAt = findClear(sim, 3, 8, 8);
    const farmId = place(sim, "farm", farmAt.x, farmAt.y);
    ignite(sim, farmId, 200);
    const keep = lp.keepPosition!;
    const spawn = findClear(sim, 1, -10, 0);
    const path = computeRaiderPath(spawn.x, spawn.y, keep.x, keep.y, sim.state, lp, sim.terrain)!;
    const last = path[path.length - 1]!;
    lp.raiders.push({
      id: 1,
      x: last.x,
      y: last.y,
      tileX: last.x,
      tileY: last.y,
      path,
      pathStep: path.length,
      strength: 1000,
      resolved: false,
    });

    sim.scheduler.tick({ tick: 1 });

    expect(sim.state.buildingState.has(farmId)).toBe(false);
    expect(countActiveFires(sim.state)).toBe(0);
  });
});

describe("the fire's cache of the town", () => {
  it("forgets a well replaced during one pause, so the fire burns at the plain rate again", () => {
    const sim = newSim(true);
    const at = findClear(sim, 2);
    const id = place(sim, "house", at.x, at.y);
    let wellAt: { x: number; y: number } | undefined;
    for (let dy = -2; dy <= 3 && wellAt === undefined; dy++) {
      for (let dx = -2; dx <= 3; dx++) {
        const x = at.x + dx;
        const y = at.y + dy;
        if (!isWalkable(sim.terrain, x, y) || sim.state.buildingTiles.has(y * WORLD + x)) continue;
        if (!coversRect("well", x, y, at.x + 1, at.y + 1)) continue;
        wellAt = { x, y };
        break;
      }
    }
    place(sim, "well", wellAt!.x, wellAt!.y);
    ignite(sim, id, 200);
    const left = (): number => localPlayer(sim.state).fireState.get(id)!.burnTicksLeft;
    sim.scheduler.tick({ tick: 1 });
    expect(left()).toBeLessThan(199);

    const elsewhere = findClear(sim, 1, 12, 0);
    sim.commands.enqueue({ type: "demolish", payload: wellAt! });
    sim.commands.enqueue({ type: "placeRoad", payload: { tiles: [elsewhere] } });
    sim.applyCommands({ tick: 2 });
    const before = left();
    sim.scheduler.tick({ tick: 2 });

    expect(before - left()).toBe(1);
  });
});
