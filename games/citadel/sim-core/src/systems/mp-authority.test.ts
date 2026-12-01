import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import { makePlayerState } from "../sim-state";
import type { CitadelSimResult } from "../sim-bootstrap";
import type { TerrainGrid } from "../world/terrain";
import { TerrainType } from "../world/terrain";

const TPD = 20;

function findGrass(t: TerrainGrid, w: number, h: number, sx: number, sy: number): { x: number; y: number } {
  for (let r = 0; r < 50; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx,
          y = sy + dy;
        if (x < 0 || y < 0 || x + w > t.width || y + h > t.height) continue;
        let ok = true;
        for (let yy = 0; yy < h && ok; yy++)
          for (let xx = 0; xx < w; xx++)
            if (t.cells[(y + yy) * t.width + (x + xx)] !== TerrainType.Grass) {
              ok = false;
              break;
            }
        if (ok) return { x, y };
      }
    }
  }
  throw new Error("no grass footprint found");
}

function asPlayer(
  sim: CitadelSimResult,
  id: number,
  cmd: Parameters<typeof sim.commands.enqueue>[0],
  tick: number,
): void {
  sim.commands.enqueue({ type: "setActivePlayer", payload: { id } });
  sim.commands.enqueue(cmd);
  sim.scheduler.tick({ tick });
}

function boot2(): CitadelSimResult {
  const sim = bootstrapSim({ seed: 1, ticksPerDay: TPD, worldWidth: 64, worldHeight: 64, multiplayer: true });
  sim.state.players.push(makePlayerState(1));
  return sim;
}

function hallAt(sim: CitadelSimResult, x: number, y: number): boolean {
  return [...sim.world.query("building")].some(
    (e) => e.building.type === "town-hall" && e.building.x === x && e.building.y === y,
  );
}

describe("Citadel 38 P0#1 — demolish ownership", () => {
  it("a rival cannot raze your town-hall; the owner can", () => {
    const sim = boot2();
    const s = findGrass(sim.terrain, 3, 3, 20, 20);
    asPlayer(sim, 0, { type: "placeBuilding", payload: { buildingType: "town-hall", x: s.x, y: s.y } }, 0);
    expect(hallAt(sim, s.x, s.y)).toBe(true);

    asPlayer(sim, 1, { type: "demolish", payload: { x: s.x, y: s.y } }, 1);
    expect(hallAt(sim, s.x, s.y)).toBe(true);

    asPlayer(sim, 0, { type: "demolish", payload: { x: s.x, y: s.y } }, 2);
    expect(hallAt(sim, s.x, s.y)).toBe(false);
  });
});

describe("Citadel 38 P0#2 — upgradeBuilding ownership", () => {
  it("a rival cannot upgrade (and drain the cost of) your building; the owner can", () => {
    const sim = boot2();
    const s = findGrass(sim.terrain, 2, 2, 20, 20);
    asPlayer(sim, 0, { type: "placeBuilding", payload: { buildingType: "house", x: s.x, y: s.y } }, 0);

    const p0 = sim.state.players[0]!;
    p0.tier = "Village";
    p0.stockpiles.planks = 4;
    p0.stockpiles.stone = 4;

    const houseId = [...sim.world.query("building")].find((e) => e.building.type === "house")!.id!;
    const levelOf = (): number => sim.state.buildingState.get(houseId)!.level;

    asPlayer(sim, 1, { type: "upgradeBuilding", payload: { x: s.x, y: s.y } }, 1);
    expect(levelOf()).toBe(1);
    expect(p0.stockpiles.planks).toBe(4);
    expect(p0.stockpiles.stone).toBe(4);

    asPlayer(sim, 0, { type: "upgradeBuilding", payload: { x: s.x, y: s.y } }, 2);
    expect(levelOf()).toBe(2);
    expect(p0.stockpiles.planks).toBe(0);
    expect(p0.stockpiles.stone).toBe(0);
  });
});

describe("Citadel 38 #13 — keepPresent counts the town-hall (isKeep)", () => {
  it("a placed town-hall makes the owner's snapshot report keepPresent", () => {
    const sim = boot2();
    const s = findGrass(sim.terrain, 3, 3, 20, 20);
    asPlayer(sim, 0, { type: "placeBuilding", payload: { buildingType: "town-hall", x: s.x, y: s.y } }, 0);
    expect(sim.getSnapshot(1).keepPresent).toBe(true);
  });
});
