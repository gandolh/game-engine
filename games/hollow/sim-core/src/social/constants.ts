export const SOCIAL_VERB_KINDS: ReadonlySet<string> = new Set([
  "gift",
  "share",
  "help_labor",
  "teach",
  "trade",
  "steal",
  "sabotage",
  "rumor",
  "attack",
]);

export const SKILL_MATERIAL = "material";
export const SKILL_FOOD = "food";
export const SKILL_YIELD_BONUS = 0.5;
export const PRACTICE_RATE = 0.05;
export const TEACH_RATE = 0.25;

export const GIFT_TRUST_DELTA = 0.08;
export const HELP_TRUST_DELTA = 0.06;
export const TEACH_TRUST_DELTA = 0.05;
export const TRADE_TRUST_DELTA = 0.05;

export const STEAL_DETECTION_PROB = 0.5;
export const STEAL_DETECTED_TRUST_DELTA = 0.3;
export const STEAL_WITNESS_TRUST_DELTA = 0.15;

export const SABOTAGE_DETECTION_PROB = 0.5;
export const SABOTAGE_DETECTED_TRUST_DELTA = 0.3;
export const SABOTAGE_DESTROY_FRACTION = 0.5;
export const SABOTAGE_SKILL_PENALTY = 0.1;

export const RUMOR_TRUST_DELTA = 0.1;
export const RUMOR_CONNECTED_FACTOR = 0.5;
export const WITNESS_PROXIMITY_TILES = 4;

export const ATTACK_LETHALITY_PROB = 0.15;
export const ATTACK_TRUST_DELTA = 0.4;

export const TRADE_OFFER_TTL_TICKS = 1;
