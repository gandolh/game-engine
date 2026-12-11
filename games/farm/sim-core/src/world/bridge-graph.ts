import type { Rng } from "@engine/core";
import type { Bounds, PlacedIsland } from "./island-placement";

export const BRIDGE_WIDTH = 2;

export type RoadRect = { minX: number; minY: number; maxX: number; maxY: number };

type Dir = "E" | "W" | "N" | "S";

interface Candidate {
  a: number;
  b: number;
  dir: Dir;
  gap: number;
  rect: RoadRect;
}

export interface BridgeGraphResult {
  roads: RoadRect[];
  edges: Array<[number, number]>;
}

function overlap(aLo: number, aHi: number, bLo: number, bHi: number, width: number): [number, number] | null {
  const lo = Math.max(aLo, bLo);
  const hi = Math.min(aHi, bHi);
  if (hi - lo + 1 < width) return null;
  return [lo, hi];
}

function candidatesFor(ai: number, bi: number, A: Bounds, B: Bounds): Candidate[] {
  const out: Candidate[] = [];

  if (A.maxX < B.minX) {
    const ov = overlap(A.minY, A.maxY, B.minY, B.maxY, BRIDGE_WIDTH);
    if (ov) {
      const gap = B.minX - A.maxX - 1;
      if (gap > 0) {
        const y0 = midStart(ov[0], ov[1], BRIDGE_WIDTH);
        out.push({
          a: ai,
          b: bi,
          dir: "E",
          gap,
          rect: { minX: A.maxX + 1, maxX: B.minX - 1, minY: y0, maxY: y0 + BRIDGE_WIDTH - 1 },
        });
      }
    }
  } else if (B.maxX < A.minX) {
    const ov = overlap(A.minY, A.maxY, B.minY, B.maxY, BRIDGE_WIDTH);
    if (ov) {
      const gap = A.minX - B.maxX - 1;
      if (gap > 0) {
        const y0 = midStart(ov[0], ov[1], BRIDGE_WIDTH);
        out.push({
          a: ai,
          b: bi,
          dir: "W",
          gap,
          rect: { minX: B.maxX + 1, maxX: A.minX - 1, minY: y0, maxY: y0 + BRIDGE_WIDTH - 1 },
        });
      }
    }
  }

  if (A.maxY < B.minY) {
    const ov = overlap(A.minX, A.maxX, B.minX, B.maxX, BRIDGE_WIDTH);
    if (ov) {
      const gap = B.minY - A.maxY - 1;
      if (gap > 0) {
        const x0 = midStart(ov[0], ov[1], BRIDGE_WIDTH);
        out.push({
          a: ai,
          b: bi,
          dir: "S",
          gap,
          rect: { minY: A.maxY + 1, maxY: B.minY - 1, minX: x0, maxX: x0 + BRIDGE_WIDTH - 1 },
        });
      }
    }
  } else if (B.maxY < A.minY) {
    const ov = overlap(A.minX, A.maxX, B.minX, B.maxX, BRIDGE_WIDTH);
    if (ov) {
      const gap = A.minY - B.maxY - 1;
      if (gap > 0) {
        const x0 = midStart(ov[0], ov[1], BRIDGE_WIDTH);
        out.push({
          a: ai,
          b: bi,
          dir: "N",
          gap,
          rect: { minY: B.maxY + 1, maxY: A.minY - 1, minX: x0, maxX: x0 + BRIDGE_WIDTH - 1 },
        });
      }
    }
  }

  return out;
}

function midStart(lo: number, hi: number, width: number): number {
  const mid = Math.floor((lo + hi) / 2);
  let start = mid - Math.floor(width / 2);
  if (start < lo) start = lo;
  if (start + width - 1 > hi) start = hi - width + 1;
  return start;
}

function rectsOverlap(a: RoadRect, b: RoadRect): boolean {
  return !(a.maxX < b.minX || b.maxX < a.minX || a.maxY < b.minY || b.maxY < a.minY);
}

function crossesIsland(rect: RoadRect, ai: number, bi: number, islands: readonly PlacedIsland[]): boolean {
  for (const [i, island] of islands.entries()) {
    if (i === ai || i === bi) continue;
    if (rectsOverlap(rect, island.bounds)) return true;
  }
  return false;
}

class UnionFind {
  private parent: number[];
  constructor(n: number) {
    this.parent = Array.from({ length: n }, (_, i) => i);
  }
  find(x: number): number {
    let r = x;
    for (let up = this.parent[r]; up !== undefined && up !== r; up = this.parent[r]) r = up;
    for (let nx = this.parent[x]; nx !== undefined && nx !== r; nx = this.parent[x]) {
      this.parent[x] = r;
      x = nx;
    }
    return r;
  }
  union(a: number, b: number): boolean {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return false;
    this.parent[Math.max(ra, rb)] = Math.min(ra, rb);
    return true;
  }
}

export function buildBridgeGraph(
  islands: readonly PlacedIsland[],
  rng: Rng,
  loopDelta: number,
): BridgeGraphResult | null {
  const n = islands.length;

  const cands: Candidate[] = [];
  for (const [i, a] of islands.entries()) {
    for (const [j, b] of islands.entries()) {
      if (j <= i) continue;
      for (const c of candidatesFor(i, j, a.bounds, b.bounds)) {
        if (!crossesIsland(c.rect, c.a, c.b, islands)) cands.push(c);
      }
    }
  }

  cands.sort((p, q) => p.gap - q.gap || p.a - q.a || p.b - q.b || (p.dir < q.dir ? -1 : p.dir > q.dir ? 1 : 0));

  const uf = new UnionFind(n);
  const kept: Candidate[] = [];
  const placedRects: RoadRect[] = [];
  const edges: Array<[number, number]> = [];
  let components = n;

  const wouldCrossBridge = (rect: RoadRect): boolean => placedRects.some((r) => rectsOverlap(rect, r));

  for (const c of cands) {
    if (uf.find(c.a) === uf.find(c.b)) continue;
    if (wouldCrossBridge(c.rect)) continue;
    uf.union(c.a, c.b);
    kept.push(c);
    placedRects.push(c.rect);
    edges.push([c.a, c.b]);
    components--;
  }

  if (components !== 1) return null;

  for (const c of cands) {
    if (kept.includes(c)) continue;
    if (rng.nextFloat() >= loopDelta) continue;
    if (wouldCrossBridge(c.rect)) continue;
    kept.push(c);
    placedRects.push(c.rect);
    edges.push([c.a, c.b]);
  }

  return { roads: placedRects, edges };
}

export function isConnected(n: number, edges: ReadonlyArray<[number, number]>): boolean {
  if (n === 0) return true;
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    adj[a]?.push(b);
    adj[b]?.push(a);
  }
  const seen = new Uint8Array(n);
  const stack = [0];
  seen[0] = 1;
  let count = 1;
  for (let x = stack.pop(); x !== undefined; x = stack.pop()) {
    for (const y of adj[x] ?? [])
      if (!seen[y]) {
        seen[y] = 1;
        count++;
        stack.push(y);
      }
  }
  return count === n;
}
