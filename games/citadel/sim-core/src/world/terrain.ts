import { createRng } from "@engine/core";
import type { Rng } from "@engine/core";

export const WORLD_WIDTH = 192;
export const WORLD_HEIGHT = 192;
export const TILE_SIZE = 16;

export const RESOURCE_DENSITY_REFERENCE_AREA = 96 * 96;

export const RESOURCE_MAX_DISTANCE = 70;

export const TerrainType = {
  Grass: 0,
  Water: 1,
  Forest: 2,
  Stone: 3,
  Rough: 4,
} as const;
export type TerrainType = (typeof TerrainType)[keyof typeof TerrainType];

export interface TerrainGrid {
  readonly cells: Uint8Array;
  readonly width: number;
  readonly height: number;
}

class SeededNoise {
  private readonly perm: Uint8Array;

  constructor(seed: number) {
    const rng = createRng(seed).fork("noise-perm");
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = rng.int(0, i + 1);
      const tmp = p[i] ?? 0;
      p[i] = p[j] ?? 0;
      p[j] = tmp;
    }
    this.perm = new Uint8Array(512);
    this.perm.set(p);
    this.perm.set(p, 256);
  }

  private _hash(i: number): number {
    return this.perm[i] ?? 0;
  }

  at(x: number, y: number): number {
    const xi = Math.floor(x) & 255;
    const yi = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = this._fade(xf);
    const v = this._fade(yf);

    const a = (this._hash(xi) + yi) & 255;
    const b = (this._hash(xi + 1) + yi) & 255;

    const aa = this._hash(a);
    const ab = this._hash(a + 1);
    const ba = this._hash(b);
    const bb = this._hash(b + 1);

    const lerp = (a: number, b: number, t: number) => a + t * (b - a);
    const grad = (h: number, gx: number, gy: number) => {
      const hm = h & 3;
      const gxr = hm < 2 ? gx : -gx;
      const gyr = hm === 0 || hm === 2 ? gy : -gy;
      return gxr + gyr;
    };

    const res = lerp(
      lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u),
      lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u),
      v,
    );
    return (res + 1) * 0.5;
  }

  fbm(x: number, y: number, octaves: number, lacunarity: number, gain: number): number {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let max = 0;
    for (let i = 0; i < octaves; i++) {
      val += this.at(x * freq, y * freq) * amp;
      max += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return val / max;
  }

  private _fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
}

export interface RiverParams {
  readonly centerX: number;
  readonly amplitude: number;
  readonly freq: number;
  readonly width: number;
}

export function riverParams(seed: number, w: number = WORLD_WIDTH): RiverParams {
  const rng = createRng(seed).fork("terrain-gen");
  const centerX = rng.range(w * 0.3, w * 0.7);
  const amplitude = rng.range(4, 12);
  const freq = rng.range(0.03, 0.07);
  const width = rng.range(3, 6);
  return { centerX, amplitude, freq, width };
}

export function riverColAtRow(seed: number, ty: number, w: number = WORLD_WIDTH, h: number = WORLD_HEIGHT): number {
  const { centerX, amplitude, freq } = riverParams(seed, w);
  const base = centerX + Math.sin(ty * freq) * amplitude;

  const [topMouth, bottomMouth] = edgeWaterColumns(seed, w, h);

  const band = 6;

  if (ty <= band) {
    const w = 0.5 * (1 + Math.cos((ty / band) * Math.PI));
    return base + (topMouth - base) * w;
  }
  if (ty >= h - 1 - band) {
    const d = h - 1 - ty;
    const w = 0.5 * (1 + Math.cos((d / band) * Math.PI));
    return base + (bottomMouth - base) * w;
  }
  return base;
}

export function edgeWaterColumns(
  seed: number,
  w: number = WORLD_WIDTH,
  h: number = WORLD_HEIGHT,
): readonly [number, number] {
  const { centerX, amplitude, freq, width } = riverParams(seed, w);
  const margin = Math.ceil(width) + 1;
  const lo = margin;
  const hi = w - 1 - margin;
  const clamp = (v: number) => Math.max(lo, Math.min(hi, v));
  const top = clamp(Math.round(centerX + Math.sin(0 * freq) * amplitude));
  const bottom = clamp(Math.round(centerX + Math.sin((h - 1) * freq) * amplitude));
  return [top, bottom];
}

interface ResourceBlob {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
}

function placeBlobs(rng: Rng, count: number, minR: number, maxR: number, w: number, h: number): ResourceBlob[] {
  const margin = 4;
  const blobs: ResourceBlob[] = [];
  for (let i = 0; i < count; i++) {
    const cx = rng.range(margin, w - margin);
    const cy = rng.range(margin, h - margin);
    const radius = rng.range(minR, maxR);
    blobs.push({ cx, cy, radius });
  }
  return blobs;
}

