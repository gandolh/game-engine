import { describe, it, expect } from "vitest";
import { MESH_OVERRIDES } from "../mesh";
import type { RasterizedRecipe } from "../rasterize";

function typeOf(name: string): string {
  return name.slice("bld/".length).split("@")[0]!;
}

function dayFrames(): Map<string, RasterizedRecipe> {
  const byType = new Map<string, RasterizedRecipe>();
  for (const [name, raster] of MESH_OVERRIDES) {
    if (!name.startsWith("bld/") || name.includes("@")) continue;
    byType.set(typeOf(name), raster);
  }
  return byType;
}

const GRID = 48;

function silhouetteGrid(r: RasterizedRecipe): Uint8Array {
  const cells = new Uint8Array(GRID * GRID);
  const scale = GRID / Math.max(r.width, r.height);
  const usedW = r.width * scale;
  const offX = Math.floor((GRID - usedW) / 2);
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (r.rgba[(y * r.width + x) * 4 + 3]! === 0) continue;
      const gx = Math.min(GRID - 1, offX + Math.floor(x * scale));
      const gy = Math.min(GRID - 1, Math.floor(y * scale));
      cells[gy * GRID + gx] = 1;
    }
  }
  return cells;
}

function maskDistance(a: Uint8Array, b: Uint8Array): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

const TARGET_TYPES = [
  "house",
  "bakery",
  "woodcutter",
  "market",
  "public-square",
  "watchpost",
  "quarry",
  "smith",
  "sawmill",
] as const;

function targetGrids(): { type: string; grid: Uint8Array }[] {
  const byType = dayFrames();
  return TARGET_TYPES.map((type) => {
    const raster = byType.get(type);
    if (!raster) throw new Error(`missing mesh frame for Wave-5 target type "${type}"`);
    return { type, grid: silhouetteGrid(raster) };
  });
}

describe("wave-5 building silhouette differentiation", () => {
  it("every pair among the 8 reworked types is distinguishable above a floor", () => {
    const FLOOR = 12;
    const grids = targetGrids();
    const tooClose: string[] = [];
    for (let i = 0; i < grids.length; i++) {
      for (let j = i + 1; j < grids.length; j++) {
        const d = maskDistance(grids[i]!.grid, grids[j]!.grid);
        if (d < FLOOR) tooClose.push(`${grids[i]!.type} ~ ${grids[j]!.type} (dist ${d})`);
      }
    }
    expect(tooClose, tooClose.length ? `Silhouettes too similar:\n  ${tooClose.join("\n  ")}` : "").toEqual([]);
  });

  it("each of the 8 differs from the house baseline (does not read as a house)", () => {
    const FLOOR = 12;
    const grids = targetGrids();
    const house = grids.find((g) => g.type === "house")!;
    const offenders: string[] = [];
    for (const g of grids) {
      if (g.type === "house") continue;
      const d = maskDistance(house.grid, g.grid);
      if (d < FLOOR) offenders.push(`${g.type} (dist from house: ${d})`);
    }
    expect(offenders, offenders.length ? `Reads as a house:\n  ${offenders.join("\n  ")}` : "").toEqual([]);
  });
});
