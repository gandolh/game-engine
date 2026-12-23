export {
  bootstrapMathquestSim,
  type MathquestSimOptions,
  type BootedMathquestSim,
  type MathquestEntity,
  type RunMode,
  type RestOption,
  type RunView,
  type GameSnapshot,
} from "./sim-bootstrap";

export { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, parseLocale, type Locale } from "./i18n";

export {
  describeUpgrade,
  offerUpgrades,
  xpForSolve,
  xpToNext,
  UPGRADES,
  ZERO_STATS,
  type StatBonuses,
  type UpgradeKind,
  type UpgradeOffer,
} from "./run/progression";

export { rollLoot, toItemView, foldItemBonus, type ItemView } from "./run/loot";
export type { CharmId, Item, LootTier } from "./run/item";
export { CHARM_ITEMS, FOURTH_DOUBLE_EVERY } from "./run/charms";
export {
  ALL_CLASSES,
  CLASS_RECORD_STORAGE_KEY,
  FRESH_CLASS_RECORD,
  mergeClassRecords,
  parseClassRecord,
  type ClassRecord,
} from "./run/classes";

export type {
  AnswerResponse,
  ChoiceProblem,
  CombatAction,
  CombatPhase,
  CombatSnapshot,
  CombatantView,
  EnemyResult,
  EnemySprite,
  EnemyView,
  Grade,
  IntentKind,
  MathTopic,
  PlayerResult,
  Problem,
  ProblemKind,
  ProblemView,
  TypedProblem,
} from "./combat/types";

export { createCombat, type Combat, type CombatOpts, type CombatResult } from "./combat/combat";

export {
  ATTACK_DAMAGE,
  DEFAULT_GRADE,
  GUARD_BLOCK,
  HEAL_AMOUNT,
  HEAVY_EXTRA,
  SHIELD_BLOCK,
  WARRIOR_MAX_HP,
} from "./combat/constants";

export { generateMap, zoneForRow, type NodeType, type MapNode, type RunMap, type Zone } from "./run/map";

export { ENEMY_ARCHETYPES, enemyFor, type EnemyArchetype, type EnemyKind } from "./run/enemies";

export { BOSS_GRADE, REST_HEAL } from "./run/constants";

export {
  LIFELINE_KINDS,
  STARTING_LIFELINES,
  NO_LIFELINES,
  type LifelineKind,
  type LifelineCharges,
} from "./run/lifelines";

export {
  BLUEPRINTS,
  ELITE_UNLOCK_TIER,
  EMPTY_MASTERY_STORE,
  MASTERY_STORAGE_KEY,
  MASTERY_STORE_VERSION,
  MASTERY_TIER_THRESHOLDS,
  blueprintItemsFor,
  foldTopicOutcomes,
  masteryPct,
  masteryTier,
  mergeMastery,
  overallMasteryTier,
  parseMasteryStore,
  type MasteryStore,
  type TopicMastery,
} from "./run/mastery";
