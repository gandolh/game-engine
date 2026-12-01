import { hillshadeFrom } from "@engine/core/render";
import { TerrainType } from "@citadel/sim-core";

export const TERRAIN_RELIEF: Record<TerrainType, number> = {
  [TerrainType.Water]: 0.1,
  [TerrainType.Rough]: 0.35,
  [TerrainType.Grass]: 0.5,
  [TerrainType.Forest]: 0.62,
  [TerrainType.Stone]: 0.85,
};

export function terrainRelief(type: TerrainType): number {
  return TERRAIN_RELIEF[type] ?? 0.5;
}

export const KIND_WEIGHT = 0.6;
export const NOISE_WEIGHT = 0.4;

export function landformHeight(baseNoise: number, type: TerrainType): number {
  const h = KIND_WEIGHT * terrainRelief(type) + NOISE_WEIGHT * baseNoise;
  return h < 0 ? 0 : h > 1 ? 1 : h;
}

export type HeightSampler = (tx: number, ty: number) => number;

export const SLOPE_GAIN = 1.3;

export const HEIGHT_GAIN = 0.5;

export function hillshade(sample: HeightSampler, tx: number, ty: number): number {
  return hillshadeFrom(sample, tx, ty, { slope: SLOPE_GAIN, height: HEIGHT_GAIN });
}

export type ShadeBand = -1 | 0 | 1;

export const SHADE_BAND_THRESHOLD = 0.14;

export function shadeBand(shade: number, threshold: number = SHADE_BAND_THRESHOLD): ShadeBand {
  if (shade > threshold) return 1;
  if (shade < -threshold) return -1;
  return 0;
}
