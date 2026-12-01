import { describe, it, expect } from "vitest";
import { World, OccupancyGrid, createRng } from "@engine/core";
import type { BuildingEntity } from "./entities/building";
import type { VillagerEntity } from "./entities/villager";
import type { SimState } from "./sim-state";
import { makePlayerState } from "./sim-state";
import type { TerrainGrid } from "./world/terrain";
import { createPlacementContext, placeOne, removeBuildingTiles } from "./systems/placement";
import { getBuildings, getVillagers } from "./snapshot-builder";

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
    rng: createRng(1).fork("snapshot-builder-test"),
    day: 0,
    players: [makePlayerState(0)],
    localId: 0,
    armies: [],
    nextArmyId: 1,
    commandLog: [],
  };
}

function freshIndex(state: SimState): Map<number, number> {
  const idx = new Map<number, number>();
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.id === undefined) continue;
    const b = entity.building;
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const tx = b.x + dx;
        const ty = b.y + dy;
        if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) continue;
        idx.set(ty * state.width + tx, entity.id);
      }
    }
  }
  return idx;
}

function findAt(state: SimState, x: number, y: number): BuildingEntity {
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.x === x && entity.building.y === y) return entity;
  }
  throw new Error(`no building at (${x},${y})`);
}

describe("audit-14: persistent buildingTiles index", () => {
  it("place -> demolish -> re-place on the same tiles matches a freshly-computed index", () => {
    const state = makeState();
    const terrain = makeTerrain();
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    expect(placeOne(ctx, "storehouse", 5, 5)).toBe("ok");
    expect(placeOne(ctx, "farm", 10, 10)).toBe("ok");
    expect(state.buildingTiles).toEqual(freshIndex(state));

    const storehouse = findAt(state, 5, 5);
    const oldId = storehouse.id!;
    removeBuildingTiles(state, 5, 5, 3, 2);
    state.occupancy.remove({ x: 5, y: 5, w: 3, h: 2 });
    state.buildingWorld.despawn(storehouse);
    state.buildingState.delete(oldId);
    expect(state.buildingTiles).toEqual(freshIndex(state));
    expect(state.buildingTiles.has(5 * state.width + 5)).toBe(false);

    expect(placeOne(ctx, "storehouse", 5, 5)).toBe("ok");
    const rebuilt = findAt(state, 5, 5);
    const newId = rebuilt.id!;
    expect(newId).not.toBe(oldId);

    expect(state.buildingTiles).toEqual(freshIndex(state));
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        expect(state.buildingTiles.get((5 + dy) * state.width + (5 + dx))).toBe(newId);
      }
    }
  });

  it("a raw per-tile .delete() destroy (the army/fire/siege shape) keeps the index exact without going through removeBuildingTiles", () => {
    const state = makeState();
    const terrain = makeTerrain();
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    expect(placeOne(ctx, "farm", 20, 20)).toBe("ok");
    const farm = findAt(state, 20, 20);
    expect(state.buildingTiles.size).toBe(9);

    for (let dy = 0; dy < 3; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        state.buildingTiles.delete((20 + dy) * state.width + (20 + dx));
      }
    }
    state.buildingWorld.despawn(farm);

    expect(state.buildingTiles.size).toBe(0);
    expect(state.buildingTiles).toEqual(freshIndex(state));
  });

  it("getBuildings/getVillagers read the re-placed building's NEW id, not a stale one", () => {
    const state = makeState();
    const terrain = makeTerrain();
    const ctx = createPlacementContext({
      state,
      terrain,
      chargeBuildCost: false,
      enforceTerritory: false,
      multiplayer: false,
    });

    expect(placeOne(ctx, "house", 8, 8)).toBe("ok");
    const oldHouse = findAt(state, 8, 8);
    const oldId = oldHouse.id!;
    state.buildingState.set(oldId, { ...state.buildingState.get(oldId)!, mood: 77 });

    removeBuildingTiles(state, 8, 8, 2, 2);
    state.occupancy.remove({ x: 8, y: 8, w: 2, h: 2 });
    state.buildingWorld.despawn(oldHouse);
    state.buildingState.delete(oldId);
    expect(placeOne(ctx, "house", 8, 8)).toBe("ok");
    const newId = findAt(state, 8, 8).id!;
    expect(newId).not.toBe(oldId);

    state.villagerWorld.spawn({
      villager: {
        id: 1,
        ownerId: 0,
        homeX: 8,
        homeY: 8,
        workX: 8,
        workY: 8,
        storeX: 8,
        storeY: 8,
        fsm: "idle",
        pathX: [],
        pathY: [],
        pathStep: 0,
        carryGood: null,
        carryAmount: 0,
        ticksAtWork: 0,
      },
    });

    const villagers = getVillagers(state);
    expect(villagers).toHaveLength(1);
    expect(villagers[0]!.mood).toBe(40);

    const buildings = getBuildings(state);
    expect(buildings).toHaveLength(1);
    expect(buildings[0]!.occupancy).toBe(1);
  });
});
