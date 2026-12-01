import { describe, it, expect } from "vitest";
import type { TerrainGrid } from "@citadel/sim-core";
import { generateTerrain, WORLD_WIDTH, WORLD_HEIGHT } from "@citadel/sim-core";
import { makeIso } from "../render/iso";
import type { UISurface } from "@engine/ui/render";
import { CitadelMinimap, MINIMAP_FACE, type MinimapFrame } from "./minimap";

const WORLD = 40;
const proj = makeIso(WORLD, WORLD);

function fakeTerrain(width = WORLD, height = WORLD): TerrainGrid {
  return { cells: new Uint8Array(width * height), width, height };
}

const FIT_SCALE = MINIMAP_FACE / Math.max(proj.worldPxW, proj.worldPxH);
const FIT_OFF_X = (MINIMAP_FACE - proj.worldPxW * FIT_SCALE) / 2;
const FIT_OFF_Y = (MINIMAP_FACE - proj.worldPxH * FIT_SCALE) / 2;
function isoToFace(isoX: number, isoY: number): { fx: number; fy: number } {
  return { fx: FIT_OFF_X + isoX * FIT_SCALE, fy: FIT_OFF_Y + isoY * FIT_SCALE };
}

describe("CitadelMinimap geometry", () => {
  it("round-trips a known face point back to its tile via trySeek", () => {
    const tileX = 3.25;
    const tileY = 7.75;
    const p = proj.tileToIso(tileX, tileY);
    const { fx, fy } = isoToFace(p.x, p.y);

    const originX = 600;
    const originY = 8;
    let got: { tx: number; ty: number } | null = null;
    const mm = new CitadelMinimap(proj, fakeTerrain(), (tx, ty) => {
      got = { tx, ty };
    });

    const consumed = mm.trySeek(originX + fx, originY + fy, originX, originY);
    expect(consumed).toBe(true);
    expect(got).not.toBeNull();
    expect(got!.tx).toBeCloseTo(tileX, 6);
    expect(got!.ty).toBeCloseTo(tileY, 6);
  });

  it("accepts an in-face press and rejects an out-of-face press", () => {
    const originX = 600;
    const originY = 8;
    let seeks = 0;
    const mm = new CitadelMinimap(proj, fakeTerrain(), () => {
      seeks++;
    });

    const cx = originX + MINIMAP_FACE / 2;
    const cy = originY + MINIMAP_FACE / 2;
    expect(mm.trySeek(cx, cy, originX, originY)).toBe(true);
    expect(seeks).toBe(1);

    expect(mm.trySeek(originX - 1, cy, originX, originY)).toBe(false);
    expect(mm.trySeek(cx, originY + MINIMAP_FACE + 1, originX, originY)).toBe(false);
    expect(seeks).toBe(1);
  });

  it("treats the face edges as inclusive bounds", () => {
    const originX = 100;
    const originY = 100;
    const mm = new CitadelMinimap(proj, fakeTerrain(), () => {});
    expect(mm.trySeek(originX, originY, originX, originY)).toBe(true);
    expect(mm.trySeek(originX + MINIMAP_FACE, originY + MINIMAP_FACE, originX, originY)).toBe(true);
  });

  it("fits a LARGER world into the same face (the fit tracks the projection)", () => {
    const mp = makeIso(256, 256);
    const mm = new CitadelMinimap(mp, { cells: new Uint8Array(256 * 256), width: 256, height: 256 }, () => {});
    let seeked: { tx: number; ty: number } | null = null;
    const mm2 = new CitadelMinimap(mp, { cells: new Uint8Array(256 * 256), width: 256, height: 256 }, (tx, ty) => {
      seeked = { tx, ty };
    });
    const scale = MINIMAP_FACE / Math.max(mp.worldPxW, mp.worldPxH);
    const offX = (MINIMAP_FACE - mp.worldPxW * scale) / 2;
    const offY = (MINIMAP_FACE - mp.worldPxH * scale) / 2;
    const far = mp.tileToIso(255, 255);
    expect(mm.trySeek(offX + far.x * scale, offY + far.y * scale, 0, 0)).toBe(true);
    mm2.trySeek(offX + far.x * scale, offY + far.y * scale, 0, 0);
    expect(seeked).not.toBeNull();
    expect(seeked!.tx).toBeCloseTo(255, 0);
    expect(seeked!.ty).toBeCloseTo(255, 0);
  });
});

function countingSurface(): { surface: UISurface; count: () => number } {
  let calls = 0;
  const surface = {
    begin: () => {},
    end: () => {},
    push: () => {
      calls++;
    },
    rect: () => {
      calls++;
    },
    sprite: () => {
      calls++;
    },
  } as unknown as UISurface;
  return { surface, count: () => calls };
}

const EMPTY_FRAME: MinimapFrame = {
  buildings: [],
  villagers: [],
  raiders: [],
  transform: { centerX: 0, centerY: 0, worldUnitsX: 100, worldUnitsY: 100, canvasW: 800, canvasH: 600 },
};

describe("CitadelMinimap per-frame quad count (audit-02)", () => {
  it("a uniform-terrain face draws far fewer quads than one per tile", () => {
    const mm = new CitadelMinimap(proj, fakeTerrain(), () => {});
    const { surface, count } = countingSurface();
    mm.draw(surface, 0, 0, EMPTY_FRAME);
    const terrainQuads = count() - 5;
    expect(terrainQuads).toBeGreaterThan(0);
    expect(terrainQuads).toBeLessThan(1600 / 4);
  });

  it("the live 192x192 generated world drops from 36,864 tile-quads to a small merged set", () => {
    const world = generateTerrain(1, WORLD_WIDTH, WORLD_HEIGHT);
    const worldIso = makeIso(WORLD_WIDTH, WORLD_HEIGHT);
    const mm = new CitadelMinimap(worldIso, world, () => {});
    const { surface, count } = countingSurface();
    mm.draw(surface, 0, 0, EMPTY_FRAME);

    const OLD_PER_TILE_COUNT = WORLD_WIDTH * WORLD_HEIGHT;
    const totalQuads = count();
    const terrainQuads = totalQuads - 5;

    expect(terrainQuads).toBeGreaterThan(0);
    expect(terrainQuads).toBeLessThan(OLD_PER_TILE_COUNT / 10);
  });
});
