import type { CombatSnapshot } from "./combat/types";
import type { Locale } from "./i18n";
import type { RunMap } from "./run/map";
import { toItemView, type Item } from "./run/loot";
import type { LifelineCharges } from "./run/lifelines";
import type { MasteryStore } from "./run/mastery";
import { describeUpgrade, xpToNext, type StatBonuses, type UpgradeKind } from "./run/progression";
import type { GameSnapshot, RunMode, RunView } from "./sim-bootstrap";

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
  readonly lastFight: RunView["lastFight"];
  readonly locale: Locale;
  readonly combat: { snapshot(): CombatSnapshot } | null;
  readonly levelUpOffers: readonly UpgradeKind[] | null;
  readonly lootOffers: readonly Item[] | null;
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
  };
}

export function buildGameSnapshot(i: SnapshotInputs): GameSnapshot {
  const run = buildRunView(i);
  switch (i.mode) {
    case "combat":
      return { mode: "combat", run, combat: i.combat!.snapshot() };
    case "level_up":
      return { mode: "level_up", run, offers: i.levelUpOffers!.map((k) => describeUpgrade(k, i.locale)) };
    case "loot":
      return { mode: "loot", run, offers: i.lootOffers!.map((it) => toItemView(it, i.locale)) };
    case "map":
      return { mode: "map", run };
    case "run_won":
      return { mode: "run_won", run };
    case "run_lost":
      return { mode: "run_lost", run };
  }
}
