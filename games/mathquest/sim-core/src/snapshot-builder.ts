import { TOPICS_FOR_GRADE } from "./combat/generators";
import type { CombatSnapshot, Grade, MathTopic } from "./combat/types";
import type { ClassRecord } from "./run/classes";
import type { Locale } from "./i18n";
import type { RunMap } from "./run/map";
import { toItemView } from "./run/loot";
import type { Item } from "./run/item";
import type { LifelineCharges } from "./run/lifelines";
import {
  BLUEPRINTS,
  ELITE_UNLOCK_TIER,
  blueprintItemsFor,
  nextBlueprintUnlock,
  overallMasteryTier,
  type MasteryStore,
} from "./run/mastery";
import { describeUpgrade, xpToNext, type StatBonuses, type UpgradeKind } from "./run/progression";
import type { GameSnapshot, RunMode, RunView } from "./game-snapshot";

export interface SnapshotInputs {
  readonly mode: RunMode;
  readonly map: RunMap;
  readonly currentId: number | null;
  readonly reachableIds: readonly number[];
  readonly visitedIds: readonly number[];
  readonly warriorHp: number;
  readonly warriorMaxHp: number;
  readonly level: number;
  readonly xp: number;
  readonly stats: StatBonuses;
  readonly inventory: readonly Item[];
  readonly lifelines: LifelineCharges;
  readonly mastery: MasteryStore;
  readonly runStartMastery: MasteryStore;
  readonly lastFight: RunView["lastFight"];
  readonly locale: Locale;
  readonly combat: { snapshot(): CombatSnapshot } | null;
  readonly levelUpOffers: readonly UpgradeKind[] | null;
  readonly lootOffers: readonly Item[] | null;
  readonly restHeal: number;
  readonly classes: ClassRecord | null;
  readonly topClass: Grade;
}

/** The topics a run at `topClass` can ask: every class's topics up to it. */
function topicsUpTo(topClass: Grade): MathTopic[] {
  const grades: readonly Grade[] = [1, 2, 3, 4];
  const topics = new Set(grades.filter((g) => g <= topClass).flatMap((g) => TOPICS_FOR_GRADE[g]));
  return [...topics];
}

function buildUnlocks(i: SnapshotInputs): RunView["unlocks"] {
  const before = new Set(i.runStartMastery.blueprints);
  const fresh = i.mastery.blueprints.filter((id) => !before.has(id));
  return {
    blueprints: blueprintItemsFor(fresh).map((it) => toItemView(it, i.locale)),
    elites:
      overallMasteryTier(i.runStartMastery) < ELITE_UNLOCK_TIER && overallMasteryTier(i.mastery) >= ELITE_UNLOCK_TIER,
  };
}

function buildNextUnlock(i: SnapshotInputs): RunView["nextUnlock"] {
  const next = nextBlueprintUnlock(i.mastery, topicsUpTo(i.topClass));
  if (next === null) return null;
  return {
    topic: next.topic,
    correctLeft: next.correctLeft,
    item: toItemView(BLUEPRINTS[next.topic].item, i.locale),
  };
}

export function buildRunView(i: SnapshotInputs): RunView {
  return {
    map: i.map,
    currentId: i.currentId,
    reachableIds: i.reachableIds,
    visitedIds: i.visitedIds,
    warriorHp: i.warriorHp,
    warriorMaxHp: i.warriorMaxHp,
    level: i.level,
    xp: i.xp,
    xpToNext: xpToNext(i.level),
    stats: i.stats,
    inventory: i.inventory.map((it) => toItemView(it, i.locale)),
    lifelines: { ...i.lifelines },
    mastery: i.mastery,
    lastFight: i.lastFight,
    unlocks: buildUnlocks(i),
    nextUnlock: buildNextUnlock(i),
    classes: i.classes,
  };
}

export function buildGameSnapshot(i: SnapshotInputs): GameSnapshot {
  const run = buildRunView(i);
  switch (i.mode) {
    case "combat":
      if (i.combat === null) throw new Error("snapshot: combat mode without a fight");
      return { mode: "combat", run, combat: i.combat.snapshot() };
    case "level_up":
      if (i.levelUpOffers === null) throw new Error("snapshot: level_up mode without offers");
      return { mode: "level_up", run, offers: i.levelUpOffers.map((k) => describeUpgrade(k, i.locale)) };
    case "rest":
      return { mode: "rest", run, heal: i.restHeal };
    case "loot":
      if (i.lootOffers === null) throw new Error("snapshot: loot mode without offers");
      return { mode: "loot", run, offers: i.lootOffers.map((it) => toItemView(it, i.locale)) };
    case "choose_class":
      return { mode: "choose_class", run };
    case "map":
      return { mode: "map", run };
    case "run_won":
      return { mode: "run_won", run };
    case "run_lost":
      return { mode: "run_lost", run };
  }
}
