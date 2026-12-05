import { describe, it, expect } from "vitest";
import { World, OccupancyGrid, createRng, rebuildWalkable } from "@engine/core";
import type { BuildingEntity } from "../entities/building";
import type { VillagerEntity } from "../entities/villager";
import type { SimState } from "../sim-state";
import { makePlayerState } from "../sim-state";
import { TerrainType } from "../world/terrain";
import type { TerrainGrid } from "../world/terrain";
import {
  createPlacementContext,
  placeOne,
  placeDragged,
  describeReject,
  actsAsKeepAnchor,
  isWalkableTile,
  rebakeWalkable,
} from "./placement";

function makeTerrain(width = 32, height = 32): TerrainGrid {
  return { cells: new Uint8Array(width * height), width, height };
}

function makeState(width = 32, height = 32): SimState {
  return {
    width,
    height,
    ticksPerDay: 20,
    daysPerYear: 16,
    buildingWorld: new World<BuildingEntity>(),
    villagerWorld: new World<VillagerEntity>(),
    occupancy: new OccupancyGrid(width, height),
    roadGrid: new Uint8Array(width * height),
    buildingTiles: new Map<number, number>(),
    buildingState: new Map(),
    nextVillagerId: 1,
    connectivityDirty: true,
    events: [],
    eventsSeq: 0,
    rng: createRng(1).fork("placement-test"),
    day: 0,
    players: [makePlayerState(0)],
    localId: 0,
    armies: [],
    nextArmyId: 1,
    commandLog: [],
  };
}

describe("placement (unit, no bootstrapSim)", () => {
  it("rejects a tier-locked building type and mutates nothing", () => {
    const state = makeState();
    const terrain = makeTerrain();
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    const r = placeOne(ctx, "wall", 5, 5);
    expect(r).toBe("tier");
    expect(describeReject(state, "wall", r)).toContain("Village");

    expect([...state.buildingWorld.query("building")]).toHaveLength(0);
    expect(state.occupancy.isOccupied(5, 5)).toBe(false);
    expect(state.buildingTiles.size).toBe(0);
  });

  it("places a building, then rejects a second placement on the same tiles as occupied", () => {
    const state = makeState();
    const terrain = makeTerrain();
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    const ok = placeOne(ctx, "house", 10, 10);
    expect(ok).toBe("ok");
    expect([...state.buildingWorld.query("building")]).toHaveLength(1);
    expect(state.buildingTiles.has(10 * state.width + 10)).toBe(true);

    const rejected = placeOne(ctx, "house", 10, 10);
    expect(rejected).toBe("occupied");
    expect(describeReject(state, "house", rejected)).toContain("taken");
    expect([...state.buildingWorld.query("building")]).toHaveLength(1);
  });

  it("rejects an out-of-bounds placement", () => {
    const state = makeState();
    const terrain = makeTerrain();
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    const r = placeOne(ctx, "house", state.width - 1, state.height - 1);
    expect(r).toBe("bounds");
    expect(describeReject(state, "house", r)).toContain("Off the map");
  });

  it("rejects for cost when chargeBuildCost is on and the player is broke", () => {
    const state = makeState();
    const terrain = makeTerrain();
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: true,
      enforceTerritory: false,
      multiplayer: false,
    });

    const r = placeOne(ctx, "house", 4, 4);
    expect(r).toBe("cost");
    expect([...state.buildingWorld.query("building")]).toHaveLength(0);
  });

  it("placeDragged coalesces a fully tier-locked drag into one summary event", () => {
    const state = makeState();
    const terrain = makeTerrain();
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    const tiles = [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
    ];
    placeDragged(ctx, "wall", tiles);
    expect(state.events).toHaveLength(1);
    expect(state.events[0]).toContain("3 walls need Village tier");
    expect([...state.buildingWorld.query("building")]).toHaveLength(0);
  });

  it("actsAsKeepAnchor: solo town-hall is civic-only, MP town-hall anchors", () => {
    expect(actsAsKeepAnchor("town-hall", false)).toBe(false);
    expect(actsAsKeepAnchor("town-hall", true)).toBe(true);
    expect(actsAsKeepAnchor("keep", false)).toBe(true);
    expect(actsAsKeepAnchor("keep", true)).toBe(true);
    expect(actsAsKeepAnchor("house", false)).toBe(false);
  });
});

