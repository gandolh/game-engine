import { describe, it, expect } from "vitest";
import {
  generateTerrain,
  isWalkable,
  riverColAtRow,
  edgeWaterColumns,
  findCoreBox,
  coreBoxCenter,
  CORE_BOX_W,
  CORE_BOX_H,
  TerrainType,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  RESOURCE_MAX_DISTANCE,
  RESOURCE_DENSITY_REFERENCE_AREA,
} from "./terrain";

function floodFillWalkable(cells: Uint8Array, width: number, height: number, startIdx: number): Uint8Array {
  const reachable = new Uint8Array(width * height);
  const stack: number[] = [startIdx];
  reachable[startIdx] = 1;
  while (stack.length > 0) {
    const idx = stack.pop()!;
    const x = idx % width;
    const y = (idx - x) / width;
    const neighbors: Array<[number, number]> = [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (reachable[nIdx]) continue;
      const t = cells[nIdx]!;
      if (t === TerrainType.Water || t === TerrainType.Rough) continue;
      reachable[nIdx] = 1;
      stack.push(nIdx);
    }
  }
  return reachable;
}

describe("generateTerrain", () => {
  it("produces a grid of the correct dimensions", () => {
    const grid = generateTerrain(42);
    expect(grid.width).toBe(WORLD_WIDTH);
    expect(grid.height).toBe(WORLD_HEIGHT);
    expect(grid.cells.length).toBe(WORLD_WIDTH * WORLD_HEIGHT);
  });

  it("same seed → identical terrain grid", () => {
    const a = generateTerrain(0xdeadbeef);
    const b = generateTerrain(0xdeadbeef);
    expect(a.cells).toEqual(b.cells);
  });

  it("different seeds → different grids", () => {
    const a = generateTerrain(1);
    const b = generateTerrain(2);
    let differs = false;
    for (let i = 0; i < a.cells.length; i++) {
      if (a.cells[i] !== b.cells[i]) {
        differs = true;
        break;
      }
    }
    expect(differs).toBe(true);
  });

  it("all terrain type values are valid TerrainType values", () => {
    const grid = generateTerrain(7);
    const validValues = new Set<number>([
      TerrainType.Grass,
      TerrainType.Water,
      TerrainType.Forest,
      TerrainType.Stone,
      TerrainType.Rough,
    ]);
    for (let i = 0; i < grid.cells.length; i++) {
      expect(validValues.has(grid.cells[i]!)).toBe(true);
    }
  });

  it("contains all terrain types (varied terrain)", () => {
    const grid = generateTerrain(12345);
    const seen = new Set<number>();
    for (const v of grid.cells) seen.add(v);
    expect(seen.has(TerrainType.Grass)).toBe(true);
    expect(seen.has(TerrainType.Water)).toBe(true);
    expect(seen.has(TerrainType.Forest)).toBe(true);
  });
});

describe("edge-coherent river", () => {
  const seeds = [0, 1, 42, 999, 0xdeadbeef, 0xffffffff];

  it("riverColAtRow is a pure function of (seed, ty)", () => {
    for (const seed of seeds) {
      for (const ty of [0, 7, 48, WORLD_HEIGHT - 1]) {
        expect(riverColAtRow(seed, ty)).toBe(riverColAtRow(seed, ty));
      }
    }
  });

  it("the river mouth column at top/bottom edges equals edgeWaterColumns(seed)", () => {
    for (const seed of seeds) {
      const [top, bottom] = edgeWaterColumns(seed);
      expect(riverColAtRow(seed, 0)).toBeCloseTo(top, 6);
      expect(riverColAtRow(seed, WORLD_HEIGHT - 1)).toBeCloseTo(bottom, 6);
    }
  });

  it("water touches both the top and bottom edges (river enters/exits the map)", () => {
    for (const seed of seeds) {
      const grid = generateTerrain(seed);
      let topWater = false;
      let bottomWater = false;
      for (let tx = 0; tx < WORLD_WIDTH; tx++) {
        if (grid.cells[0 * WORLD_WIDTH + tx] === TerrainType.Water) topWater = true;
        if (grid.cells[(WORLD_HEIGHT - 1) * WORLD_WIDTH + tx] === TerrainType.Water) {
          bottomWater = true;
        }
      }
      expect(topWater).toBe(true);
      expect(bottomWater).toBe(true);
    }
  });

  it("the carved top/bottom mouth columns are water", () => {
    for (const seed of seeds) {
      const grid = generateTerrain(seed);
      const [top, bottom] = edgeWaterColumns(seed);
      expect(grid.cells[0 * WORLD_WIDTH + top]).toBe(TerrainType.Water);
      expect(grid.cells[(WORLD_HEIGHT - 1) * WORLD_WIDTH + bottom]).toBe(TerrainType.Water);
    }
  });
});

