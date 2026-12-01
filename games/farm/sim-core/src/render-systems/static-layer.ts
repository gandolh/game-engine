import type { World } from "@engine/core";
import type { Sprite } from "@engine/core/render";
import type { GameEntity } from "../components";
import { WORLD_WIDTH, WORLD_HEIGHT, TOWN_SQUARE, regionAt, isWalkable } from "../world/regions";
import type { Season } from "../protocols/weather";
import {
  FENCES,
  WALLS,
  SHORES,
  CORAL,
  BRIDGE_SET,
  CORAL_ALPHA,
  FISHING_STATICS,
  CASINO_STATICS,
  PORT_STATICS,
  isOccluderWall,
} from "./geometry";
import { SET_PIECES, SET_PIECE_ALPHA } from "./set-pieces";
import { SEABED_LIFE, SEABED_LIFE_ALPHA } from "./seabed-life";
import { computeInteriorDecor, INTERIOR_DECOR_ALPHA } from "./interior-decor";
import { frameToAtlasId } from "./frames";
import { TILE } from "@engine/core/render";
import { encodeStaticLayer, type StaticLayerGrid } from "../protocol/static-layer-codec";

const SEASON_GRASS: Record<Season, string> = {
  spring: "tile/grass-spring",
  summer: "tile/grass-summer",
  autumn: "tile/grass-autumn",
  winter: "tile/grass-winter",
};

interface LogicalSprite {
  x: number;
  y: number;
  width: number;
  height: number;
  frame: string;
  rotation: number;
  layer: number;
  alpha: number;
}

function backdropFrame(tx: number, ty: number, season: Season = "spring"): string | null {
  const grassFrame = SEASON_GRASS[season];
  if (!isWalkable(tx, ty)) return null;
  const region = regionAt(tx, ty);
  if (region === null) {
    return BRIDGE_SET.has(ty * WORLD_WIDTH + tx) ? null : "tile/path";
  }
  if (region.startsWith("farm-")) return grassFrame;
  if (region === "blacksmith") return "tile/forge-floor";
  if (region === "carpentry") return "tile/carpentry-floor";
  if (region === "forest-north" || region === "forest-south") return grassFrame;
  if (region === "quarry-north" || region === "quarry-south") return "tile/quarry-floor";
  if (region === "mill") return "tile/stone-floor";
  if (region === "well-north" || region === "well-south") return "tile/stone-floor";
  if (region === "mushroom-grove") return "tile/mushroom-floor";
  if (region === "ice-pond") return "tile/ice-floor";
  if (region === "fishing-isle" || region === "fishing-isle-2") return "tile/sand";
  if (region === "shrine") return "tile/shrine-floor";
  if (region === "harbor") return "tile/dock-floor";
  if (region === "heritage-stones") return "tile/heritage-floor-stones";
  if (region === "heritage-ruin") return "tile/heritage-floor-ruin";
  if (region === "heritage-statue") return "tile/heritage-floor-statue";
  if (region === "waterfall") return grassFrame;
  if (region === "camp") return grassFrame;
  if (region === "weather-station") return grassFrame;
  if (region === "volcano") return "tile/volcanic-floor";
  if (region === "casino") return "tile/stone-floor";
  if (region === "village") {
    if (tx >= TOWN_SQUARE.minX && tx <= TOWN_SQUARE.maxX && ty >= TOWN_SQUARE.minY && ty <= TOWN_SQUARE.maxY) {
      return "tile/market-floor";
    }
    return "tile/dirt";
  }
  return "tile/dirt";
}

