import { NEED_MAX, WEALTH_PER_MATERIAL_UNIT } from "../economy";

export const SOCIAL_CANDIDATE_RADIUS_TILES = 6;

export const SURPLUS_MATERIAL_THRESHOLD = 5;
export const SURPLUS_FOOD_THRESHOLD = 5;

export const RIVAL_MATERIAL_SCALE = NEED_MAX / WEALTH_PER_MATERIAL_UNIT;

export const NEUTRAL_TRUST = 0.5;
export const LOW_TRUST_THRESHOLD = 0.3;
export const VERY_LOW_TRUST_THRESHOLD = 0.05;

export const SOCIAL_COOLDOWN_TICKS = 40;
export const CLOSE_TIE_TRUST_THRESHOLD = 0.75;

export const SOCIAL_ACTION_MIN_SCORE = 0.6;

export const STEAL_GREED_GATE = 0.6;
export const SABOTAGE_AGGRESSION_GATE = 0.6;
export const ATTACK_AGGRESSION_GATE = 0.99;
export const RUMOR_AGGRESSION_GATE = 0.8;
export const GIFT_LOYALTY_GATE = 0.45;
export const SHARE_LOYALTY_GATE = 0.45;
export const HELP_LABOR_SOCIABILITY_GATE = 0.45;
export const TEACH_CURIOSITY_GATE = 0.35;

export const STEAL_WEIGHTS = {
  needPressure: 0.35,
  greed: 0.25,
  aggression: 0.15,
  risk: 0.15,
  distrust: 0.1,
} as const;

export const SABOTAGE_WEIGHTS = {
  aggression: 0.45,
  distrust: 0.35,
  rivalry: 0.2,
} as const;

export const ATTACK_WEIGHTS = {
  aggression: 0.5,
  distrust: 0.5,
} as const;

export const RUMOR_WEIGHTS = {
  distrust: 0.5,
  lowSociability: 0.3,
  aggression: 0.2,
} as const;

export const GIFT_WEIGHTS = {
  ownSurplus: 0.3,
  loyalty: 0.3,
  sociability: 0.2,
  trust: 0.2,
} as const;

export const SHARE_WEIGHTS = {
  ownSurplus: 0.5,
  loyalty: 0.5,
} as const;

export const HELP_LABOR_WEIGHTS = {
  sociability: 0.3,
  loyalty: 0.25,
  poorer: 0.25,
  affinity: 0.2,
} as const;

export const TEACH_WEIGHTS = {
  curiosity: 0.35,
  sociability: 0.25,
  skillGap: 0.4,
} as const;

export const TRADE_WEIGHTS = {
  ownSurplus: 0.3,
  ownDeficit: 0.3,
  trust: 0.4,
} as const;
