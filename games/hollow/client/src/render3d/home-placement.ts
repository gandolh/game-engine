import type { HouseholdPosition } from "./household-layout";

export interface Rect {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export const HOME_MARGIN = 0.8;

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
}

export function footprintRect(x: number, y: number, w: number, d: number, margin = 0): Rect {
  return { minX: x - margin, minY: y - margin, maxX: x + w + margin, maxY: y + d + margin };
}

export interface PlacementOptions {
  readonly step?: number;
  readonly maxRings?: number;
}

export interface RectSource {
  near(query: Rect): readonly Rect[];
}

function isRectSource(placed: readonly Rect[] | RectSource): placed is RectSource {
  return !Array.isArray(placed);
}

function candidatesNear(placed: readonly Rect[] | RectSource, query: Rect): readonly Rect[] {
  return isRectSource(placed) ? placed.near(query) : placed;
}

export function findFreePlacement(
  desired: { readonly x: number; readonly y: number },
  w: number,
  d: number,
  margin: number,
  placed: readonly Rect[] | RectSource,
  opts: PlacementOptions = {},
): { x: number; y: number } {
  const step = opts.step ?? Math.max(w, d);
  const maxRings = opts.maxRings ?? 48;

  const isFree = (x: number, y: number): boolean => {
    const rect = footprintRect(x, y, w, d, margin);
    for (const r of candidatesNear(placed, rect)) {
      if (rectsOverlap(r, rect)) return false;
    }
    return true;
  };

  if (isFree(desired.x, desired.y)) return { x: desired.x, y: desired.y };

  for (let ring = 1; ring <= maxRings; ring++) {
    const radius = ring * step;
    const samples = ring * 8;
    for (let i = 0; i < samples; i++) {
      const angle = (i / samples) * Math.PI * 2;
      const x = desired.x + Math.cos(angle) * radius;
      const y = desired.y + Math.sin(angle) * radius;
      if (isFree(x, y)) return { x, y };
    }
  }
  return { x: desired.x, y: desired.y };
}

export class HomeRectIndex implements RectSource {
  private readonly cellSize: number;
  private readonly cells = new Map<string, { id: number; rect: Rect }[]>();
  private readonly byId = new Map<number, { rect: Rect; cellKeys: readonly string[] }>();

  constructor(cellSize = 8) {
    this.cellSize = Math.max(1, cellSize);
  }

  private cellKeysFor(rect: Rect): string[] {
    const minCx = Math.floor(rect.minX / this.cellSize);
    const maxCx = Math.floor(rect.maxX / this.cellSize);
    const minCy = Math.floor(rect.minY / this.cellSize);
    const maxCy = Math.floor(rect.maxY / this.cellSize);
    const keys: string[] = [];
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        keys.push(`${cx}:${cy}`);
      }
    }
    return keys;
  }

  set(id: number, rect: Rect): void {
    this.delete(id);
    const cellKeys = this.cellKeysFor(rect);
    for (const key of cellKeys) {
      let bucket = this.cells.get(key);
      if (!bucket) {
        bucket = [];
        this.cells.set(key, bucket);
      }
      bucket.push({ id, rect });
    }
    this.byId.set(id, { rect, cellKeys });
  }

  delete(id: number): boolean {
    const entry = this.byId.get(id);
    if (!entry) return false;
    for (const key of entry.cellKeys) {
      const bucket = this.cells.get(key);
      if (!bucket) continue;
      const kept = bucket.filter((item) => item.id !== id);
      if (kept.length > 0) this.cells.set(key, kept);
      else this.cells.delete(key);
    }
    this.byId.delete(id);
    return true;
  }

  has(id: number): boolean {
    return this.byId.has(id);
  }

  get size(): number {
    return this.byId.size;
  }

  near(query: Rect): readonly Rect[] {
    const seen = new Set<number>();
    const out: Rect[] = [];
    for (const key of this.cellKeysFor(query)) {
      const bucket = this.cells.get(key);
      if (!bucket) continue;
      for (const item of bucket) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        out.push(item.rect);
      }
    }
    return out;
  }
}

export interface HomeRegistryOptions extends PlacementOptions {
  readonly cellSize?: number;
}

export class HomeRegistry {
  private readonly positions = new Map<number, HouseholdPosition>();
  private readonly rects: HomeRectIndex;
  private readonly footprint: { readonly w: number; readonly d: number };
  private readonly margin: number;
  private readonly opts: PlacementOptions;

  constructor(footprint: { readonly w: number; readonly d: number }, margin: number, opts: HomeRegistryOptions = {}) {
    this.footprint = footprint;
    this.margin = margin;
    this.opts = opts;
    this.rects = new HomeRectIndex(opts.cellSize);
  }

  positionsFor(layout: ReadonlyMap<number, HouseholdPosition>): ReadonlyMap<number, HouseholdPosition> {
    for (const id of this.positions.keys()) {
      if (!layout.has(id)) {
        this.positions.delete(id);
        this.rects.delete(id);
      }
    }
    for (const [id, freshAnchor] of layout) {
      if (this.positions.has(id)) continue;
      const { w, d } = this.footprint;
      const pos = findFreePlacement(freshAnchor, w, d, this.margin, this.rects, this.opts);
      this.positions.set(id, pos);
      this.rects.set(id, footprintRect(pos.x, pos.y, w, d, this.margin));
    }
    return this.positions;
  }

  get liveCount(): number {
    return this.rects.size;
  }
}
