import { World, Scheduler, createRng, type Rng, type System, type SimContext } from "@engine/core";
import { createCombat, type Combat } from "./combat/combat";
import { WARRIOR_MAX_HP } from "./combat/constants";
import type {
  AnswerResponse,
  CombatAction,
  CombatSnapshot,
  EnemyResult,
  Grade,
  MathTopic,
  PlayerResult,
} from "./combat/types";
import { DEFAULT_LOCALE, type Locale } from "./i18n";
import { buildGameSnapshot } from "./snapshot-builder";
import { BOSS_GRADE, enemyFor } from "./run/enemies";
import { EMPTY_MAP, generateMap, type MapNode, type NodeType, type RunMap } from "./run/map";
import { REST_HEAL } from "./run/constants";
import { rollLoot, foldItemBonus, type Item, type ItemView, type LootTier } from "./run/loot";
import { STARTING_LIFELINES, type LifelineCharges, type LifelineKind } from "./run/lifelines";
import { charmsIn, FRESH_CHARM_STATE, type CharmState } from "./run/charms";
import { isClass, markClassWon, type ClassRecord } from "./run/classes";
import {
  blueprintItemsFor,
  foldTopicOutcomes,
  overallMasteryTier,
  ELITE_UNLOCK_TIER,
  EMPTY_MASTERY_STORE,
  type MasteryStore,
} from "./run/mastery";
import {
  offerUpgrades,
  xpToNext,
  UPGRADES,
  ZERO_STATS,
  type StatBonuses,
  type UpgradeKind,
  type UpgradeOffer,
} from "./run/progression";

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
  MathTopic,
  PlayerResult,
  Problem,
  ProblemKind,
  ProblemView,
  TypedProblem,
} from "./combat/types";
export type { EnemyArchetype, EnemyKind } from "./run/enemies";
export type { MapNode, NodeType, RunMap, Zone } from "./run/map";
export type { Item, ItemView, LootTier } from "./run/loot";
export type { LifelineCharges, LifelineKind } from "./run/lifelines";
export type { MasteryStore, TopicMastery } from "./run/mastery";
export { MASTERY_STORAGE_KEY, parseMasteryStore, EMPTY_MASTERY_STORE } from "./run/mastery";
export type { StatBonuses, UpgradeKind, UpgradeOffer } from "./run/progression";
export type { Locale } from "./i18n";
export type { ClassRecord } from "./run/classes";
export { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, parseLocale } from "./i18n";

export interface MathquestEntity {
  id?: number;
  [key: string]: unknown;
}

export interface MathquestSimOptions {
  seed: number;
  mastery?: MasteryStore;
  locale?: Locale;
  /**
   * The player's class record. With one, each run starts on `choose_class`; without, the sim boots straight onto the
   * fixed ladder (class IV), as before brief 45.
   */
  classes?: ClassRecord;
}

export type RunMode = "choose_class" | "map" | "combat" | "level_up" | "rest" | "loot" | "run_won" | "run_lost";

export type RestOption = "heal" | "train";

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

export interface BootedMathquestSim {
  world: World<MathquestEntity>;
  scheduler: Scheduler;
  rng: Rng;
  step(): void;
  getSnapshot(): GameSnapshot;
  chooseClass(cls: Grade): void;
  chooseNode(id: number): void;
  chooseAction(action: CombatAction): void;
  submitAnswer(response: AnswerResponse): void;
  acknowledgeTeach(): void;
  chooseLevelUp(index: number): void;
  chooseRest(option: RestOption): void;
  chooseLoot(index: number): void;
  useLifeline(kind: LifelineKind): void;
  newRun(): void;
}

class NoopSystem implements System {
  readonly name = "NoopSystem";
  run(_ctx: SimContext): void {
    // Run/combat state changes ONLY inside chooseNode/chooseAction/submitAnswer/
    // acknowledgeTeach/newRun — never here.
  }
}

function tierForNodeType(type: NodeType): LootTier {
  if (type === "rest") throw new Error("tierForNodeType: a 'rest' node never wins a fight");
  return type;
}