export function* iterStaticSprites(world: World<GameEntity>, season: Season = "spring"): Generator<LogicalSprite> {
  for (let ty = 0; ty < WORLD_HEIGHT; ty++) {
    for (let tx = 0; tx < WORLD_WIDTH; tx++) {
      const frame = backdropFrame(tx, ty, season);
      if (frame === null) continue;
      yield {
        x: tx * TILE + TILE / 2,
        y: ty * TILE + TILE / 2,
        width: TILE,
        height: TILE,
        frame,
        rotation: 0,
        layer: 0,
        alpha: 1,
      };
    }
  }

  for (const shore of SHORES) {
    yield {
      x: shore.tx * TILE + TILE / 2,
      y: shore.ty * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: "tile/shore",
      rotation: shore.rotation,
      layer: 1,
      alpha: 1,
    };
  }

  for (const coral of CORAL) {
    yield {
      x: coral.tx * TILE + TILE / 2,
      y: coral.ty * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: coral.frame,
      rotation: coral.rotation,
      layer: 2,
      alpha: CORAL_ALPHA,
    };
  }

  for (const piece of SET_PIECES) {
    yield {
      x: piece.tx * TILE + TILE / 2,
      y: piece.ty * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: piece.frame,
      rotation: piece.rotation,
      layer: 2,
      alpha: SET_PIECE_ALPHA,
    };
  }

  for (const life of SEABED_LIFE) {
    yield {
      x: life.tx * TILE + TILE / 2,
      y: life.ty * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: life.frame,
      rotation: life.rotation,
      layer: 2,
      alpha: SEABED_LIFE_ALPHA,
    };
  }

  for (const decor of computeInteriorDecor(world)) {
    yield {
      x: decor.tx * TILE + TILE / 2,
      y: decor.ty * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: decor.frame,
      rotation: decor.rotation,
      layer: 2,
      alpha: INTERIOR_DECOR_ALPHA,
    };
  }

  for (const wall of WALLS) {
    if (isOccluderWall(wall)) continue;
    yield {
      x: wall.tx * TILE + TILE / 2,
      y: wall.ty * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: wall.frame,
      rotation: wall.rotation,
      layer: 4,
      alpha: 1,
    };
  }

  for (const fence of FENCES) {
    yield {
      x: fence.tx * TILE + TILE / 2,
      y: fence.ty * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: "tile/fence-h",
      rotation: fence.rotation,
      layer: 20,
      alpha: 1,
    };
  }

  for (const fs of [...FISHING_STATICS, ...CASINO_STATICS, ...PORT_STATICS]) {
    const isBoat = fs.frame === "structure/boat";
    yield {
      x: fs.tx * TILE + TILE / 2,
      y: fs.ty * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: fs.frame,
      rotation: 0,
      layer: isBoat ? 6 : 2,
      alpha: 1,
    };
  }

  for (const plot of world.query("plot")) {
    yield {
      x: plot.plot.tileX * TILE + TILE / 2,
      y: plot.plot.tileY * TILE + TILE / 2,
      width: TILE,
      height: TILE,
      frame: "tile/dirt",
      rotation: 0,
      layer: 2,
      alpha: 1,
    };
  }
}

export function buildStaticLayerSprites(world: World<GameEntity>, season: Season = "spring"): Sprite[] {
  const out: Sprite[] = [];
  for (const ls of iterStaticSprites(world, season)) {
    out.push({
      x: ls.x,
      y: ls.y,
      width: ls.width,
      height: ls.height,
      frame: ls.frame,
      atlasId: frameToAtlasId(ls.frame),
      rotation: ls.rotation,
      layer: ls.layer,
      alpha: ls.alpha,
    });
  }
  return out;
}

/**
 * The static layer as the `static-layer` message carries it (corpus brief 34): the sprites above, packed onto the
 * world's tile grid. `decodeStaticLayer` gives back {@link buildStaticLayerSprites}'s list.
 */
export function buildStaticLayerGrid(world: World<GameEntity>, season: Season = "spring"): StaticLayerGrid {
  return encodeStaticLayer(buildStaticLayerSprites(world, season), {
    originX: 0,
    originY: 0,
    tileSize: TILE,
    tilesX: WORLD_WIDTH,
    tilesY: WORLD_HEIGHT,
  });
}