export function generateTerrain(seed: number, width: number = WORLD_WIDTH, height: number = WORLD_HEIGHT): TerrainGrid {
  const cells = new Uint8Array(width * height);

  const waterNoise = new SeededNoise((seed ^ 0xcafebabe) >>> 0);
  const forestNoise = new SeededNoise((seed ^ 0x12345678) >>> 0);
  const stoneNoise = new SeededNoise((seed ^ 0xabcdef01) >>> 0);
  const roughNoise = new SeededNoise((seed ^ 0x0f0f0f0f) >>> 0);

  const rng = createRng(seed).fork("terrain-gen");
  rng.range(width * 0.3, width * 0.7);
  rng.range(4, 12);
  rng.range(0.03, 0.07);
  const riverWidth = rng.range(3, 6);

  const lakeCX = rng.range(10, width - 10);
  const lakeCY = rng.range(10, height - 10);
  const lakeR = rng.range(5, 10);

  const clusterRng = createRng(seed).fork("resource-clusters");
  const areaScale = (width * height) / RESOURCE_DENSITY_REFERENCE_AREA;
  const forestCount = Math.max(3, Math.round(5 * areaScale));
  const stoneCount = Math.max(2, Math.round(3 * areaScale));
  const forestBlobs = placeBlobs(clusterRng, forestCount, 5, 9, width, height);
  const stoneBlobs = placeBlobs(clusterRng, stoneCount, 3, 6, width, height);

  for (let ty = 0; ty < height; ty++) {
    const riverX = riverColAtRow(seed, ty, width, height);

    for (let tx = 0; tx < width; tx++) {
      const idx = ty * width + tx;

      const nx = tx / width;
      const ny = ty / height;

      const distToRiver = Math.abs(tx - riverX);
      const inRiver = distToRiver < riverWidth;

      const dLake = Math.hypot(tx - lakeCX, ty - lakeCY);
      const inLake = dLake < lakeR;

      const wNoise = waterNoise.fbm(nx * 6, ny * 6, 3, 2, 0.5);
      const inWaterNoise = wNoise > 0.72 && (inRiver || inLake);

      if (inRiver || inLake || inWaterNoise) {
        cells[idx] = TerrainType.Water;
        continue;
      }

      const fEdge = forestNoise.fbm(nx * 8, ny * 8, 3, 2.1, 0.5);
      let isForest = false;
      for (const b of forestBlobs) {
        const d = Math.hypot(tx - b.cx, ty - b.cy);
        const effR = b.radius + (fEdge - 0.5) * 3;
        if (d < effR) {
          isForest = true;
          break;
        }
      }
      if (isForest) {
        cells[idx] = TerrainType.Forest;
        continue;
      }

      const sEdge = stoneNoise.fbm(nx * 10, ny * 10, 2, 2, 0.5);
      let isStone = false;
      for (const b of stoneBlobs) {
        const d = Math.hypot(tx - b.cx, ty - b.cy);
        const effR = b.radius + (sEdge - 0.5) * 3;
        if (d < effR) {
          isStone = true;
          break;
        }
      }
      if (isStone) {
        cells[idx] = TerrainType.Stone;
        continue;
      }

      const rNoise = roughNoise.fbm(nx * 4, ny * 4, 2, 2, 0.5);
      if (rNoise > 0.7) {
        cells[idx] = TerrainType.Rough;
        continue;
      }

      cells[idx] = TerrainType.Grass;
    }
  }

  repairSolvability(cells, width, height);

  return { cells, width, height };
}

export const CORE_BOX_W = 12;
export const CORE_BOX_H = 6;

function cellBuildable(cells: Uint8Array, width: number, height: number, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= width || ty >= height) return false;
  const t = cells[ty * width + tx];
  return t !== TerrainType.Water && t !== TerrainType.Rough;
}

function coreBoxFits(cells: Uint8Array, width: number, height: number, ax: number, ay: number): boolean {
  if (ax < 0 || ay < 0 || ax + CORE_BOX_W > width || ay + CORE_BOX_H > height) return false;
  for (let dy = 0; dy < CORE_BOX_H; dy++) {
    for (let dx = 0; dx < CORE_BOX_W; dx++) {
      if (!cellBuildable(cells, width, height, ax + dx, ay + dy)) return false;
    }
  }
  return true;
}

export function coreBoxCenter(width: number, height: number): { cx: number; cy: number } {
  return {
    cx: Math.floor((width - CORE_BOX_W) / 2),
    cy: Math.floor((height - CORE_BOX_H) / 2),
  };
}

export function findCoreBox(cells: Uint8Array, width: number, height: number): { x: number; y: number } | null {
  const { cx, cy } = coreBoxCenter(width, height);
  const maxRadius = Math.max(width, height);
  for (let r = 0; r <= maxRadius; r++) {
    for (let ay = cy - r; ay <= cy + r; ay++) {
      for (let ax = cx - r; ax <= cx + r; ax++) {
        const onRing = ax === cx - r || ax === cx + r || ay === cy - r || ay === cy + r;
        if (!onRing) continue;
        if (coreBoxFits(cells, width, height, ax, ay)) return { x: ax, y: ay };
      }
    }
  }
  return null;
}

