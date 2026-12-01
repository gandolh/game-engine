import { rgbOf } from "@engine/core/render";
import { materialIndexMap, type Material, type Vec3 } from "@engine/core/render3d";
import { HOLLOW_PAL } from "../render/hollow-palette";
import { COMMUNITY_COLOR_ROLES, communityColorRole } from "./community-color";

export function toFloatRgb(hex: string): Vec3 {
  const [r, g, b] = rgbOf(hex);
  return [r / 255, g / 255, b / 255];
}

function mix(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const GRASS_RGB = toFloatRgb(HOLLOW_PAL.green);

const TERRITORY_TINT_MIX = 0.4;

const BASE_WORLD_MATERIAL_KEYS = [
  "grass",
  "wood",
  "woodDark",
  "roof",
  "window",
  "cropLeaf",
  "cropFruit",
  "rock",
  "hearthFire",
  "headstone",
  "corpseShroud",
] as const;

type BaseWorldMaterialKey = (typeof BASE_WORLD_MATERIAL_KEYS)[number];

export const TERRITORY_MATERIAL_KEYS: readonly string[] = COMMUNITY_COLOR_ROLES.map((role) => `territory.${role}`);

export const WORLD_MATERIAL_KEYS: readonly string[] = [...BASE_WORLD_MATERIAL_KEYS, ...TERRITORY_MATERIAL_KEYS];

const WORLD_MATERIALS: Readonly<Record<BaseWorldMaterialKey, Material>> = {
  grass: { color: GRASS_RGB },
  wood: { color: toFloatRgb(HOLLOW_PAL.wood) },
  woodDark: { color: toFloatRgb(HOLLOW_PAL.woodDark) },
  roof: { color: toFloatRgb(HOLLOW_PAL.rust) },
  window: { color: toFloatRgb(HOLLOW_PAL.gold), emissive: true },
  cropLeaf: { color: toFloatRgb(HOLLOW_PAL.greenMid) },
  cropFruit: { color: toFloatRgb(HOLLOW_PAL.salmon) },
  rock: { color: toFloatRgb(HOLLOW_PAL.slate) },
  hearthFire: { color: toFloatRgb(HOLLOW_PAL.orange), emissive: true },
  headstone: { color: toFloatRgb(HOLLOW_PAL.silver) },
  corpseShroud: { color: toFloatRgb(HOLLOW_PAL.cream) },
};

export function buildWorldMaterialList(): Material[] {
  const base = BASE_WORLD_MATERIAL_KEYS.map((k) => WORLD_MATERIALS[k]);
  const territory = COMMUNITY_COLOR_ROLES.map((_, slot): Material => {
    const [r, g, b] = territoryTintColor(slot);
    return { color: [r, g, b] };
  });
  return [...base, ...territory];
}

export const worldMaterialIndexOf: (key: string) => number = materialIndexMap(WORLD_MATERIAL_KEYS);

export const WHITE_TINT: readonly [number, number, number, number] = [1, 1, 1, 1];

export function territoryTintColor(communityId: number): readonly [number, number, number, number] {
  const role = communityColorRole(communityId);
  const [r, g, b] = mix(GRASS_RGB, toFloatRgb(HOLLOW_PAL[role]), TERRITORY_TINT_MIX);
  return [r, g, b, 1];
}

export function territoryMaterialKey(communityId: number): string {
  return `territory.${communityColorRole(communityId)}`;
}
