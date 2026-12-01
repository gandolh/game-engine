import { SERVICE_RADII, SERVICE_RECTS, WORLD_WIDTH, WORLD_HEIGHT } from "@citadel/sim-core";
import type { BuildingSnapshot } from "@citadel/sim-core";
import { CITADEL_PAL as EDG } from "./citadel-palette";

export interface WorldDims {
  readonly width: number;
  readonly height: number;
}

export const DEFAULT_WORLD_DIMS: WorldDims = { width: WORLD_WIDTH, height: WORLD_HEIGHT };

export type Need = "faith" | "safety" | "goods" | "festival";
export const COVERAGE_SERVICE: Readonly<Record<string, Need>> = {
  chapel: "faith",
  watchpost: "safety",
  market: "goods",
  "public-square": "festival",
};

export const NEED_TINT: Readonly<Record<Need, string>> = {
  faith: EDG.mauve,
  safety: EDG.skyBlue,
  goods: EDG.gold,
  festival: EDG.green,
};

export function serviceCenter(b: BuildingSnapshot): { cx: number; cy: number } {
  return { cx: b.x + Math.floor(b.w / 2), cy: b.y + Math.floor(b.h / 2) };
}

export function serviceRadius(type: string): number {
  return SERVICE_RADII[type] ?? 0;
}

export function serviceTint(type: string): string {
  const need = COVERAGE_SERVICE[type];
  return need !== undefined ? NEED_TINT[need] : EDG.cream;
}

export interface CatchmentTile {
  tx: number;
  ty: number;
  edge: boolean;
}

export function catchmentTiles(
  cx: number,
  cy: number,
  radius: number,
  dims: WorldDims = DEFAULT_WORLD_DIMS,
): CatchmentTile[] {
  const tiles: CatchmentTile[] = [];
  if (radius <= 0) return tiles;
  for (let dy = -radius; dy <= radius; dy++) {
    const span = radius - Math.abs(dy);
    const ty = cy + dy;
    if (ty < 0 || ty >= dims.height) continue;
    for (let dx = -span; dx <= span; dx++) {
      const tx = cx + dx;
      if (tx < 0 || tx >= dims.width) continue;
      tiles.push({ tx, ty, edge: Math.abs(dx) + Math.abs(dy) === radius });
    }
  }
  return tiles;
}

export function rectCatchmentTiles(
  cx: number,
  cy: number,
  w: number,
  h: number,
  dims: WorldDims = DEFAULT_WORLD_DIMS,
): CatchmentTile[] {
  const tiles: CatchmentTile[] = [];
  if (w <= 0 || h <= 0) return tiles;
  const x0 = cx - Math.floor(w / 2);
  const x1 = cx + Math.ceil(w / 2) - 1;
  const y0 = cy - Math.floor(h / 2);
  const y1 = cy + Math.ceil(h / 2) - 1;
  for (let ty = y0; ty <= y1; ty++) {
    if (ty < 0 || ty >= dims.height) continue;
    for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || tx >= dims.width) continue;
      tiles.push({ tx, ty, edge: tx === x0 || tx === x1 || ty === y0 || ty === y1 });
    }
  }
  return tiles;
}

export function serviceCatchment(
  type: string,
  cx: number,
  cy: number,
  dims: WorldDims = DEFAULT_WORLD_DIMS,
): CatchmentTile[] {
  const rect = SERVICE_RECTS[type];
  if (rect !== undefined) return rectCatchmentTiles(cx, cy, rect.w, rect.h, dims);
  return catchmentTiles(cx, cy, serviceRadius(type), dims);
}

export function housesInRadius(buildings: readonly BuildingSnapshot[], cx: number, cy: number, radius: number): number {
  let n = 0;
  for (const b of buildings) {
    if (b.type !== "house") continue;
    const { cx: hx, cy: hy } = serviceCenter(b);
    if (Math.abs(hx - cx) + Math.abs(hy - cy) <= radius) n++;
  }
  return n;
}

export interface NeedCatchment {
  need: Need;
  hex: string;
  tiles: CatchmentTile[];
}

export function coverageByNeed(
  buildings: readonly BuildingSnapshot[],
  dims: WorldDims = DEFAULT_WORLD_DIMS,
): NeedCatchment[] {
  const groups = new Map<Need, Map<string, CatchmentTile>>();
  for (const b of buildings) {
    const need = COVERAGE_SERVICE[b.type];
    if (need === undefined) continue;
    const radius = serviceRadius(b.type);
    if (radius <= 0) continue;
    const { cx, cy } = serviceCenter(b);
    let bucket = groups.get(need);
    if (bucket === undefined) {
      bucket = new Map<string, CatchmentTile>();
      groups.set(need, bucket);
    }
    for (const t of catchmentTiles(cx, cy, radius, dims)) {
      bucket.set(`${t.tx},${t.ty}`, { tx: t.tx, ty: t.ty, edge: false });
    }
  }
  const out: NeedCatchment[] = [];
  for (const need of ["faith", "safety", "goods", "festival"] as const) {
    const bucket = groups.get(need);
    if (bucket === undefined) continue;
    out.push({ need, hex: NEED_TINT[need], tiles: [...bucket.values()] });
  }
  return out;
}

export interface UncoveredHouse {
  tx: number;
  ty: number;
}

export function uncoveredHouseTiles(buildings: readonly BuildingSnapshot[]): UncoveredHouse[] {
  const out: UncoveredHouse[] = [];
  for (const b of buildings) {
    if (b.type !== "house") continue;
    if (b.lacksFaith || b.lacksSafety || b.lacksGoods) {
      const { cx, cy } = serviceCenter(b);
      out.push({ tx: cx, ty: cy });
    }
  }
  return out;
}
