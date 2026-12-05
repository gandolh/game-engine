import type { Rng } from "@engine/core";
import { ATTACK_DAMAGE, HEAL_AMOUNT, SHIELD_BLOCK } from "./constants";
import { GENERATORS, TOPICS_FOR_GRADE } from "./generators";
import { DEFAULT_LOCALE, type Locale } from "../i18n";
import { rollEnemyIntent, type EnemyIntent } from "./logic";
import type {
  AnswerResponse,
  CombatAction,
  CombatPhase,
  CombatSnapshot,
  EnemyResult,
  EnemyView,
  Grade,
  MathTopic,
  PlayerResult,
  Problem,
  ProblemView,
} from "./types";
import type { EnemyArchetype } from "../run/enemies";
import type { LifelineKind } from "../run/lifelines";
import type { TopicMastery } from "../run/mastery";
import { xpForSolve, ZERO_STATS, type StatBonuses } from "../run/progression";

function zeroTopicOutcomes(): Record<MathTopic, TopicMastery> {
  return {
    addition: { correct: 0, attempts: 0 },
    subtraction: { correct: 0, attempts: 0 },
    multiplication: { correct: 0, attempts: 0 },
    comparison: { correct: 0, attempts: 0 },
  };
}

export interface CombatOpts {
  readonly rng: Rng;
  readonly grade: Grade;
  readonly warriorHp: number;
  readonly warriorMaxHp: number;
  readonly enemy: EnemyArchetype;
  readonly mods?: StatBonuses;
  readonly locale?: Locale;
}

export interface CombatResult {
  readonly outcome: "won" | "lost";
  readonly warriorHp: number;
  readonly xpEarned: number;
  readonly topicOutcomes: Record<MathTopic, TopicMastery>;
}

export interface Combat {
  chooseAction(action: CombatAction): void;
  submitAnswer(response: AnswerResponse): void;
  acknowledgeTeach(): void;
  useLifeline(kind: LifelineKind): boolean;
  snapshot(): CombatSnapshot;
  result(): CombatResult | null;
}

interface CombatState {
  phase: CombatPhase;
  warriorHp: number;
  warriorBlock: number;
  enemyHp: number;
  enemyBlock: number;
  cycleIndex: number;
  enemyIntent: EnemyIntent;
  pendingAction: CombatAction | null;
  pendingProblem: Problem | null;
  requeue: Problem[];
  teach: string | null;
  turn: number;
  lastPlayer: PlayerResult;
  lastEnemy: EnemyResult;
  xpEarned: number;
  hintText: string | null;
  fiftyDisabled: number[] | null;
  topicOutcomes: Record<MathTopic, TopicMastery>;
}

function toProblemView(problem: Problem, disabledChoices: readonly number[]): ProblemView {
  return problem.kind === "typed"
    ? { kind: "typed", topic: problem.topic, grade: problem.grade, prompt: problem.prompt }
    : {
        kind: "choice",
        topic: problem.topic,
        grade: problem.grade,
        prompt: problem.prompt,
        choices: problem.choices,
        disabledChoices,
      };
}

