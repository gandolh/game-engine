import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "@citadel/sim-core";
import { APOLLO_SET } from "../citadel-palette";
import { SWATCH, colorOf } from "./palette";
import { rasterizeRecipe, type RasterizedRecipe } from "./rasterize";
import { MESH_OVERRIDES } from "./mesh";
import {
  ALL_RECIPES,
  UNIT_RECIPES,
  BUILDING_SPRITE_TYPES,
  buildingFrameName,
  buildingLitFrameName,
  LIT_BUILDING_TYPES,
  millFrameAt,
  MILL_FRAME_COUNT,
  VILLAGER_FRAME,
  RAIDER_FRAME,
  FRAME_PEDESTRIAN,
} from "./recipes";

const BUILDING_FRAMES: readonly RasterizedRecipe[] = [...MESH_OVERRIDES.values()];

const toHex = (r: number, g: number, b: number): string =>
  "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");

describe("sprite palette (Apollo guard)", () => {
  it("every opaque swatch is an Apollo color", () => {
    const bad: string[] = [];
    for (const [ch, [r, g, b, a]] of Object.entries(SWATCH)) {
      if (a === 0) continue;
      const hex = toHex(r, g, b);
      if (!APOLLO_SET.has(hex)) bad.push(`${ch} → ${hex}`);
    }
    expect(bad, bad.length ? `Off-palette swatches:\n  ${bad.join("\n  ")}` : "").toEqual([]);
  });

  it("colorOf throws on an unknown char", () => {
    expect(() => colorOf("?")).toThrow();
  });
});

describe("recipes integrity", () => {
  it("every recipe rasterizes (rectangular rows + valid chars)", () => {
    for (const r of ALL_RECIPES) {
      expect(() => rasterizeRecipe(r), `recipe ${r.name}`).not.toThrow();
    }
  });

  it("iso building frames have diamond-aligned width and positive height; villager/raider are 32×32, pedestrian is 16×16", () => {
    for (const r of BUILDING_FRAMES) {
      expect(r.width % TILE_SIZE, `${r.name} width`).toBe(0);
      expect(r.height, `${r.name} height`).toBeGreaterThan(0);
    }
    for (const r of UNIT_RECIPES) {
      const expected = r.name === FRAME_PEDESTRIAN ? [16, 16] : [32, 32];
      expect([r.width, r.height], r.name).toEqual(expected);
    }
  });

  it("frame names are unique across the whole baked atlas (mesh buildings + char recipes)", () => {
    const names = [...BUILDING_FRAMES, ...ALL_RECIPES].map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("every iso building sprite is a non-degenerate volume (transparent corners + a filled body)", () => {
    const LOW_FLOOR = new Set(["farm", "market", "mill", "public-square", "quarry", "well"]);
    const floorFor = (name: string): number => {
      const type = name.slice("bld/".length).split("@")[0]!;
      return LOW_FLOOR.has(type) ? 0.06 : 0.2;
    };
    for (const raster of BUILDING_FRAMES) {
      expect(raster.rgba[3], `${raster.name} top-left corner should be transparent`).toBe(0);
      let opaque = 0;
      for (let i = 3; i < raster.rgba.length; i += 4) if (raster.rgba[i]! > 0) opaque++;
      const frac = opaque / (raster.width * raster.height);
      expect(frac, `${raster.name} opaque fraction`).toBeGreaterThan(floorFor(raster.name));
      expect(frac, `${raster.name} opaque fraction`).toBeLessThan(0.9);
    }
  });

  it("the well's opaque silhouette is centred over its 1×1 footprint (art-09 anchoring)", () => {
    const raster = MESH_OVERRIDES.get("bld/well");
    expect(raster, "bld/well mesh frame exists").toBeTruthy();
    if (!raster) return;
    let sumX = 0,
      opaque = 0;
    for (let y = 0; y < raster.height; y++) {
      for (let x = 0; x < raster.width; x++) {
        if (raster.rgba[(y * raster.width + x) * 4 + 3]! === 0) continue;
        sumX += x;
        opaque++;
      }
    }
    const centroidX = sumX / opaque;
    expect(
      Math.abs(centroidX - raster.width / 2),
      `well centroid-x ${centroidX} vs centre ${raster.width / 2}`,
    ).toBeLessThanOrEqual(2);
  });

  it("the mill has a base frame + rotated-sail animation frames, all mesh-rendered", () => {
    const millFrames = BUILDING_FRAMES.filter((r) => r.name === "bld/mill" || r.name.startsWith("bld/mill@"));
    expect(millFrames.length, "mill frame count").toBe(MILL_FRAME_COUNT);
    expect(
      millFrames.some((r) => r.name === "bld/mill"),
      "base bld/mill exists",
    ).toBe(true);
    const seen = new Set<string>();
    for (let t = 0; t < 4000; t += 100) seen.add(millFrameAt(t));
    expect(seen.has("bld/mill"), "cycles through base frame").toBe(true);
    for (const f of seen)
      expect(
        millFrames.some((r) => r.name === f),
        `${f} is a real frame`,
      ).toBe(true);
  });
});

describe("building-type → frame mapping", () => {
  const EXPECTED = [
    "house",
    "farm",
    "mill",
    "bakery",
    "woodcutter",
    "storehouse",
    "chapel",
    "market",
    "watchpost",
    "tradingpost",
    "public-square",
    "quarry",
    "sawmill",
    "smith",
    "mine",
    "tower",
    "garrison",
    "keep",
    "town-hall",
    "well",
    "healer",
  ].sort();

  it("covers exactly the wave-1 building set", () => {
    expect([...BUILDING_SPRITE_TYPES].sort()).toEqual(EXPECTED);
  });

  it("each building type maps to a mesh-rendered `bld/<type>` frame", () => {
    for (const type of BUILDING_SPRITE_TYPES) {
      expect(MESH_OVERRIDES.has(buildingFrameName(type)), `${type} has a mesh frame`).toBe(true);
    }
  });

  it("every dusk-lit type has a MESH `@lit` frame (no char-recipe fallback at night)", () => {
    for (const type of LIT_BUILDING_TYPES) {
      expect(MESH_OVERRIDES.has(buildingLitFrameName(type)), `${type}@lit is mesh-rendered`).toBe(true);
    }
  });

  it("the unit frames exist in the recipe set", () => {
    const names = new Set(ALL_RECIPES.map((r) => r.name));
    expect(names.has(VILLAGER_FRAME)).toBe(true);
    expect(names.has(RAIDER_FRAME)).toBe(true);
    expect(names.has(FRAME_PEDESTRIAN)).toBe(true);
  });
});
