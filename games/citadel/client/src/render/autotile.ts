import { CITADEL_PAL as EDG } from "./citadel-palette";
import { TILE_SIZE } from "@citadel/sim-core";
import type { BuildingSnapshot } from "@citadel/sim-core";
import { packTint, FALLBACK_BUILDING_COLOR } from "./quads";
import type { QuadSpec } from "./quads";

export const DIR_N = 1;
export const DIR_E = 2;
export const DIR_S = 4;
export const DIR_W = 8;

const LAYER_NETWORK = 5;

const ROAD_BAND = 0.5;
const WALL_BAND = 0.8;

const ROAD_TINT = EDG.wood;
const WALL_TINT = EDG.tan;
const BRIDGE_TINT = EDG.wood;

export const TILE_KEY_STRIDE = 4096;

export function tileKey(tx: number, ty: number): number {
  return ty * TILE_KEY_STRIDE + tx;
}

export function neighbourMask(tx: number, ty: number, members: ReadonlySet<number>): number {
  let mask = 0;
  if (members.has(tileKey(tx, ty - 1))) mask |= DIR_N;
  if (members.has(tileKey(tx + 1, ty))) mask |= DIR_E;
  if (members.has(tileKey(tx, ty + 1))) mask |= DIR_S;
  if (members.has(tileKey(tx - 1, ty))) mask |= DIR_W;
  return mask;
}

export function autotileQuads(tileX: number, tileY: number, mask: number, hex: string, band: number): QuadSpec[] {
  const tint = packTint(hex);
  const px = tileX * TILE_SIZE;
  const py = tileY * TILE_SIZE;
  const thick = TILE_SIZE * band;
  const off = (TILE_SIZE - thick) / 2;
  const quads: QuadSpec[] = [];

  quads.push({ x: px + off, y: py + off, width: thick, height: thick, tintRgba: tint });

  if (mask & DIR_N) {
    quads.push({ x: px + off, y: py, width: thick, height: off, tintRgba: tint });
  }
  if (mask & DIR_S) {
    quads.push({ x: px + off, y: py + off + thick, width: thick, height: off, tintRgba: tint });
  }
  if (mask & DIR_W) {
    quads.push({ x: px, y: py + off, width: off, height: thick, tintRgba: tint });
  }
  if (mask & DIR_E) {
    quads.push({ x: px + off + thick, y: py + off, width: off, height: thick, tintRgba: tint });
  }
  return quads;
}

export function networkQuads(buildings: readonly BuildingSnapshot[]): QuadSpec[] {
  const roadTiles: Array<{ tx: number; ty: number }> = [];
  const wallTiles: Array<{ tx: number; ty: number }> = [];
  const roadSet = new Set<number>();
  const wallSet = new Set<number>();

  for (const b of buildings) {
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const tx = b.x + dx;
        const ty = b.y + dy;
        const key = tileKey(tx, ty);
        if (b.type === "road") {
          roadSet.add(key);
          roadTiles.push({ tx, ty });
        } else if (b.type === "wall") {
          wallSet.add(key);
          wallTiles.push({ tx, ty });
        } else if (b.type === "gate") {
          wallSet.add(key);
        }
      }
    }
  }

  const quads: QuadSpec[] = [];
  const roadHex = ROAD_TINT ?? FALLBACK_BUILDING_COLOR;
  const wallHex = WALL_TINT ?? FALLBACK_BUILDING_COLOR;
  for (const { tx, ty } of roadTiles) {
    quads.push(...autotileQuads(tx, ty, neighbourMask(tx, ty, roadSet), roadHex, ROAD_BAND));
  }
  for (const { tx, ty } of wallTiles) {
    quads.push(...autotileQuads(tx, ty, neighbourMask(tx, ty, wallSet), wallHex, WALL_BAND));
  }
  return quads;
}

export interface IsoNetworkTile {
  tx: number;
  ty: number;
  type: string;
  hex: string;
  band: number;
  frame?: string;
  abut: number;
}

export function isoNetworkTiles(
  buildings: readonly BuildingSnapshot[],
  frames?: { road?: string; bridge?: string },
): IsoNetworkTile[] {
  const roadHex = ROAD_TINT ?? FALLBACK_BUILDING_COLOR;
  const wallHex = WALL_TINT ?? FALLBACK_BUILDING_COLOR;
  const bridgeHex = BRIDGE_TINT ?? FALLBACK_BUILDING_COLOR;

  const roadSet = new Set<number>();
  const wallSet = new Set<number>();
  for (const b of buildings) {
    if (b.type !== "road" && b.type !== "bridge" && b.type !== "wall" && b.type !== "gate") continue;
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const key = tileKey(b.x + dx, b.y + dy);
        if (b.type === "road" || b.type === "bridge") roadSet.add(key);
        else wallSet.add(key);
      }
    }
  }

  const out: IsoNetworkTile[] = [];
  for (const b of buildings) {
    let hex: string | null;
    let band: number;
    let frame: string | undefined;
    let members: ReadonlySet<number> | null;
    if (b.type === "road") {
      hex = roadHex;
      band = frames?.road !== undefined ? 1 : ROAD_BAND;
      frame = frames?.road;
      members = roadSet;
    } else if (b.type === "bridge") {
      hex = bridgeHex;
      band = 1;
      frame = frames?.bridge;
      members = roadSet;
    } else if (b.type === "wall") {
      hex = wallHex;
      band = WALL_BAND;
      members = wallSet;
    } else {
      continue;
    }
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const tx = b.x + dx;
        const ty = b.y + dy;
        const abut = neighbourMask(tx, ty, members);
        out.push({ tx, ty, type: b.type, hex, band, abut, ...(frame !== undefined ? { frame } : {}) });
      }
    }
  }
  return out;
}

export { LAYER_NETWORK };
