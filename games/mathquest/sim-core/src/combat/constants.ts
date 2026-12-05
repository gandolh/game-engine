import type { Grade } from "./types";

export const WARRIOR_MAX_HP = 30;

export const ATTACK_DAMAGE = 8;

export const HEAL_AMOUNT = 8;

export const SHIELD_BLOCK = 8;

/** A heavy hit is a strike's roll plus this. */
export const HEAVY_EXTRA = 6;

/** The block a creature raises on a guard turn; it lasts until the creature's next turn starts. */
export const GUARD_BLOCK = 6;

export const DEFAULT_GRADE: Grade = 1;

export interface OperandRange {
  readonly min: number;
  readonly max: number;
}

export const ADD_SUB_RANGE: Record<Grade, OperandRange> = {
  1: { min: 1, max: 10 },
  2: { min: 1, max: 100 },
  3: { min: 10, max: 999 },
  4: { min: 100, max: 4999 },
};

export const ADDITION_ANSWER_MAX = 9999;

export const MULT_G2_MIN = 1;
export const MULT_G2_MAX = 10;

export const MULT_G3_TENS_MIN = 10;
export const MULT_G3_TENS_MAX = 99;
export const MULT_G3_ONES_MIN = 1;
export const MULT_G3_ONES_MAX = 9;

export const MULT_G4_MIN = 10;
export const MULT_G4_MAX = 99;
