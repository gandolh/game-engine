import { describe, it, expect } from "vitest";
import { CITADEL_PAL as EDG } from "./citadel-palette";
import { TerrainType } from "@citadel/sim-core";
import type { TerrainGrid } from "@citadel/sim-core";
import {
  TERRAIN_RELIEF,
  terrainRelief,
  landformHeight,
  hillshade,
  shadeBand,
  SHADE_BAND_THRESHOLD,
  type HeightSampler,
} from "./hillshade";
import { makeHeightSampler, landformFill, ditherClusters, DITHER_ACCENTS } from "./terrain-dither";

const EDG_HEXES = new Set(Object.values(EDG).map((h) => String(h).toLowerCase()));

const ALL_TYPES: TerrainType[] = [
  TerrainType.Grass,
  TerrainType.Water,
  TerrainType.Forest,
  TerrainType.Stone,
  TerrainType.Rough,
];

function makeGrid(width: number, height: number, kind: (tx: number, ty: number) => TerrainType): TerrainGrid {
  const cells = new Uint8Array(width * height);
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) cells[ty * width + tx] = kind(tx, ty);
  }
  return { cells, width, height };
}

describe("terrainRelief (terrain kind → pseudo-elevation)", () => {
  it("orders the kinds water < rough < grass < forest < stone", () => {
    expect(terrainRelief(TerrainType.Water)).toBeLessThan(terrainRelief(TerrainType.Rough));
    expect(terrainRelief(TerrainType.Rough)).toBeLessThan(terrainRelief(TerrainType.Grass));
    expect(terrainRelief(TerrainType.Grass)).toBeLessThan(terrainRelief(TerrainType.Forest));
    expect(terrainRelief(TerrainType.Forest)).toBeLessThan(terrainRelief(TerrainType.Stone));
  });

  it("covers every terrain type with a value in [0,1]", () => {
    for (const t of ALL_TYPES) {
      const v = TERRAIN_RELIEF[t];
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe("landformHeight (fBm rolling blended with terrain kind)", () => {
  it("stays within [0,1] across the full input range", () => {
    for (const t of ALL_TYPES) {
      for (const n of [0, 0.25, 0.5, 0.75, 1]) {
        const h = landformHeight(n, t);
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThanOrEqual(1);
      }
    }
  });

  it("rises monotonically with the noise term (same kind)", () => {
    expect(landformHeight(0.2, TerrainType.Grass)).toBeLessThan(landformHeight(0.8, TerrainType.Grass));
  });

  it("keeps stone above water even when noise fights the kind", () => {
    expect(landformHeight(0, TerrainType.Stone)).toBeGreaterThan(landformHeight(1, TerrainType.Water));
  });
});

describe("hillshade (NW-lit slope shading)", () => {
  const flat =
    (h: number): HeightSampler =>
    () =>
      h;
  const risesWest: HeightSampler = (tx) => 0.5 - tx * 0.05;
  const risesEast: HeightSampler = (tx) => 0.5 + tx * 0.05;

  it("is positive (lit) for a slope facing the NW light", () => {
    expect(hillshade(risesWest, 3, 3)).toBeGreaterThan(0);
  });

  it("is negative (shadowed) for a slope facing away from the light", () => {
    expect(hillshade(risesEast, 3, 3)).toBeLessThan(0);
  });

  it("is ~zero on locally-flat mid-height ground", () => {
    expect(Math.abs(hillshade(flat(0.5), 3, 3))).toBeLessThan(1e-9);
  });

  it("applies a gentle hypsometric bias: high flat ground lighter than low", () => {
    expect(hillshade(flat(0.9), 3, 3)).toBeGreaterThan(0);
    expect(hillshade(flat(0.1), 3, 3)).toBeLessThan(0);
  });
});

describe("shadeBand (quantize hillshade into dark / base / light)", () => {
  it("maps sign past the threshold to ±1 and the neutral zone to 0", () => {
    expect(shadeBand(SHADE_BAND_THRESHOLD + 0.1)).toBe(1);
    expect(shadeBand(-(SHADE_BAND_THRESHOLD + 0.1))).toBe(-1);
    expect(shadeBand(0)).toBe(0);
    expect(shadeBand(SHADE_BAND_THRESHOLD - 0.01)).toBe(0);
  });
});

describe("makeHeightSampler (grid-aware heightfield)", () => {
  it("is deterministic and edge-clamps out-of-bounds probes", () => {
    const grid = makeGrid(8, 8, () => TerrainType.Grass);
    const sample = makeHeightSampler(grid);
    expect(sample(3, 3)).toBe(sample(3, 3));
    expect(sample(-5, 3)).toBe(sample(0, 3));
    expect(sample(99, 3)).toBe(sample(7, 3));
  });

  it("samples water lower than stone at the same coordinate", () => {
    const waterGrid = makeGrid(4, 4, () => TerrainType.Water);
    const stoneGrid = makeGrid(4, 4, () => TerrainType.Stone);
    expect(makeHeightSampler(waterGrid)(2, 2)).toBeLessThan(makeHeightSampler(stoneGrid)(2, 2));
  });
});

describe("landformFill (hillshaded base diamond fill)", () => {
  it("is deterministic and always an EDG swatch", () => {
    const grid = makeGrid(16, 16, (tx) => (tx < 8 ? TerrainType.Water : TerrainType.Stone));
    const sample = makeHeightSampler(grid);
    for (let ty = 0; ty < 16; ty++) {
      for (let tx = 0; tx < 16; tx++) {
        const t = grid.cells[ty * 16 + tx] as TerrainType;
        const a = landformFill(sample, t, tx, ty);
        expect(landformFill(sample, t, tx, ty)).toBe(a);
        expect(EDG_HEXES.has(a.toLowerCase())).toBe(true);
      }
    }
  });

  it("leaves water unbanded (its own shimmer handles it)", () => {
    const grid = makeGrid(8, 8, () => TerrainType.Water);
    const sample = makeHeightSampler(grid);
    for (let i = 0; i < 8; i++) {
      expect(landformFill(sample, TerrainType.Water, i, i)).toBe(EDG.skyBlue);
    }
  });

  it("shades a stone ridge flanked by water into both lit and shadowed faces", () => {
    const kind = (tx: number): TerrainType => (tx < 5 || tx >= 11 ? TerrainType.Water : TerrainType.Stone);
    const grid = makeGrid(16, 16, kind);
    const sample = makeHeightSampler(grid);
    const seen = new Set<string>();
    for (let ty = 2; ty < 14; ty++) {
      for (let tx = 5; tx < 11; tx++) seen.add(landformFill(sample, TerrainType.Stone, tx, ty));
    }
    expect(seen.has(DITHER_ACCENTS[TerrainType.Stone].dark)).toBe(true);
    expect(seen.has(DITHER_ACCENTS[TerrainType.Stone].light)).toBe(true);
  });
});

describe("ditherClusters speck bias (unified with hillshade, brief 2026-07-16)", () => {
  const kind = (tx: number): TerrainType => (tx < 5 || tx >= 11 ? TerrainType.Water : TerrainType.Stone);
  const grid = makeGrid(16, 16, kind);
  const sample = makeHeightSampler(grid);
  const accents = DITHER_ACCENTS[TerrainType.Stone];

  it("skews specks light on the lit flank and dark on the shadowed flank", () => {
    let litShare = 0,
      litN = 0;
    let shadowShare = 0,
      shadowN = 0;
    for (let ty = 2; ty < 14; ty++) {
      for (let tx = 5; tx < 11; tx++) {
        const band = shadeBand(hillshade(sample, tx, ty));
        if (band === 0) continue;
        const cs = ditherClusters(sample, tx, ty, TerrainType.Stone);
        const share = cs.filter((c) => c.hex === accents.light).length / cs.length;
        if (band > 0) {
          litShare += share;
          litN++;
        } else {
          shadowShare += share;
          shadowN++;
        }
      }
    }
    expect(litN).toBeGreaterThan(0);
    expect(shadowN).toBeGreaterThan(0);
    expect(litShare / litN).toBeGreaterThan(shadowShare / shadowN);
  });

  it("agrees with landformFill's dark/light choice cell-by-cell most of the time", () => {
    let agree = 0,
      total = 0;
    for (let ty = 2; ty < 14; ty++) {
      for (let tx = 5; tx < 11; tx++) {
        const fill = landformFill(sample, TerrainType.Stone, tx, ty);
        if (fill !== accents.dark && fill !== accents.light) continue;
        const cs = ditherClusters(sample, tx, ty, TerrainType.Stone);
        const lightCount = cs.filter((c) => c.hex === accents.light).length;
        const speckLeansLight = lightCount * 2 >= cs.length;
        if (speckLeansLight === (fill === accents.light)) agree++;
        total++;
      }
    }
    expect(total).toBeGreaterThan(0);
    expect(agree / total).toBeGreaterThan(0.5);
  });
});