describe("isWalkable", () => {
  it("returns false for out-of-bounds tiles", () => {
    const grid = generateTerrain(1);
    expect(isWalkable(grid, -1, 0)).toBe(false);
    expect(isWalkable(grid, 0, -1)).toBe(false);
    expect(isWalkable(grid, WORLD_WIDTH, 0)).toBe(false);
    expect(isWalkable(grid, 0, WORLD_HEIGHT)).toBe(false);
  });

  it("water tiles are not walkable", () => {
    const grid = generateTerrain(42);
    let found = false;
    for (let ty = 0; ty < WORLD_HEIGHT; ty++) {
      for (let tx = 0; tx < WORLD_WIDTH; tx++) {
        if (grid.cells[ty * WORLD_WIDTH + tx] === TerrainType.Water) {
          expect(isWalkable(grid, tx, ty)).toBe(false);
          found = true;
          break;
        }
      }
      if (found) break;
    }
    expect(found).toBe(true);
  });

  it("grass tiles are walkable", () => {
    const grid = generateTerrain(42);
    let found = false;
    for (let ty = 0; ty < WORLD_HEIGHT; ty++) {
      for (let tx = 0; tx < WORLD_WIDTH; tx++) {
        if (grid.cells[ty * WORLD_WIDTH + tx] === TerrainType.Grass) {
          expect(isWalkable(grid, tx, ty)).toBe(true);
          found = true;
          break;
        }
      }
      if (found) break;
    }
    expect(found).toBe(true);
  });
});

describe("bootstrapSim determinism", () => {
  it("same seed produces identical grids across multiple generateTerrain calls", () => {
    const seeds = [0, 1, 999, 0xffffffff];
    for (const seed of seeds) {
      const a = generateTerrain(seed);
      const b = generateTerrain(seed);
      expect(a.cells).toEqual(b.cells);
    }
  });
});

