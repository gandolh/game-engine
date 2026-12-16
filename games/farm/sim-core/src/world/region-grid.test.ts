import { afterAll, describe, expect, it } from "vitest";
import { buildRegionGrid, gridCell } from "./region-grid";
import type { RegionDef, RegionId } from "./region-types";
import {
  generateWorld,
  isWalkable,
  regionAt,
  regionMaskAt,
  REGIONS,
  ROADS,
  setActiveWorld,
  WORLD_GEN_SEED,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "./regions";

function scanRegionAt(x: number, y: number): RegionId | null {
  for (const region of REGIONS) {
    if (regionMaskAt(region, x, y)) return region.id;
  }
  return null;
}

function scanIsWalkable(x: number, y: number): boolean {
  if (scanRegionAt(x, y) !== null) return true;
  return ROADS.some((r) => x >= r.minX && x <= r.maxX && y >= r.minY && y <= r.maxY);
}

function differences(): string[] {
  const out: string[] = [];
  for (let y = -2; y < WORLD_HEIGHT + 2; y++) {
    for (let x = -2; x < WORLD_WIDTH + 2; x++) {
      if (regionAt(x, y) !== scanRegionAt(x, y)) out.push(`regionAt(${x},${y})`);
      if (isWalkable(x, y) !== scanIsWalkable(x, y)) out.push(`isWalkable(${x},${y})`);
    }
  }
  for (const [x, y] of [
    [10.5, 20],
    [120, 80.25],
    [Number.NaN, 3],
    [-0, 5],
    [Infinity, 0],
  ] as const) {
    if (regionAt(x, y) !== scanRegionAt(x, y)) out.push(`regionAt(${x},${y})`);
    if (isWalkable(x, y) !== scanIsWalkable(x, y)) out.push(`isWalkable(${x},${y})`);
  }
  return out;
}

describe("the region grid answers as the scan did", () => {
  afterAll(() => setActiveWorld(generateWorld(WORLD_GEN_SEED)));

  for (const [label, seed] of [
    ["the default world", WORLD_GEN_SEED],
    ["world seed 1", 1],
    ["world seed 2", 2],
  ] as const) {
    it(`gives regionAt and isWalkable the scan's answer on every tile of ${label} and a ring outside it`, () => {
      setActiveWorld(generateWorld(seed));
      expect(REGIONS.length).toBeGreaterThan(60);
      expect(differences()).toEqual([]);
    });
  }
});

describe("buildRegionGrid", () => {
  const region = (id: string, minX: number, minY: number, maxX: number, maxY: number, mask?: number[]): RegionDef => ({
    id: id as RegionId,
    kind: "farm",
    bounds: { minX, minY, maxX, maxY },
    center: { x: minX, y: minY },
    ...(mask === undefined ? {} : { mask: Uint8Array.from(mask) }),
  });

  it("keeps the first region in order on a tile two regions share, and lets a masked-out tile fall to the next", () => {
    const first = region("a", 0, 0, 1, 0, [1, 0]);
    const second = region("b", 0, 0, 2, 0);
    const grid = buildRegionGrid([first, second], []);
    expect([0, 1, 2, 3].map((x) => grid.regionIndexPlusOne[x])).toEqual([1, 2, 2, 0]);
    expect([0, 1, 2, 3].map((x) => grid.walkable[x])).toEqual([1, 1, 1, 0]);
  });

  it("marks road tiles walkable without a region, clipped to the world", () => {
    const grid = buildRegionGrid([], [{ minX: -3, minY: WORLD_HEIGHT - 1, maxX: 1, maxY: WORLD_HEIGHT + 4 }]);
    const row = (WORLD_HEIGHT - 1) * WORLD_WIDTH;
    expect([grid.walkable[row], grid.walkable[row + 1], grid.walkable[row + 2]]).toEqual([1, 1, 0]);
    expect(grid.regionIndexPlusOne.every((v) => v === 0)).toBe(true);
    expect(grid.walkable.reduce((n, v) => n + v, 0)).toBe(2);
  });

  it("has a cell only for a whole-number tile inside the world", () => {
    expect(gridCell(0, 0)).toBe(0);
    expect(gridCell(WORLD_WIDTH - 1, WORLD_HEIGHT - 1)).toBe(WORLD_WIDTH * WORLD_HEIGHT - 1);
    for (const [x, y] of [
      [-1, 0],
      [WORLD_WIDTH, 0],
      [0, WORLD_HEIGHT],
      [1.5, 1],
      [Number.NaN, 1],
    ] as const) {
      expect(gridCell(x, y)).toBe(-1);
    }
  });
});
