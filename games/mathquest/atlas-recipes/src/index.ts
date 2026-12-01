import { RECIPES } from "./assets/index";

export { RECIPES } from "./assets/index";
export { MATE_ROLES, CHAR_ROLE, SWATCH, type MateRole } from "./palette";
export type { PixelRecipe } from "./types";

export const COMBAT_ATLAS_ID = "combat";

const ANCHOR_X: Readonly<Record<string, number>> = {
  hero: 11,
  "enemy/dragon": 21,
  "enemy/balaur": 20,
  "enemy/strigoi": 16,
  "enemy/varcolac": 12,
  "enemy/capcaun": 16,
  "enemy/muma": 14,
};

const HEIGHT_UNITS: Readonly<Record<string, number>> = {
  hero: 29,
  "enemy/dragon": 23,
  "enemy/balaur": 24,
  "enemy/strigoi": 26,
  "enemy/varcolac": 24,
  "enemy/capcaun": 23,
  "enemy/muma": 32,
};

export interface CombatSprite {
  width: number;
  height: number;
  anchorX: number;
  units: number;
}

export const COMBAT_SPRITES: Readonly<Record<string, CombatSprite>> = Object.fromEntries(
  RECIPES.map((r) => [
    r.name,
    {
      width: r.width ?? r.size,
      height: r.height ?? r.size,
      anchorX: ANCHOR_X[r.name] ?? 0,
      units: HEIGHT_UNITS[r.name] ?? r.height ?? r.size,
    },
  ]),
);