export function createCombat(opts: CombatOpts): Combat {
  const { rng, grade, warriorMaxHp, enemy } = opts;
  const mods: StatBonuses = opts.mods ?? ZERO_STATS;
  const locale: Locale = opts.locale ?? DEFAULT_LOCALE;

  const cycle = enemy.intentCycle;
  const intentAt = (index: number): EnemyIntent =>
    rollEnemyIntent(rng.fork("intent"), cycle[index] ?? "strike", enemy.intentBase, enemy.intentRoll);
  const startIndex = rng.fork("intent-start").int(0, cycle.length);

  const state: CombatState = {
    phase: "await_action",
    warriorHp: opts.warriorHp,
    warriorBlock: 0,
    enemyHp: enemy.maxHp,
    enemyBlock: 0,
    cycleIndex: startIndex,
    enemyIntent: intentAt(startIndex),
    pendingAction: null,
    pendingProblem: null,
    requeue: [],
    teach: null,
    turn: 1,
    lastPlayer: { kind: "none" },
    lastEnemy: { kind: "none" },
    xpEarned: 0,
    hintText: null,
    fiftyDisabled: null,
    topicOutcomes: zeroTopicOutcomes(),
  };

  function nextProblem(): Problem {
    const requeued = state.requeue.shift();
    if (requeued !== undefined) return requeued;
    const topics = TOPICS_FOR_GRADE[grade];
    const topic = rng.fork("topic").pick(topics);
    return GENERATORS[topic](rng.fork("problem"), grade, locale);
  }

  /** Applies a landed action; an Atacă goes through the creature's block first. */
  function applyAction(action: CombatAction): PlayerResult {
    switch (action) {
      case "attack": {
        const damage = ATTACK_DAMAGE + mods.atk;
        const blocked = Math.min(state.enemyBlock, damage);
        state.enemyBlock -= blocked;
        const amount = damage - blocked;
        state.enemyHp = Math.max(0, state.enemyHp - amount);
        return { kind: "landed", action, amount, blocked };
      }
      case "heal": {
        const before = state.warriorHp;
        state.warriorHp = Math.min(warriorMaxHp, state.warriorHp + HEAL_AMOUNT + mods.heal);
        return { kind: "landed", action, amount: state.warriorHp - before, blocked: 0 };
      }
      case "shield": {
        state.warriorBlock = SHIELD_BLOCK + mods.block;
        return { kind: "landed", action, amount: state.warriorBlock, blocked: 0 };
      }
    }
  }

  /** The creature's turn: what is left of its block ends, then it does what it telegraphed. */
  function runEnemyTurn(): void {
    state.enemyBlock = 0;
    const intent = state.enemyIntent;
    if (intent.kind === "guard") {
      state.enemyBlock = intent.amount;
      state.lastEnemy = { kind: "enemy_guard", block: intent.amount };
    } else {
      const blocked = Math.min(state.warriorBlock, intent.amount);
      const damage = intent.amount - blocked;
      state.warriorHp = Math.max(0, state.warriorHp - damage);
      state.lastEnemy = { kind: "enemy_hit", amount: damage, blocked };
    }
    state.warriorBlock = 0;

    if (state.warriorHp <= 0) {
      state.phase = "lost";
      state.turn += 1;
      return;
    }

    state.cycleIndex = (state.cycleIndex + 1) % cycle.length;
    state.enemyIntent = intentAt(state.cycleIndex);
    state.phase = "await_action";
    state.turn += 1;
  }

  function chooseAction(action: CombatAction): void {
    if (state.phase !== "await_action") return;
    state.pendingAction = action;
    state.lastEnemy = { kind: "none" };
    state.pendingProblem = nextProblem();
    state.hintText = null;
    state.fiftyDisabled = null;
    state.phase = "await_answer";
  }

  function submitAnswer(response: AnswerResponse): void {
    if (state.phase !== "await_answer") return;
    const action = state.pendingAction;
    const problem = state.pendingProblem;
    if (action === null || problem === null) return;

    const correct =
      problem.kind === "typed"
        ? response.kind === "typed" && response.value === problem.answer
        : response.kind === "choice" && response.index === problem.answerIndex;

    const priorOutcome = state.topicOutcomes[problem.topic];
    state.topicOutcomes = {
      ...state.topicOutcomes,
      [problem.topic]: { correct: priorOutcome.correct + (correct ? 1 : 0), attempts: priorOutcome.attempts + 1 },
    };

    state.pendingAction = null;

    if (correct) {
      state.xpEarned += xpForSolve(grade);
      state.lastPlayer = applyAction(action);
      state.pendingProblem = null;

      if (state.enemyHp <= 0) {
        state.phase = "won";
        state.turn += 1;
        return;
      }

      runEnemyTurn();
      return;
    }

    state.lastPlayer = { kind: "fizzle", action };
    state.requeue.push(problem);
    state.teach = problem.teach;
    state.pendingProblem = null;
    state.phase = "teach";
  }

  function acknowledgeTeach(): void {
    if (state.phase !== "teach") return;
    state.teach = null;
    runEnemyTurn();
  }

  function useLifeline(kind: LifelineKind): boolean {
    switch (kind) {
      case "hint": {
        if (state.phase !== "await_answer" || state.pendingProblem === null) return false;
        if (state.hintText !== null) return false;
        state.hintText = state.pendingProblem.teach;
        return true;
      }
      case "fifty": {
        if (state.phase !== "await_answer" || state.pendingProblem === null) return false;
        const problem = state.pendingProblem;
        if (problem.kind !== "choice") return false;
        if (state.fiftyDisabled !== null) return false;
        const wrongIndices = problem.choices.map((_, i) => i).filter((i) => i !== problem.answerIndex);
        const disabledIndex = rng.fork("fifty").pick(wrongIndices);
        state.fiftyDisabled = [disabledIndex];
        return true;
      }
      case "skip": {
        if (state.phase !== "await_answer" || state.pendingAction === null || state.pendingProblem === null) {
          return false;
        }
        state.lastPlayer = applyAction(state.pendingAction);
        state.pendingAction = null;
        state.pendingProblem = null;
        state.hintText = null;
        state.fiftyDisabled = null;

        if (state.enemyHp <= 0) {
          state.phase = "won";
          state.turn += 1;
          return true;
        }

        runEnemyTurn();
        return true;
      }
    }
  }

  function snapshot(): CombatSnapshot {
    const enemyView: EnemyView = {
      hp: state.enemyHp,
      maxHp: enemy.maxHp,
      block: state.enemyBlock,
      name: enemy.name,
      title: enemy.title,
      sprite: enemy.sprite,
      intentKind: state.enemyIntent.kind,
      intent: state.enemyIntent.amount,
    };
    return {
      phase: state.phase,
      warrior: { hp: state.warriorHp, maxHp: warriorMaxHp, block: state.warriorBlock },
      enemy: enemyView,
      problem: state.pendingProblem !== null ? toProblemView(state.pendingProblem, state.fiftyDisabled ?? []) : null,
      grade,
      teach: state.teach,
      hint: state.hintText,
      turn: state.turn,
      lastPlayer: state.lastPlayer,
      lastEnemy: state.lastEnemy,
    };
  }

  function result(): CombatResult | null {
    if (state.phase === "won" || state.phase === "lost") {
      return {
        outcome: state.phase,
        warriorHp: state.warriorHp,
        xpEarned: state.xpEarned,
        topicOutcomes: state.topicOutcomes,
      };
    }
    return null;
  }

  return { chooseAction, submitAnswer, acknowledgeTeach, useLifeline, snapshot, result };
}