export function repairSolvability(cells: Uint8Array, width: number, height: number): void {
  let anchor = findCoreBox(cells, width, height);

  if (anchor === null) {
    const { cx: carveAx, cy: carveAy } = coreBoxCenter(width, height);
    for (let dy = 0; dy < CORE_BOX_H; dy++) {
      for (let dx = 0; dx < CORE_BOX_W; dx++) {
        const idx = (carveAy + dy) * width + (carveAx + dx);
        if (cells[idx] === TerrainType.Rough) cells[idx] = TerrainType.Grass;
      }
    }
    for (let dy = 0; dy < CORE_BOX_H; dy++) {
      for (let dx = 0; dx < CORE_BOX_W; dx++) {
        const idx = (carveAy + dy) * width + (carveAx + dx);
        if (cells[idx] === TerrainType.Water) cells[idx] = TerrainType.Grass;
      }
    }
    anchor = { x: carveAx, y: carveAy };
  }

  const coreX = anchor.x + Math.floor(CORE_BOX_W / 2);
  const coreY = anchor.y + Math.floor(CORE_BOX_H / 2);
  const coreIdx = coreY * width + coreX;

  const dist = new Int32Array(width * height).fill(-1);
  {
    dist[coreIdx] = 0;
    let frontier: number[] = [coreIdx];
    let steps = 0;
    while (frontier.length > 0) {
      steps++;
      const next: number[] = [];
      for (const idx of frontier) {
        const x = idx % width;
        const y = (idx - x) / width;
        const neighbors: Array<[number, number]> = [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ];
        for (const [nxx, nyy] of neighbors) {
          if (nxx < 0 || nyy < 0 || nxx >= width || nyy >= height) continue;
          const nIdx = nyy * width + nxx;
          if (dist[nIdx] !== -1) continue;
          const t = cells[nIdx];
          if (t === TerrainType.Water || t === TerrainType.Rough) continue;
          dist[nIdx] = steps;
          next.push(nIdx);
        }
      }
      frontier = next;
    }
  }

  const isReachable = (idx: number): boolean => (dist[idx] ?? -1) >= 0;

  const hasReachableWithin = (type: TerrainType): boolean => {
    for (let i = 0; i < cells.length; i++) {
      const d = dist[i] ?? -1;
      if (cells[i] === type && d >= 0 && d <= RESOURCE_MAX_DISTANCE) return true;
    }
    return false;
  };

  const ensureResource = (type: TerrainType): void => {
    if (hasReachableWithin(type)) return;

    const inCoreBox = (x: number, y: number): boolean =>
      x >= anchor.x && x < anchor.x + CORE_BOX_W && y >= anchor.y && y < anchor.y + CORE_BOX_H;

    const visited = new Uint8Array(width * height);
    let queue: number[] = [coreIdx];
    visited[coreIdx] = 1;
    let target = -1;
    while (queue.length > 0 && target === -1) {
      const next: number[] = [];
      for (const idx of queue) {
        const x = idx % width;
        const y = (idx - x) / width;
        if (cells[idx] === TerrainType.Grass && !inCoreBox(x, y)) {
          target = idx;
          break;
        }
        const neighbors: Array<[number, number]> = [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ];
        for (const [nxx, nyy] of neighbors) {
          if (nxx < 0 || nyy < 0 || nxx >= width || nyy >= height) continue;
          const nIdx = nyy * width + nxx;
          if (visited[nIdx]) continue;
          const t = cells[nIdx];
          if (t === TerrainType.Water || t === TerrainType.Rough) continue;
          visited[nIdx] = 1;
          next.push(nIdx);
        }
      }
      queue = next;
    }

    if (target === -1) {
      for (let i = 0; i < cells.length && target === -1; i++) {
        if (!isReachable(i)) continue;
        const x = i % width;
        const y = (i - x) / width;
        if (inCoreBox(x, y)) continue;
        target = i;
      }
    }
    if (target === -1) target = anchor.y * width + anchor.x;

    const tx0 = target % width;
    const ty0 = (target - tx0) / width;
    cells[target] = type;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = tx0 + dx;
        const y = ty0 + dy;
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const idx = y * width + x;
        if (idx === target) continue;
        if (inCoreBox(x, y)) continue;
        if (cells[idx] === TerrainType.Grass && isReachable(idx)) cells[idx] = type;
      }
    }
  };

  ensureResource(TerrainType.Forest);
  ensureResource(TerrainType.Stone);
}

export function isWalkable(grid: TerrainGrid, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= grid.width || ty >= grid.height) return false;
  const t = grid.cells[ty * grid.width + tx];
  return t !== TerrainType.Water && t !== TerrainType.Rough;
}
