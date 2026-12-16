import type { RegionDef } from "./region-types";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./world-dims";

export interface TileRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface RegionGrid {
  regionIndexPlusOne: Uint16Array;
  walkable: Uint8Array;
}

export function inBounds(x: number, y: number, bounds: TileRect): boolean {
  return x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY;
}

export function regionMaskAt(region: RegionDef, x: number, y: number): boolean {
  if (!inBounds(x, y, region.bounds)) return false;
  if (region.mask === undefined) return true;
  const { minX, minY, maxX } = region.bounds;
  const w = maxX - minX + 1;
  return region.mask[(y - minY) * w + (x - minX)] === 1;
}

export function gridCell(x: number, y: number): number {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < WORLD_WIDTH && y < WORLD_HEIGHT
    ? y * WORLD_WIDTH + x
    : -1;
}

function forEachCellIn(rect: TileRect, fn: (x: number, y: number, cell: number) => void): void {
  const x0 = Math.max(0, rect.minX);
  const x1 = Math.min(WORLD_WIDTH - 1, rect.maxX);
  const y0 = Math.max(0, rect.minY);
  const y1 = Math.min(WORLD_HEIGHT - 1, rect.maxY);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) fn(x, y, y * WORLD_WIDTH + x);
  }
}

export function buildRegionGrid(regions: readonly RegionDef[], roads: readonly TileRect[]): RegionGrid {
  const regionIndexPlusOne = new Uint16Array(WORLD_WIDTH * WORLD_HEIGHT);
  const walkable = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);
  regions.forEach((region, index) => {
    forEachCellIn(region.bounds, (x, y, cell) => {
      if (regionIndexPlusOne[cell] === 0 && regionMaskAt(region, x, y)) {
        regionIndexPlusOne[cell] = index + 1;
        walkable[cell] = 1;
      }
    });
  });
  for (const road of roads) {
    forEachCellIn(road, (_x, _y, cell) => {
      walkable[cell] = 1;
    });
  }
  return { regionIndexPlusOne, walkable };
}
