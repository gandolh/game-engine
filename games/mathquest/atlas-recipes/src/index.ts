/**
 * MateQuest's combat creatures as pixel recipes (corpus brief 12): Făt-Frumos and the six enemies, redrawn
 * as 32 px pixel art on 2026-11-28 (corpus brief 14). The cook turns them
 * into the `combat` sheet; the client draws each frame at a whole-number scale.
 */
import { RECIPES } from "./assets/index";

export { RECIPES } from "./assets/index";
export { MATE_ROLES, CHAR_ROLE, SWATCH, type MateRole } from "./palette";
export type { PixelRecipe } from "./types";

/** The atlas sheet the creatures are cooked onto. */
export const COMBAT_ATLAS_ID = "combat";

/** The column each creature's centre line falls on: between its feet. */
const ANCHOR_X: Readonly<Record<string, number>> = {
  hero: 11,
  "enemy/dragon": 21,
  "enemy/balaur": 20,
  "enemy/strigoi": 16,
  "enemy/varcolac": 12,
  "enemy/capcaun": 16,
  "enemy/muma": 14,
};

/**
 * Each creature's height in scene units: the height its first drawing had, one pixel per unit. The 32 px art draws
 * at the largest whole scale that keeps it within this height, so a finer drawing stands as tall on screen.
 */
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
  /** The column of the creature's centre line; its feet are on the bottom row. */
  anchorX: number;
  /** Its height in scene units (`HEIGHT_UNITS`). */
  units: number;
}

/** Each frame's size and anchor, for drawing it centred on its platform. */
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