describe("resource clustering (Phase I)", () => {
  function hasSameTypeNeighbour(cells: Uint8Array, width: number, height: number, tx: number, ty: number): boolean {
    const t = cells[ty * width + tx]!;
    const neighbors: Array<[number, number]> = [
      [tx - 1, ty],
      [tx + 1, ty],
      [tx, ty - 1],
      [tx, ty + 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (cells[ny * width + nx] === t) return true;
    }
    return false;
  }

  it("forest tiles overwhelmingly form connected patches, not singleton sprinkles", () => {
    const seeds = [0, 1, 7, 42, 999, 12345, 0xdeadbeef];
    for (const seed of seeds) {
      const grid = generateTerrain(seed);
      let total = 0;
      let withNeighbour = 0;
      for (let ty = 0; ty < grid.height; ty++) {
        for (let tx = 0; tx < grid.width; tx++) {
          if (grid.cells[ty * grid.width + tx] !== TerrainType.Forest) continue;
          total++;
          if (hasSameTypeNeighbour(grid.cells, grid.width, grid.height, tx, ty)) withNeighbour++;
        }
      }
      expect(total).toBeGreaterThan(0);
      const ratio = withNeighbour / total;
      expect(ratio).toBeGreaterThan(0.9);
    }
  });

  it("stone tiles overwhelmingly form connected patches, not singleton sprinkles", () => {
    const seeds = [0, 1, 7, 42, 999, 12345, 0xdeadbeef];
    for (const seed of seeds) {
      const grid = generateTerrain(seed);
      let total = 0;
      let withNeighbour = 0;
      for (let ty = 0; ty < grid.height; ty++) {
        for (let tx = 0; tx < grid.width; tx++) {
          if (grid.cells[ty * grid.width + tx] !== TerrainType.Stone) continue;
          total++;
          if (hasSameTypeNeighbour(grid.cells, grid.width, grid.height, tx, ty)) withNeighbour++;
        }
      }
      expect(total).toBeGreaterThan(0);
      const ratio = withNeighbour / total;
      expect(ratio).toBeGreaterThan(0.9);
    }
  });
});

describe("solvability guarantee (Phase I)", () => {
  const seeds = [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
    31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49,
  ];

  it("every generated map has a buildable core box (via the shared findCoreBox), reachable from it", () => {
    for (const seed of seeds) {
      const grid = generateTerrain(seed);
      const anchor = findCoreBox(grid.cells, grid.width, grid.height);
      expect(anchor, `seed ${seed}: no buildable ${CORE_BOX_W}x${CORE_BOX_H} core box found`).not.toBeNull();
    }
  });

  it("every generated map has at least one reachable Forest and one reachable Stone tile from the core", () => {
    for (const seed of seeds) {
      const grid = generateTerrain(seed);
      const anchor = findCoreBox(grid.cells, grid.width, grid.height);
      expect(anchor).not.toBeNull();
      const coreX = anchor!.x + Math.floor(CORE_BOX_W / 2);
      const coreY = anchor!.y + Math.floor(CORE_BOX_H / 2);
      const coreIdx = coreY * grid.width + coreX;

      const reachable = floodFillWalkable(grid.cells, grid.width, grid.height, coreIdx);

      let forestReachable = false;
      let stoneReachable = false;
      for (let i = 0; i < grid.cells.length; i++) {
        if (!reachable[i]) continue;
        if (grid.cells[i] === TerrainType.Forest) forestReachable = true;
        if (grid.cells[i] === TerrainType.Stone) stoneReachable = true;
      }
      expect(forestReachable, `seed ${seed}: no reachable Forest tile from core center`).toBe(true);
      expect(stoneReachable, `seed ${seed}: no reachable Stone tile from core center`).toBe(true);
    }
  });

  it("the guarantee and the cold open agree: findCoreBox returns an all-buildable box, and calling it twice is stable", () => {
    for (const seed of seeds) {
      const grid = generateTerrain(seed);
      const a = findCoreBox(grid.cells, grid.width, grid.height);
      const b = findCoreBox(grid.cells, grid.width, grid.height);
      expect(a, `seed ${seed}: findCoreBox returned null on a repaired grid`).not.toBeNull();
      expect(a).toEqual(b);
      for (let dy = 0; dy < CORE_BOX_H; dy++) {
        for (let dx = 0; dx < CORE_BOX_W; dx++) {
          const t = grid.cells[(a!.y + dy) * grid.width + (a!.x + dx)]!;
          expect(
            t === TerrainType.Water || t === TerrainType.Rough,
            `seed ${seed}: box tile (${a!.x + dx},${a!.y + dy}) not buildable`,
          ).toBe(false);
        }
      }
    }
  });

  it("coreBoxCenter yields a fully in-bounds anchor for the default world", () => {
    const { cx, cy } = coreBoxCenter(WORLD_WIDTH, WORLD_HEIGHT);
    expect(cx).toBeGreaterThanOrEqual(0);
    expect(cy).toBeGreaterThanOrEqual(0);
    expect(cx + CORE_BOX_W).toBeLessThanOrEqual(WORLD_WIDTH);
    expect(cy + CORE_BOX_H).toBeLessThanOrEqual(WORLD_HEIGHT);
  });
});

describe("solvability repair determinism", () => {
  it("same seed → byte-identical cells across repeated generateTerrain calls, for seeds known to trigger repair", () => {
    const SEEDS = 50;

    for (let seed = 0; seed < SEEDS; seed++) {
      const a = generateTerrain(seed);
      const b = generateTerrain(seed);
      expect(a.cells).toEqual(b.cells);
    }
  }, 60000);

  it("different seeds among the repair-prone range still diverge", () => {
    const a = generateTerrain(13);
    const b = generateTerrain(14);
    let differs = false;
    for (let i = 0; i < a.cells.length; i++) {
      if (a.cells[i] !== b.cells[i]) {
        differs = true;
        break;
      }
    }
    expect(differs).toBe(true);
  });
});

function nearestResourceDistance(cells: Uint8Array, width: number, height: number, type: TerrainType): number {
  const anchor = findCoreBox(cells, width, height);
  if (anchor === null) return -1;
  const start = (anchor.y + Math.floor(CORE_BOX_H / 2)) * width + (anchor.x + Math.floor(CORE_BOX_W / 2));
  const dist = new Int32Array(width * height).fill(-1);
  dist[start] = 0;
  let frontier: number[] = [start];
  while (frontier.length > 0) {
    const next: number[] = [];
    for (const idx of frontier) {
      if (cells[idx] === type) return dist[idx]!;
      const x = idx % width;
      const y = (idx - x) / width;
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const n = ny * width + nx;
        if (dist[n]! >= 0) continue;
        const t = cells[n]!;
        if (t === TerrainType.Water || t === TerrainType.Rough) continue;
        dist[n] = dist[idx]! + 1;
        next.push(n);
      }
    }
    frontier = next;
  }
  return -1;
}

