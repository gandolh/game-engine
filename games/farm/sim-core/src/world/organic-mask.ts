import type { RegionDef } from "./regions";
import type { Rng } from "@engine/core";

export const INSET = 1;

export const N_PASSES = 2;

export const LAND_PROBABILITY = 0.7;

const BORN_THRESHOLD = 5;
const SURVIVE_THRESHOLD = 2;

const MIN_LAND_FRAC = 0.5;
const MIN_LAND_ABS = 4;

export const MAX_ATTEMPTS = 20;

export interface OrganicMaskResult {
  mask: Uint8Array;
  organic: boolean;
}

export function buildOrganicMaskAttempt(
  region: RegionDef,
  core: ReadonlyArray<{ x: number; y: number }>,
  attemptRng: Rng,
): Uint8Array | null {
  const { minX, minY, maxX, maxY } = region.bounds;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const size = w * h;

  const idx = (x: number, y: number) => (y - minY) * w + (x - minX);

  let buf = new Uint8Array(size);
  const useInset = w > 2 * INSET + 1 && h > 2 * INSET + 1;
  if (useInset) {
    for (let ty = minY + INSET; ty <= maxY - INSET; ty++) {
      for (let tx = minX + INSET; tx <= maxX - INSET; tx++) {
        buf[idx(tx, ty)] = attemptRng.nextFloat() < LAND_PROBABILITY ? 1 : 0;
      }
    }
  } else {
    for (let i = 0; i < size; i++) {
      buf[i] = attemptRng.nextFloat() < LAND_PROBABILITY ? 1 : 0;
    }
  }

  const protectedIndices = new Uint8Array(size);
  for (const t of core) {
    if (t.x < minX || t.x > maxX || t.y < minY || t.y > maxY) continue;
    const i = idx(t.x, t.y);
    buf[i] = 1;
    protectedIndices[i] = 1;
  }

  for (let pass = 0; pass < N_PASSES; pass++) {
    const next = new Uint8Array(size);
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        let land = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = tx + dx;
            const ny = ty + dy;
            if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
            if (buf[idx(nx, ny)] === 1) land++;
          }
        }
        next[idx(tx, ty)] =
          buf[idx(tx, ty)] === 1 ? (land >= SURVIVE_THRESHOLD ? 1 : 0) : land >= BORN_THRESHOLD ? 1 : 0;
      }
    }
    for (let i = 0; i < size; i++) {
      if (protectedIndices[i] === 1) next[i] = 1;
    }
    buf = next;
  }

  const visited = new Uint8Array(size);
  const queue: number[] = [];
  let head = 0;

  for (const t of core) {
    if (t.x < minX || t.x > maxX || t.y < minY || t.y > maxY) continue;
    const i = idx(t.x, t.y);
    if (buf[i] === 1 && visited[i] === 0) {
      visited[i] = 1;
      queue.push(i);
    }
  }

  while (head < queue.length) {
    const ci = queue[head++]!;
    const cx = (ci % w) + minX;
    const cy = Math.floor(ci / w) + minY;
    const neighbours: [number, number][] = [
      [cx - 1, cy],
      [cx + 1, cy],
      [cx, cy - 1],
      [cx, cy + 1],
    ];
    for (const [nx, ny] of neighbours) {
      if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
      const ni = idx(nx, ny);
      if (buf[ni] === 1 && visited[ni] === 0) {
        visited[ni] = 1;
        queue.push(ni);
      }
    }
  }

  const mask = new Uint8Array(size);
  let landCount = 0;
  for (let i = 0; i < size; i++) {
    if (visited[i] === 1) {
      mask[i] = 1;
      landCount++;
    }
  }

  const minLand = Math.max(MIN_LAND_ABS, Math.floor(w * h * MIN_LAND_FRAC));

  for (const t of core) {
    if (t.x < minX || t.x > maxX || t.y < minY || t.y > maxY) continue;
    if (mask[idx(t.x, t.y)] !== 1) return null;
  }

  if (landCount < minLand) return null;

  return mask;
}

export function buildOrganicMask(
  region: RegionDef,
  core: ReadonlyArray<{ x: number; y: number }>,
  baseRng: Rng,
  forkBase: string,
): OrganicMaskResult {
  for (let n = 0; n < MAX_ATTEMPTS; n++) {
    const attemptRng = baseRng.fork(forkBase + ":attempt-" + n);
    const mask = buildOrganicMaskAttempt(region, core, attemptRng);
    if (mask !== null) return { mask, organic: true };
  }

  const { minX, minY, maxX, maxY } = region.bounds;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  return { mask: new Uint8Array(w * h).fill(1), organic: false };
}