describe("audit-10: rebakeWalkable patches in place instead of rebuilding the whole grid", () => {
  it("a 60-tile road drag performs ZERO full-grid rebuilds — only per-tile in-place patches", () => {
    const state = makeState(80, 80);
    const terrain = makeTerrain(80, 80);
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    const afterBootstrapBake = ctx.walkable;

    const tiles = Array.from({ length: 60 }, (_v, i) => ({ x: i, y: 40 }));
    placeDragged(ctx, "road", tiles);

    expect(ctx.walkable).toBe(afterBootstrapBake);
    expect(state.buildingTiles.size).toBe(60);
    for (const t of tiles) {
      expect(ctx.walkable[t.y * state.width + t.x]).toBe(0);
    }
  });

  it("a single placeOne patches in place too (not just placeDragged's loop)", () => {
    const state = makeState(32, 32);
    const terrain = makeTerrain(32, 32);
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });
    const afterBootstrapBake = ctx.walkable;

    expect(placeOne(ctx, "house", 10, 10)).toBe("ok");
    expect(ctx.walkable).toBe(afterBootstrapBake);
    expect(ctx.walkable[10 * state.width + 10]).toBe(0);
  });

  function assertMatchesFullRebuildOracle(state: SimState, terrain: TerrainGrid, ctx: { walkable: Uint8Array }): void {
    const oracle = rebuildWalkable(state.width, state.height, state.occupancy, (tx, ty) =>
      isWalkableTile(state, terrain, tx, ty),
    );
    expect(Array.from(ctx.walkable)).toEqual(Array.from(oracle));
  }

  it("patched grid matches a full-rebuild oracle after a mixed placement batch", () => {
    const state = makeState(48, 48);
    const terrain = makeTerrain(48, 48);
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    expect(placeOne(ctx, "house", 5, 5)).toBe("ok");
    placeDragged(ctx, "road", [
      { x: 10, y: 10 },
      { x: 11, y: 10 },
      { x: 12, y: 10 },
    ]);
    expect(placeOne(ctx, "storehouse", 20, 20)).toBe("ok");

    assertMatchesFullRebuildOracle(state, terrain, ctx);
  });

  it("patched grid matches the oracle for a bridge placement (the roads-mode path)", () => {
    const state = makeState(16, 16);
    const terrain = makeTerrain(16, 16);
    terrain.cells[8 * 16 + 8] = TerrainType.Water;
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    expect(placeOne(ctx, "road", 8, 8)).toBe("ok");
    expect(ctx.walkable[8 * 16 + 8]).toBe(0);

    assertMatchesFullRebuildOracle(state, terrain, ctx);
  });

  it("patched grid matches the oracle after a demolish (including a demolished bridge)", () => {
    const state = makeState(16, 16);
    const terrain = makeTerrain(16, 16);
    terrain.cells[8 * 16 + 8] = TerrainType.Water;
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    expect(placeOne(ctx, "house", 2, 2)).toBe("ok");
    expect(placeOne(ctx, "road", 8, 8)).toBe("ok");

    function demolish(x: number, y: number, w: number, h: number, isRoad: boolean): void {
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) state.buildingTiles.delete((y + dy) * state.width + (x + dx));
      }
      if (isRoad) state.roadGrid[y * state.width + x] = 0;
      const freedFp = { x, y, w, h };
      state.occupancy.remove(freedFp);
      rebakeWalkable(ctx, "roads", freedFp);
    }
    demolish(2, 2, 2, 2, false);
    demolish(8, 8, 1, 1, true);

    expect(ctx.walkable[8 * 16 + 8]).toBe(0);
    expect(ctx.walkable[2 * 16 + 2]).toBe(1);

    assertMatchesFullRebuildOracle(state, terrain, ctx);
  });
});
