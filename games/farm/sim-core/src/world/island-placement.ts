import type { Rng } from "@engine/core";
import { createRng } from "@engine/core";
import { WORLD_WIDTH, WORLD_HEIGHT } from "./world-dims";
import type { RegionId, RegionKind } from "./regions";

export const GAP = 2;

export const COVERAGE_MIN = 0.55;
export const COVERAGE_MAX = 0.65;
export const COVERAGE_TARGET = 0.6;

const MIN_LEAF = 16;

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

export interface RegionSpec {
  id: RegionId;
  kind: RegionKind;
  area: number;
  minSide: number;
  maxAspect?: number;
}

export interface PlacedIsland {
  id: RegionId;
  kind: RegionKind;
  bounds: Bounds;
  center: { x: number; y: number };
}

export interface PlacementResult {
  islands: PlacedIsland[];
  coverage: number;
}

export function bspLeaves(rng: Rng, count: number): Bounds[] {
  const leaves: Bounds[] = [{ minX: 0, minY: 0, maxX: WORLD_WIDTH - 1, maxY: WORLD_HEIGHT - 1 }];
  let n = 0;
  while (leaves.length < count) {
    let bestIdx = -1;
    let bestArea = -1;
    for (let i = 0; i < leaves.length; i++) {
      const b = leaves[i]!;
      const w = b.maxX - b.minX + 1;
      const h = b.maxY - b.minY + 1;
      if (w < 2 * MIN_LEAF && h < 2 * MIN_LEAF) continue;
      const area = w * h;
      if (area > bestArea) {
        bestArea = area;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) break;
    const b = leaves.splice(bestIdx, 1)[0]!;
    const w = b.maxX - b.minX + 1;
    const h = b.maxY - b.minY + 1;
    const splitRng = rng.fork("bsp-" + n++);
    const canVert = w >= 2 * MIN_LEAF;
    const canHoriz = h >= 2 * MIN_LEAF;
    const vertical = canVert && (!canHoriz || w >= h);
    if (vertical) {
      const lo = b.minX + MIN_LEAF;
      const hi = b.maxX - MIN_LEAF;
      const cut = clampInt(lo, hi, b.minX + Math.floor(w / 3) + splitRng.int(0, Math.max(1, Math.floor(w / 3))));
      leaves.push({ minX: b.minX, minY: b.minY, maxX: cut, maxY: b.maxY });
      leaves.push({ minX: cut + 1, minY: b.minY, maxX: b.maxX, maxY: b.maxY });
    } else {
      const lo = b.minY + MIN_LEAF;
      const hi = b.maxY - MIN_LEAF;
      const cut = clampInt(lo, hi, b.minY + Math.floor(h / 3) + splitRng.int(0, Math.max(1, Math.floor(h / 3))));
      leaves.push({ minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: cut });
      leaves.push({ minX: b.minX, minY: cut + 1, maxX: b.maxX, maxY: b.maxY });
    }
  }
  return leaves;
}

function clampInt(lo: number, hi: number, v: number): number {
  if (lo > hi) return Math.floor((lo + hi) / 2);
  return Math.max(lo, Math.min(hi, v));
}

function farmFactorings(area: number, minSide: number, maxAspect: number): Array<{ w: number; h: number }> {
  const out: Array<{ w: number; h: number }> = [];
  for (let w = minSide; w * minSide <= area; w++) {
    if (area % w !== 0) continue;
    const h = area / w;
    if (h < minSide) continue;
    const aspect = Math.max(w, h) / Math.min(w, h);
    if (aspect > maxAspect) continue;
    out.push({ w, h });
  }
  return out;
}

function sizeIsland(spec: RegionSpec, leaf: Bounds, scale: number, rng: Rng): { w: number; h: number } | null {
  const availW = leaf.maxX - leaf.minX + 1 - 2 * GAP;
  const availH = leaf.maxY - leaf.minY + 1 - 2 * GAP;
  if (availW < spec.minSide || availH < spec.minSide) return null;

  if (spec.kind === "farm") {
    const maxAspect = spec.maxAspect ?? 2.5;
    const facts = farmFactorings(spec.area, spec.minSide, maxAspect).filter((f) => f.w <= availW && f.h <= availH);
    if (facts.length === 0) return null;
    return rng.pick(facts);
  }

  const targetArea = Math.max(spec.minSide * spec.minSide, Math.round(spec.area * scale));
  const ideal = Math.round(Math.sqrt(targetArea));
  const wLo = Math.max(spec.minSide, Math.min(availW, Math.floor(ideal * 0.75)));
  const wHi = Math.min(availW, Math.max(wLo, Math.ceil(ideal * 1.5)));
  const w = wHi > wLo ? rng.int(wLo, wHi + 1) : wLo;
  let h = Math.max(spec.minSide, Math.round(targetArea / w));
  h = Math.min(h, availH);
  if (h < spec.minSide) return null;
  return { w, h };
}

function placeOnce(specs: readonly RegionSpec[], rng: Rng, scale: number): PlacementResult | null {
  const leaves = bspLeaves(rng.fork("bsp"), specs.length);
  if (leaves.length < specs.length) return null;

  const order = [...specs].sort((a, b) => b.area - a.area || (a.id < b.id ? -1 : 1));
  const leafOrder = [...leaves].sort((a, b) => leafArea(b) - leafArea(a) || a.minX - b.minX || a.minY - b.minY);

  const islands: PlacedIsland[] = [];
  let landTiles = 0;
  for (let i = 0; i < order.length; i++) {
    const spec = order[i]!;
    const leaf = leafOrder[i]!;
    const sizeRng = rng.fork("size-" + spec.id);
    const size = sizeIsland(spec, leaf, scale, sizeRng);
    if (size === null) return null;

    const slackX = leaf.maxX - leaf.minX + 1 - 2 * GAP - size.w;
    const slackY = leaf.maxY - leaf.minY + 1 - 2 * GAP - size.h;
    const posRng = rng.fork("pos-" + spec.id);
    const minX = leaf.minX + GAP + (slackX > 0 ? posRng.int(0, slackX + 1) : 0);
    const minY = leaf.minY + GAP + (slackY > 0 ? posRng.int(0, slackY + 1) : 0);
    const bounds: Bounds = { minX, minY, maxX: minX + size.w - 1, maxY: minY + size.h - 1 };
    islands.push({
      id: spec.id,
      kind: spec.kind,
      bounds,
      center: { x: Math.floor((bounds.minX + bounds.maxX) / 2), y: Math.floor((bounds.minY + bounds.maxY) / 2) },
    });
    landTiles += size.w * size.h;
  }

  for (let i = 0; i < islands.length; i++) {
    for (let j = i + 1; j < islands.length; j++) {
      if (!gapOk(islands[i]!.bounds, islands[j]!.bounds, GAP)) return null;
    }
  }

  return { islands, coverage: landTiles / (WORLD_WIDTH * WORLD_HEIGHT) };
}

function leafArea(b: Bounds): number {
  return (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1);
}

export function gapOk(a: Bounds, b: Bounds, gap: number): boolean {
  const dx = Math.max(b.minX - a.maxX - 1, a.minX - b.maxX - 1);
  const dy = Math.max(b.minY - a.maxY - 1, a.minY - b.maxY - 1);
  return Math.max(dx, dy) >= gap;
}

export function placeIslands(seed: number, specs: readonly RegionSpec[]): PlacementResult {
  const root = createRng(seed).fork("island-placement");
  let best: PlacementResult | null = null;
  let bestErr = Infinity;
  let scale = 1.8;
  for (let attempt = 0; attempt < 24; attempt++) {
    const r = placeOnce(specs, root.fork("attempt-" + attempt), scale);
    if (r !== null) {
      const err = Math.abs(r.coverage - COVERAGE_TARGET);
      if (err < bestErr) {
        best = r;
        bestErr = err;
      }
      if (r.coverage >= COVERAGE_MIN && r.coverage <= COVERAGE_MAX) return r;
      scale *= Math.min(2.0, Math.max(0.6, COVERAGE_TARGET / Math.max(0.01, r.coverage)));
      scale = Math.min(scale, 8);
    } else {
      scale = Math.max(1.2, scale * 0.95);
    }
  }
  if (best === null) {
    throw new Error(`placeIslands: no valid placement for seed ${seed} after 24 attempts`);
  }
  return best;
}
