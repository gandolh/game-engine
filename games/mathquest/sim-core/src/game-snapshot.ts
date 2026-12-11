import type { CombatSnapshot, EnemyResult, MathTopic, PlayerResult } from "./combat/types";
import type { ClassRecord } from "./run/classes";
import type { LifelineCharges } from "./run/lifelines";
import type { ItemView } from "./run/loot";
import type { RunMap } from "./run/map";
import type { MasteryStore } from "./run/mastery";
import type { StatBonuses, UpgradeOffer } from "./run/progression";

export type RunMode = "choose_class" | "map" | "combat" | "level_up" | "rest" | "loot" | "run_won" | "run_lost";

export interface RunView {
  readonly map: RunMap;
  readonly currentId: number | null;
  readonly reachableIds: readonly number[];
  readonly visitedIds: readonly number[];
  readonly warriorHp: number;
  readonly warriorMaxHp: number;
  readonly level: number;
  readonly xp: number;
  readonly xpToNext: number;
  readonly stats: StatBonuses;
  readonly inventory: readonly ItemView[];
  readonly lifelines: LifelineCharges;
  readonly mastery: MasteryStore;
  readonly lastFight: { readonly lastPlayer: PlayerResult; readonly lastEnemy: EnemyResult } | null;
  readonly unlocks: { readonly blueprints: readonly ItemView[]; readonly elites: boolean };
  readonly nextUnlock: { readonly topic: MathTopic; readonly correctLeft: number; readonly item: ItemView } | null;
  /** The class record, or null when the sim runs the fixed ladder without one. */
  readonly classes: ClassRecord | null;
}

export type GameSnapshot =
  | { readonly mode: "choose_class"; readonly run: RunView }
  | { readonly mode: "map"; readonly run: RunView }
  | { readonly mode: "combat"; readonly run: RunView; readonly combat: CombatSnapshot }
  | { readonly mode: "level_up"; readonly run: RunView; readonly offers: readonly UpgradeOffer[] }
  | { readonly mode: "rest"; readonly run: RunView; readonly heal: number }
  | { readonly mode: "loot"; readonly run: RunView; readonly offers: readonly ItemView[] }
  | { readonly mode: "run_won"; readonly run: RunView }
  | { readonly mode: "run_lost"; readonly run: RunView };
