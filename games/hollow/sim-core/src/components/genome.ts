export const BEHAVIOR_GENES = [
  "sociability",
  "risk",
  "aggression",
  "loyalty",
  "greed",
  "industriousness",
  "curiosity",
] as const;
export type BehaviorGene = (typeof BEHAVIOR_GENES)[number];

export const APTITUDE_SKILLS = ["food", "material"] as const;
export type AptitudeSkill = (typeof APTITUDE_SKILLS)[number];

export const GENE_MIN = 0;
export const GENE_MAX = 1;

export const APPEARANCE_HEIGHT_MIN = 0.85;
export const APPEARANCE_HEIGHT_MAX = 1.15;
export const APPEARANCE_BUILD_MIN = 0.85;
export const APPEARANCE_BUILD_MAX = 1.15;

export const SKIN_TONE_ROLES = ["skin", "skinMid", "skinLight", "skinDark", "skinDeep"] as const;
export type SkinToneRole = (typeof SKIN_TONE_ROLES)[number];

export const HAIR_TONE_ROLES = ["hairBlack", "hairBrown", "hairBlonde", "hairRed", "hairGrey"] as const;
export type HairToneRole = (typeof HAIR_TONE_ROLES)[number];

export interface Appearance {
  height: number;
  build: number;
  skinTone: SkinToneRole;
  hairTone: HairToneRole;
}

export interface Genome {
  behavior: Record<string, number>;
  aptitude: Record<string, number>;
  appearance: Appearance;
}