export function bootstrapMathquestSim(opts: MathquestSimOptions): BootedMathquestSim {
  const rng = createRng(opts.seed);
  const world = new World<MathquestEntity>();

  const scheduler = new Scheduler();
  scheduler.stage("TICK").add(new NoopSystem());

  let masteryStore: MasteryStore = opts.mastery ?? EMPTY_MASTERY_STORE;
  let runStartMastery: MasteryStore = masteryStore;

  const locale: Locale = opts.locale ?? DEFAULT_LOCALE;

  let runCount = 0;
  let classes: ClassRecord | null = opts.classes ?? null;
  let topClass: Grade = BOSS_GRADE;

  /** The run's map, from the same fork labels with or without a class pick: `map`, then `run:N`. */
  function drawMap(): RunMap {
    return generateMap(rng.fork(runCount === 0 ? "map" : `run:${runCount}`), {
      eliteUnlocked: overallMasteryTier(masteryStore) >= ELITE_UNLOCK_TIER,
      topClass,
    });
  }

  let map: RunMap = classes === null ? drawMap() : EMPTY_MAP;
  let currentId: number | null = null;
  let reachableIds: readonly number[] = map.startIds;
  let visitedIds: readonly number[] = [];
  let mode: RunMode = classes === null ? "map" : "choose_class";
  let combat: Combat | null = null;
  let frameCount = 0;

  let level = 1;
  let xp = 0;
  let stats: StatBonuses = ZERO_STATS;
  let inventory: Item[] = [];
  let lifelines: LifelineCharges = { ...STARTING_LIFELINES };
  let charmState: CharmState = FRESH_CHARM_STATE;
  let pendingLevelUps = 0;
  let levelUpOffers: UpgradeKind[] | null = null;
  let lootOffers: Item[] | null = null;
  let pendingWinNode: MapNode | null = null;
  let winLootResolved = false;
  let lastFight: RunView["lastFight"] = null;
  let restNode: MapNode | null = null;

  function maxHp(): number {
    return WARRIOR_MAX_HP + stats.maxHp;
  }

  let warriorHp = maxHp();

  function nodeById(id: number): MapNode | undefined {
    return map.nodes.find((n) => n.id === id);
  }

  function chooseClass(cls: Grade): void {
    if (mode !== "choose_class" || classes === null || !isClass(cls)) return;
    classes = { ...classes, last: cls };
    topClass = cls;
    map = drawMap();
    reachableIds = map.startIds;
    mode = "map";
  }

  function chooseNode(id: number): void {
    if (mode !== "map") return;
    if (!reachableIds.includes(id)) return;
    const node = nodeById(id);
    if (node === undefined) return;
    lastFight = null;

    if (node.type === "rest") {
      restNode = node;
      mode = "rest";
      return;
    }

    currentId = id;
    combat = createCombat({
      rng: rng.fork(`node:${id}`),
      grade: node.grade,
      warriorHp,
      warriorMaxHp: maxHp(),
      enemy: enemyFor(node.type, node.zone, locale),
      mods: stats,
      locale,
      charms: charmsIn(inventory),
      charmState,
    });
    mode = "combat";
  }

  function proceed(): void {
    if (pendingLevelUps > 0) {
      mode = "level_up";
      levelUpOffers = offerUpgrades(rng.fork("levelup"));
      return;
    }
    if (pendingWinNode !== null && pendingWinNode.type === "boss") {
      pendingWinNode = null;
      if (classes !== null) classes = markClassWon(classes, topClass);
      mode = "run_won";
      return;
    }
    if (pendingWinNode !== null && !winLootResolved) {
      mode = "loot";
      lootOffers = rollLoot(
        rng.fork("loot"),
        tierForNodeType(pendingWinNode.type),
        blueprintItemsFor(masteryStore.blueprints),
        charmsIn(inventory),
      );
      return;
    }
    if (pendingWinNode !== null) {
      visitedIds = [...visitedIds, pendingWinNode.id];
      reachableIds = pendingWinNode.next;
      pendingWinNode = null;
    }
    mode = "map";
  }

  function resolveCombatIfOver(): void {
    if (combat === null || currentId === null) return;
    const result = combat.result();
    if (result === null) return;

    warriorHp = result.warriorHp;
    charmState = result.charmState;
    const node = nodeById(currentId);
    const final = combat.snapshot();
    lastFight = { lastPlayer: final.lastPlayer, lastEnemy: final.lastEnemy };
    combat = null;
    currentId = null;

    masteryStore = foldTopicOutcomes(masteryStore, result.topicOutcomes);

    if (result.outcome === "lost") {
      mode = "run_lost";
      return;
    }

    xp += result.xpEarned;
    while (xp >= xpToNext(level)) {
      xp -= xpToNext(level);
      level += 1;
      pendingLevelUps += 1;
    }
    pendingWinNode = node ?? null;
    winLootResolved = false;
    proceed();
  }

  function chooseAction(action: CombatAction): void {
    if (mode !== "combat" || combat === null) return;
    combat.chooseAction(action);
    resolveCombatIfOver();
  }

  function submitAnswer(response: AnswerResponse): void {
    if (mode !== "combat" || combat === null) return;
    combat.submitAnswer(response);
    resolveCombatIfOver();
  }

  function acknowledgeTeach(): void {
    if (mode !== "combat" || combat === null) return;
    combat.acknowledgeTeach();
    resolveCombatIfOver();
  }

  function useLifeline(kind: LifelineKind): void {
    if (mode !== "combat" || combat === null) return;
    if (lifelines[kind] <= 0) return;
    const applied = combat.useLifeline(kind);
    if (applied) lifelines = { ...lifelines, [kind]: lifelines[kind] - 1 };
    resolveCombatIfOver();
  }

  function chooseLevelUp(index: number): void {
    if (mode !== "level_up" || levelUpOffers === null) return;
    const kind = levelUpOffers[index];
    if (kind === undefined) return;
    const before = stats;
    stats = UPGRADES[kind].apply(stats);
    if (kind === "hp") {
      const healedBy = stats.maxHp - before.maxHp;
      warriorHp = Math.min(maxHp(), warriorHp + healedBy);
    }
    pendingLevelUps -= 1;
    levelUpOffers = null;
    proceed();
  }

  function restHeal(): number {
    return Math.min(REST_HEAL, Math.max(0, maxHp() - warriorHp));
  }

  function chooseRest(option: RestOption): void {
    if (mode !== "rest" || restNode === null) return;
    const node = restNode;
    restNode = null;
    visitedIds = [...visitedIds, node.id];
    reachableIds = node.next;
    if (option === "heal") {
      warriorHp += restHeal();
      mode = "map";
      return;
    }
    pendingLevelUps += 1;
    proceed();
  }

  function chooseLoot(index: number): void {
    if (mode !== "loot" || lootOffers === null) return;
    if (index !== -1) {
      const item = lootOffers[index];
      if (item === undefined) return;
      inventory = [...inventory, item];
      const before = stats;
      stats = foldItemBonus(stats, item.bonus);
      const healedBy = stats.maxHp - before.maxHp;
      if (healedBy !== 0) warriorHp = Math.min(maxHp(), warriorHp + healedBy);
      if (item.lifeline !== undefined) {
        const { kind, charges } = item.lifeline;
        lifelines = { ...lifelines, [kind]: lifelines[kind] + charges };
      }
    }
    winLootResolved = true;
    lootOffers = null;
    proceed();
  }

  function newRun(): void {
    if (mode !== "run_won" && mode !== "run_lost") return;
    runCount += 1;
    runStartMastery = masteryStore;
    map = classes === null ? drawMap() : EMPTY_MAP;
    currentId = null;
    reachableIds = map.startIds;
    visitedIds = [];
    combat = null;
    level = 1;
    xp = 0;
    stats = ZERO_STATS;
    inventory = [];
    lifelines = { ...STARTING_LIFELINES };
    charmState = FRESH_CHARM_STATE;
    pendingLevelUps = 0;
    levelUpOffers = null;
    lootOffers = null;
    restNode = null;
    pendingWinNode = null;
    winLootResolved = false;
    lastFight = null;
    warriorHp = maxHp();
    mode = classes === null ? "map" : "choose_class";
  }

  function getSnapshot(): GameSnapshot {
    return buildGameSnapshot({
      mode,
      map,
      currentId,
      reachableIds,
      visitedIds,
      warriorHp,
      warriorMaxHp: maxHp(),
      level,
      xp,
      stats,
      inventory,
      lifelines,
      mastery: masteryStore,
      runStartMastery,
      lastFight,
      locale,
      combat,
      levelUpOffers,
      lootOffers,
      restHeal: mode === "rest" ? restHeal() : 0,
      classes,
      topClass,
    });
  }

  return {
    world,
    scheduler,
    rng,
    step(): void {
      scheduler.tick({ tick: frameCount });
      frameCount++;
    },
    getSnapshot,
    chooseClass,
    chooseNode,
    chooseAction,
    submitAnswer,
    acknowledgeTeach,
    useLifeline,
    chooseLevelUp,
    chooseRest,
    chooseLoot,
    newRun,
  };
}
