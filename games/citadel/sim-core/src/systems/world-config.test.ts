import { describe, it, expect } from "vitest";
import { bootstrapSim, loadFromSave } from "../sim-bootstrap";
import { localPlayer, makePlayerState } from "../sim-state";
import { WORLD_WIDTH, WORLD_HEIGHT, TerrainType } from "../world/terrain";
import type { TerrainGrid } from "../world/terrain";
import { bfsPath } from "../world/pathfinder";

const TICKS_PER_DAY = 20;

function findGrass(terrain: TerrainGrid, w: number, h: number, sx: number, sy: number): { x: number; y: number } {
  for (let r = 0; r < 60; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx;
        const y = sy + dy;
        if (x < 0 || y < 0 || x + w > terrain.width || y + h > terrain.height) continue;
        let ok = true;
        for (let yy = 0; yy < h && ok; yy++)
          for (let xx = 0; xx < w; xx++) {
            if (terrain.cells[(y + yy) * terrain.width + (x + xx)] !== TerrainType.Grass) {
              ok = false;
              break;
            }
          }
        if (ok) return { x, y };
      }
    }
  }
  return { x: sx, y: sy };
}

describe("Citadel 29 — configurable world + town-hall", () => {
  it("defaults every grid-backed allocation to WORLD_WIDTH × WORLD_HEIGHT", () => {
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY });
    expect(sim.state.width).toBe(WORLD_WIDTH);
    expect(sim.state.height).toBe(WORLD_HEIGHT);
    expect(sim.terrain.width).toBe(WORLD_WIDTH);
    expect(sim.terrain.height).toBe(WORLD_HEIGHT);
    expect(sim.terrain.cells.length).toBe(WORLD_WIDTH * WORLD_HEIGHT);
    expect(sim.roadGrid.length).toBe(WORLD_WIDTH * WORLD_HEIGHT);
  });

  it("the default world is the 192×192 one brief 110 chose", () => {
    expect(WORLD_WIDTH).toBe(192);
    expect(WORLD_HEIGHT).toBe(192);
  });

  it("sizes every grid-backed allocation + the pathfinder to a configured 256×256 world", () => {
    const W = 256,
      H = 256;
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: W, worldHeight: H });
    expect(sim.state.width).toBe(W);
    expect(sim.state.height).toBe(H);
    expect(sim.terrain.width).toBe(W);
    expect(sim.terrain.height).toBe(H);
    expect(sim.terrain.cells.length).toBe(W * H);
    expect(sim.roadGrid.length).toBe(W * H);
    expect(sim.walkable.length).toBe(W * H);

    const passable = (x: number, y: number): boolean =>
      x >= 0 &&
      y >= 0 &&
      x < W &&
      y < H &&
      sim.terrain.cells[y * W + x] !== TerrainType.Water &&
      sim.terrain.cells[y * W + x] !== TerrainType.Rough;
    const strip = findGrass(sim.terrain, 4, 1, Math.floor(W / 2), Math.floor(H / 2));
    const path = bfsPath(strip.x, strip.y, strip.x + 3, strip.y, passable, W, H);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThan(0);

    for (let t = 0; t < TICKS_PER_DAY * 3; t++) sim.scheduler.tick({ tick: t });
    expect(sim.getSnapshot(TICKS_PER_DAY * 3)).toBeDefined();
  });

  it("town-hall is a non-tier-locked CIVIC building in solo — placeable, NO keep anchor", () => {
    const W = 256,
      H = 256;
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: W, worldHeight: H });
    const lp = localPlayer(sim.state);
    expect(sim.state.players.length).toBe(1);
    expect(lp.tier).toBe("Hamlet");
    expect(lp.keepPosition).toBeNull();

    const spot = findGrass(sim.terrain, 3, 3, Math.floor(W / 2), Math.floor(H / 2));
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "town-hall", x: spot.x, y: spot.y } });
    sim.scheduler.tick({ tick: 0 });

    const halls = [...sim.world.query("building")].filter((e) => e.building.type === "town-hall");
    expect(halls.length).toBe(1);
    expect(halls[0]!.building.ownerId).toBe(0);
    expect(lp.keepPosition).toBeNull();
  });

  it("town-hall sets the owner's keep anchor in MULTIPLAYER (the match anchor)", () => {
    const W = 256,
      H = 256;
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: W, worldHeight: H, multiplayer: true });
    sim.state.players.push(makePlayerState(1));
    const lp = localPlayer(sim.state);
    expect(lp.keepPosition).toBeNull();

    const spot = findGrass(sim.terrain, 3, 3, Math.floor(W / 2), Math.floor(H / 2));
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "town-hall", x: spot.x, y: spot.y } });
    sim.scheduler.tick({ tick: 0 });

    expect(lp.keepPosition).not.toBeNull();
    expect(lp.keepPosition!.x).toBe(spot.x + 1);
    expect(lp.keepPosition!.y).toBe(spot.y + 1);
  });

  it("regression: the peer who FOUNDS an MP room anchors its hall while still alone", () => {
    const W = 256,
      H = 256;
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: W, worldHeight: H, multiplayer: true });
    const lp = localPlayer(sim.state);
    expect(sim.state.players.length).toBe(1);

    const spot = findGrass(sim.terrain, 3, 3, Math.floor(W / 2), Math.floor(H / 2));
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "town-hall", x: spot.x, y: spot.y } });
    sim.scheduler.tick({ tick: 0 });

    expect(lp.keepPosition).not.toBeNull();
    expect(lp.keepPosition!.x).toBe(spot.x + 1);

    expect(sim.getSnapshot(1).keepPresent).toBe(true);
    sim.state.players.push(makePlayerState(1));
    expect(sim.getSnapshot(1).keepPresent).toBe(true);
    expect(lp.keepPosition).not.toBeNull();
  });

  it("a save round-trips the world size AND `multiplayer`, so a replayed MP hall keeps its anchor", () => {
    const W = 256,
      H = 256;
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: W, worldHeight: H, multiplayer: true });
    const spot = findGrass(sim.terrain, 3, 3, Math.floor(W / 2), Math.floor(H / 2));
    expect(spot.x).toBeGreaterThan(95);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "town-hall", x: spot.x, y: spot.y } });
    sim.scheduler.tick({ tick: 0 });
    const before = localPlayer(sim.state).keepPosition;
    expect(before).not.toBeNull();

    const save = sim.serializeSave(1);
    expect(save.multiplayer).toBe(true);
    expect(save.worldWidth).toBe(W);
    expect(save.worldHeight).toBe(H);

    const reloaded = loadFromSave(save);
    expect(reloaded.state.width).toBe(W);
    const halls = [...reloaded.world.query("building")].filter((e) => e.building.type === "town-hall");
    expect(halls.length).toBe(1);
    const after = localPlayer(reloaded.state).keepPosition;
    expect(after).not.toBeNull();
    expect(after).toEqual(before);
  });

  it("a pre-brief-108 save (no `multiplayer` field) replays as solo — the bootstrap default", () => {
    const W = 96,
      H = 96;
    const sim = bootstrapSim({ seed: 1, ticksPerDay: TICKS_PER_DAY, worldWidth: W, worldHeight: H });
    const spot = findGrass(sim.terrain, 3, 3, 40, 40);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "town-hall", x: spot.x, y: spot.y } });
    sim.scheduler.tick({ tick: 0 });

    const { multiplayer: _omitted, ...legacy } = sim.serializeSave(1);
    const reloaded = loadFromSave(legacy);
    expect(localPlayer(reloaded.state).keepPosition).toBeNull();
  });
});
