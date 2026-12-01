import { describe, it, expect } from "vitest";
import { MESH_OVERRIDES } from "./mesh";
import type { RasterizedRecipe } from "./rasterize";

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

describe("art-04 silhouette identity", () => {
  it("no two building types share a silhouette (pairwise mask distance)", () => {
    const frames = [...dayFrames().entries()];
    const grids = frames.map(([type, r]) => ({ type, grid: silhouetteGrid(r) }));
    const MIN_DIST = 6;
    const tooClose: string[] = [];
    for (let i = 0; i < grids.length; i++) {
      for (let j = i + 1; j < grids.length; j++) {
        const d = maskDistance(grids[i]!.grid, grids[j]!.grid);
        if (d < MIN_DIST) tooClose.push(`${grids[i]!.type} ~ ${grids[j]!.type} (dist ${d})`);
      }
    }
    expect(tooClose, tooClose.length ? `Silhouettes too similar:\n  ${tooClose.join("\n  ")}` : "").toEqual([]);
  });
});

describe("art-04 depth (not flat)", () => {
  it("every building shows >=3 distinct EDG values in a central vertical scan", () => {
    const thin: string[] = [];
    for (const [type, raster] of dayFrames()) {
      const cx = Math.floor(raster.width / 2);
      const seen = new Set<string>();
      for (let y = 0; y < raster.height; y++) {
        const i = (y * raster.width + cx) * 4;
        if (raster.rgba[i + 3]! === 0) continue;
        seen.add(`${raster.rgba[i]},${raster.rgba[i + 1]},${raster.rgba[i + 2]}`);
      }
      if (seen.size < 3) thin.push(`${type} (${seen.size} values)`);
    }
    expect(thin, thin.length ? `Too-flat central scan:\n  ${thin.join("\n  ")}` : "").toEqual([]);
  });
});

describe("art-04 isometry (base-square, narrowing upward)", () => {
  const OPEN_FORMS = new Set(["farm", "market", "public-square", "well", "quarry"]);

  it("max opaque width in the bottom half >= max width in the top quarter (solid forms)", () => {
    const maxWidthInBand = (r: RasterizedRecipe, y0: number, y1: number): number => {
      let best = 0;
      for (let y = y0; y < y1; y++) {
        let min = -1,
          max = -1;
        for (let x = 0; x < r.width; x++) {
          if (r.rgba[(y * r.width + x) * 4 + 3]! === 0) continue;
          if (min < 0) min = x;
          max = x;
        }
        if (max >= 0) best = Math.max(best, max - min + 1);
      }
      return best;
    };
    const violations: string[] = [];
    for (const [type, r] of dayFrames()) {
      if (OPEN_FORMS.has(type)) continue;
      const topQuarter = maxWidthInBand(r, 0, Math.floor(r.height / 4));
      const bottomHalf = maxWidthInBand(r, Math.floor(r.height / 2), r.height);
      if (bottomHalf < topQuarter) violations.push(`${type}: base ${bottomHalf}px < apex-band ${topQuarter}px`);
    }
    expect(violations, violations.length ? `Not base-heavy:\n  ${violations.join("\n  ")}` : "").toEqual([]);
  });
});