describe("resource density is anchored to a fixed reference area (#22)", () => {
  it("the reference area is 96×96, not the current default world", () => {
    expect(RESOURCE_DENSITY_REFERENCE_AREA).toBe(96 * 96);
    expect(WORLD_WIDTH * WORLD_HEIGHT).not.toBe(RESOURCE_DENSITY_REFERENCE_AREA);
  });

  it("a 4× larger world has ~4× the resource tiles (density held, not count)", () => {
    const count = (cells: Uint8Array, t: TerrainType): number => {
      let n = 0;
      for (let i = 0; i < cells.length; i++) if (cells[i] === t) n++;
      return n;
    };
    const small = generateTerrain(7, 96, 96);
    const big = generateTerrain(7, 192, 192);
    const smallForest = count(small.cells, TerrainType.Forest);
    const bigForest = count(big.cells, TerrainType.Forest);
    const ratio = bigForest / smallForest;
    expect(ratio).toBeGreaterThan(2.0);
    expect(ratio).toBeLessThan(6.0);
  });
});

describe("repairSolvability guarantees resources are NEAR, not just reachable (#25)", () => {
  it("every seed puts a Forest and a Stone within RESOURCE_MAX_DISTANCE of the core box", () => {
    for (let seed = 0; seed < 25; seed++) {
      const g = generateTerrain(seed, WORLD_WIDTH, WORLD_HEIGHT);
      const f = nearestResourceDistance(g.cells, g.width, g.height, TerrainType.Forest);
      const s = nearestResourceDistance(g.cells, g.width, g.height, TerrainType.Stone);
      expect(f, `seed ${seed} forest`).toBeGreaterThanOrEqual(0);
      expect(s, `seed ${seed} stone`).toBeGreaterThanOrEqual(0);
      expect(f, `seed ${seed} forest distance`).toBeLessThanOrEqual(RESOURCE_MAX_DISTANCE);
      expect(s, `seed ${seed} stone distance`).toBeLessThanOrEqual(RESOURCE_MAX_DISTANCE);
    }
  });

  it("the bound is enforced on a world large enough to violate it naturally", () => {
    const g = generateTerrain(3, 192, 192);
    const s = nearestResourceDistance(g.cells, g.width, g.height, TerrainType.Stone);
    expect(s).toBeLessThanOrEqual(RESOURCE_MAX_DISTANCE);
  });

  it("repair stays a pure function of the grid — same seed, byte-identical cells", () => {
    const a = generateTerrain(11, WORLD_WIDTH, WORLD_HEIGHT);
    const b = generateTerrain(11, WORLD_WIDTH, WORLD_HEIGHT);
    expect(Array.from(a.cells)).toEqual(Array.from(b.cells));
  });
});
