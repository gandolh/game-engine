import { CITADEL_PAL as EDG } from "./citadel-palette";
import type { Ctx2D, DecorateFn, StaticRegion } from "@engine/core";
import { TerrainType, TILE_SIZE } from "@citadel/sim-core";
import { fbm3, valueNoise21 } from "@engine/core/render";
import type { TerrainGrid } from "@citadel/sim-core";
import { TERRAIN_COLORS } from "./quads";
import { visibleTileWindow } from "./render-window";
import type { TileWindow } from "./render-window";
import { ISO_HW, ISO_HH } from "./iso";
import type { IsoProjection } from "./iso";
import { landformHeight, hillshade, shadeBand } from "./hillshade";
import type { HeightSampler } from "./hillshade";

export function regionTiles(iso: IsoProjection, region: StaticRegion): TileWindow {
  return visibleTileWindow(
    iso,
    region.originX + region.width / 2,
    region.originY + region.height / 2,
    region.width,
    region.height,
    1,
    1,
  );
}

export function makeTerrainDecorate(iso: IsoProjection, grid: TerrainGrid): DecorateFn {
  const sampler = makeHeightSampler(grid);
  return (ctx: Ctx2D, _wpx: number, _hpx: number, region?: StaticRegion): void => {
    const w = region ? regionTiles(iso, region) : { minTx: 0, minTy: 0, maxTx: grid.width - 1, maxTy: grid.height - 1 };
    const minTx = Math.max(0, w.minTx);
    const minTy = Math.max(0, w.minTy);
    const maxTx = Math.min(grid.width - 1, w.maxTx);
    const maxTy = Math.min(grid.height - 1, w.maxTy);
    const rl = region ? region.originX : -Infinity;
    const rt = region ? region.originY : -Infinity;
    const rr = region ? region.originX + region.width : Infinity;
    const rb = region ? region.originY + region.height : Infinity;
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const c0 = iso.tileCenterToIso(tx, ty);
        if (c0.x + ISO_HW <= rl || c0.x - ISO_HW >= rr || c0.y + ISO_HH <= rt || c0.y - ISO_HH >= rb) continue;
        const t = grid.cells[ty * grid.width + tx] as TerrainType;
        const [top, right, bottom, left] = iso.tileDiamond(tx, ty) as [
          { x: number; y: number },
          { x: number; y: number },
          { x: number; y: number },
          { x: number; y: number },
        ];
        ctx.fillStyle = landformFill(sampler, t, tx, ty);
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(right.x, right.y);
        ctx.lineTo(bottom.x, bottom.y);
        ctx.lineTo(left.x, left.y);
        ctx.closePath();
        ctx.fill();
        for (const c of ditherClusters(sampler, tx, ty, t)) {
          const fx = (c.x + c.size / 2) / TILE_SIZE - 0.5;
          const fy = (c.y + c.size / 2) / TILE_SIZE - 0.5;
          const px = c0.x + fx * ISO_HW;
          const py = c0.y + fy * ISO_HH;
          ctx.fillStyle = c.hex;
          ctx.fillRect(Math.round(px), Math.round(py), c.size, c.size);
        }
      }
    }
  };
}

export function ditherHash(tx: number, ty: number, type: number): number {
  let h = (tx * 0x1f1f1f1f) ^ (ty * 0x8da6b343) ^ (type * 0xd2511f53);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

export { hash21, fbm3 } from "@engine/core/render";
export const valueNoise = valueNoise21;

export const ELEVATION_SCALE = 11;

export function elevationField(tx: number, ty: number): number {
  const v = fbm3(tx / ELEVATION_SCALE, ty / ELEVATION_SCALE);
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export interface DitherAccents {
  dark: string;
  light: string;
}

export const DITHER_ACCENTS: Record<TerrainType, DitherAccents> = {
  [TerrainType.Grass]: { dark: EDG.greenDark, light: EDG.green },
  [TerrainType.Water]: { dark: EDG.blue, light: EDG.cyan },
  [TerrainType.Forest]: { dark: EDG.teal, light: EDG.greenMid },
  [TerrainType.Stone]: { dark: EDG.navy, light: EDG.silver },
  [TerrainType.Rough]: { dark: EDG.woodDark, light: EDG.tan },
};

const FALLBACK_ACCENTS: DitherAccents = { dark: EDG.ink, light: EDG.white };

export function ditherAccents(type: TerrainType): DitherAccents {
  return DITHER_ACCENTS[type] ?? FALLBACK_ACCENTS;
}

export function makeHeightSampler(grid: TerrainGrid): HeightSampler {
  const cache = new Map<number, number>();
  return (tx: number, ty: number): number => {
    const cx = tx < 0 ? 0 : tx >= grid.width ? grid.width - 1 : tx;
    const cy = ty < 0 ? 0 : ty >= grid.height ? grid.height - 1 : ty;
    const key = cy * grid.width + cx;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const h = landformHeight(elevationField(cx, cy), grid.cells[key] as TerrainType);
    cache.set(key, h);
    return h;
  };
}

export function landformFill(sampler: HeightSampler, type: TerrainType, tx: number, ty: number): string {
  const base = TERRAIN_COLORS[type] ?? EDG.green;
  if (type === TerrainType.Water) return base;
  const acc = ditherAccents(type);
  const band = shadeBand(hillshade(sampler, tx, ty));
  if (band < 0) return acc.dark;
  if (band > 0) return acc.light;
  return base;
}

export interface DitherCluster {
  x: number;
  y: number;
  size: number;
  hex: string;
}

export const SPECK_SHADE_RANGE = 1;

export function speckLightBias(shade: number): number {
  const norm = 0.5 + shade / (SPECK_SHADE_RANGE * 2);
  return norm < 0 ? 0 : norm > 1 ? 1 : norm;
}

export function ditherClusters(sampler: HeightSampler, tx: number, ty: number, type: TerrainType): DitherCluster[] {
  const accents = ditherAccents(type);
  const h = ditherHash(tx, ty, type);
  const count = 1 + ((h & 0x7) === 0 ? 1 : 0) + ((h & 0x38) === 0 ? 1 : 0);
  const clusters: DitherCluster[] = [];
  const cells = TILE_SIZE / 4;
  const bias = speckLightBias(hillshade(sampler, tx, ty));
  const lightThreshold = Math.round(3 - bias * 3);
  for (let i = 0; i < count; i++) {
    const slice = (h >>> (i * 8)) & 0xff;
    const gx = slice & 0x3;
    const gy = (slice >>> 2) & 0x3;
    let size = 2 + ((slice >>> 4) & 0x1);
    const baseX = gx * cells;
    const baseY = gy * cells;
    size = Math.min(size, TILE_SIZE - baseX, TILE_SIZE - baseY);
    const light = ((slice >>> 5) & 0x3) >= lightThreshold;
    clusters.push({
      x: baseX,
      y: baseY,
      size,
      hex: light ? accents.light : accents.dark,
    });
  }
  return clusters;
}
