import { beforeAll, describe, expect, it } from "vitest";
import { TILE, type Sprite } from "@engine/core/render";
import { bootstrapSim } from "../sim-bootstrap";
import { buildStaticLayerGrid, buildStaticLayerSprites } from "../render-systems/static-layer";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../world/regions";
import { SEASON_ORDER } from "../protocols/weather";
import type { SimStaticLayerMsg } from "./messages";
import { decodeStaticLayer, encodeStaticLayer, type StaticLayerGrid, type TileGridShape } from "./static-layer-codec";

// Corpus brief 34: the static layer travels as a tile grid. The bake draws its sprites in list order within a layer
// and row, so the decoded list must be the list the server built, sprite for sprite and in the same order.

/** Through JSON, as the message crosses the socket. */
function overTheWire(grid: StaticLayerGrid): StaticLayerGrid {
  return JSON.parse(JSON.stringify(grid)) as StaticLayerGrid;
}

const SHAPE: TileGridShape = { originX: 0, originY: 0, tileSize: 16, tilesX: 4, tilesY: 3 };

function tile(tx: number, ty: number, frame: string, layer = 0, extra: Partial<Sprite> = {}): Sprite {
  return {
    x: tx * 16 + 8,
    y: ty * 16 + 8,
    width: 16,
    height: 16,
    frame,
    atlasId: "terrain",
    rotation: 0,
    layer,
    alpha: 1,
    ...extra,
  };
}

describe("the static layer of seed 0xc0ffee's world, as a tile grid", () => {
  let world: ReturnType<typeof bootstrapSim>["world"];
  beforeAll(() => {
    ({ world } = bootstrapSim({ seed: 0xc0ffee, ticksPerDay: 1200, maxDays: 100 }));
  });

  for (const season of SEASON_ORDER) {
    it(`decodes to the sprite list it was built from, in ${season}`, () => {
      const sprites = buildStaticLayerSprites(world, season);
      const grid = buildStaticLayerGrid(world, season);
      const decoded = decodeStaticLayer(overTheWire(grid));

      expect(decoded).toHaveLength(sprites.length);
      expect(decoded).toEqual(sprites);
      // Every static sprite Farm makes is one tile at a tile's centre, so none travels whole.
      expect(grid.sprites).toEqual([]);
      // The season's grass is in the ground's frame table.
      expect(grid.looks.some((l) => l.frame === `tile/grass-${season}`)).toBe(true);
    });

    it(`travels in at most 400 KiB of JSON, in ${season}`, () => {
      const msg: SimStaticLayerMsg = {
        type: "static-layer",
        grid: buildStaticLayerGrid(world, season),
        worldWidthPx: WORLD_WIDTH * TILE,
        worldHeightPx: WORLD_HEIGHT * TILE,
        season,
      };
      expect(JSON.stringify(msg).length).toBeLessThanOrEqual(400 * 1024);
    });
  }
});

describe("encodeStaticLayer / decodeStaticLayer", () => {
  it("packs the opening run of one layer's tiles as the ground, one index per tile", () => {
    const sprites = [tile(0, 0, "tile/a"), tile(2, 0, "tile/b"), tile(1, 2, "tile/a")];
    const grid = encodeStaticLayer(sprites, SHAPE);

    expect(grid.looks.map((l) => l.frame)).toEqual(["tile/a", "tile/b"]);
    expect(grid.tiles).toBe("");
    expect(decodeStaticLayer(overTheWire(grid))).toEqual(sprites);
  });

  it("keeps every later tile sprite in its place, rotation, alpha and layer included", () => {
    const sprites = [
      tile(1, 1, "tile/a"),
      tile(3, 2, "tile/b"),
      tile(1, 1, "tile/shore", 1, { rotation: Math.PI / 2 }),
      tile(0, 0, "tile/shore", 1, { rotation: (3 * Math.PI) / 2 }),
      tile(2, 1, "decoration/coral", 2, { alpha: 0.55, atlasId: "props" }),
      tile(0, 0, "tile/dirt", 0),
    ];
    expect(decodeStaticLayer(overTheWire(encodeStaticLayer(sprites, SHAPE)))).toEqual(sprites);
  });

  it("ends the ground where the row order breaks, so a tile drawn twice keeps both draws in order", () => {
    const sprites = [tile(0, 0, "tile/a"), tile(1, 0, "tile/a"), tile(1, 0, "tile/b"), tile(2, 0, "tile/a")];
    const grid = encodeStaticLayer(sprites, SHAPE);
    expect(decodeStaticLayer(overTheWire(grid))).toEqual(sprites);
  });

  it("sends a sprite off the grid whole, in its place among the tiles", () => {
    const sprites = [
      tile(0, 0, "tile/a"),
      tile(1, 1, "tile/b", 2),
      { ...tile(2, 1, "structure/boat", 6), width: 32, height: 48 },
      tile(2, 2, "tile/b", 2),
      tile(3, 0, "tile/b", 2, { tintRgba: 0xff0000ff }),
      { ...tile(1, 2, "tile/b", 2), x: 21 },
      tile(9, 9, "tile/b", 2),
      tile(0, 1, "tile/b", 2),
    ];
    const grid = encodeStaticLayer(sprites, SHAPE);

    expect(grid.sprites.map((s) => s.at)).toEqual([1, 3, 4, 5]);
    expect(decodeStaticLayer(overTheWire(grid))).toEqual(sprites);
  });

  it("places the grid at its origin", () => {
    const shape: TileGridShape = { ...SHAPE, originX: -32, originY: 64 };
    const sprites = [{ ...tile(0, 0, "tile/a"), x: -24, y: 72 }];
    const grid = encodeStaticLayer(sprites, shape);

    expect(grid.sprites).toEqual([]);
    expect(decodeStaticLayer(overTheWire(grid))).toEqual(sprites);
  });

  it("round-trips an empty layer", () => {
    expect(decodeStaticLayer(overTheWire(encodeStaticLayer([], SHAPE)))).toEqual([]);
  });

  it("refuses a ground that isn't one entry per tile, and a tile naming a look it lacks", () => {
    const grid = encodeStaticLayer([tile(0, 0, "tile/a"), tile(1, 1, "tile/b", 1)], SHAPE);
    expect(() => decodeStaticLayer({ ...grid, tilesX: 5 })).toThrow(/one entry per tile/);
    expect(() => decodeStaticLayer({ ...grid, looks: grid.looks.slice(0, 1) })).toThrow(/names look 1 of 1/);
    expect(() => decodeStaticLayer({ ...grid, sprites: [{ at: 5, sprite: tile(0, 0, "tile/a") }] })).toThrow(
      /neither a tile nor a listed sprite/,
    );
  });
});
