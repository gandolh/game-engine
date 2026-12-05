import { createRng, type Rng } from "@engine/core";
import { FRESH_CLASS_RECORD } from "../run/classes";
import { bootstrapMathquestSim, type BootedMathquestSim } from "../sim-bootstrap";
import { HEAL_AMOUNT } from "../combat/constants";
import type { AnswerResponse, CombatAction, Grade, IntentKind, ProblemView } from "../combat/types";

export type Profile = Readonly<Record<Grade, number>>;

export const classIChild: Profile = { 1: 0.9, 2: 0.6, 3: 0.3, 4: 0.1 };
export const classIIChild: Profile = { 1: 0.95, 2: 0.9, 3: 0.6, 4: 0.3 };
export const classIVChild: Profile = { 1: 0.9, 2: 0.9, 3: 0.9, 4: 0.9 };

export function flatProfile(accuracy: number): Profile {
  return { 1: accuracy, 2: accuracy, 3: accuracy, 4: accuracy };
}

export interface PolicyView {
  readonly hp: number;
  readonly maxHp: number;
  /** What the creature telegraphed for its next turn, and its amount. */
  readonly intentKind: IntentKind;
  readonly intent: number;
}

export type Policy = (view: PolicyView) => CombatAction;

export const alwaysAttack: Policy = () => "attack";

export const careful: Policy = ({ hp, maxHp }) => (hp < maxHp * 0.4 ? "heal" : "attack");

/** Reads the telegraph: Scut against a heavy hit; against a guard, Vindecă if a full heal fits, else Atacă. */
export const intentAware: Policy = (view) => {
  switch (view.intentKind) {
    case "heavy":
      return "shield";
    case "guard":
      return view.hp <= view.maxHp - HEAL_AMOUNT ? "heal" : "attack";
    case "strike":
      return careful(view);
  }
};

function numbersIn(text: string): number[] {
  return (text.match(/-?\d+/g) ?? []).map(Number);
}

export function correctResponseFor(view: ProblemView): AnswerResponse {
  const [x = 0, y = 0] = numbersIn(view.prompt);
  if (view.kind === "typed") {
    const value = view.topic === "addition" ? x + y : view.topic === "subtraction" ? x - y : x * y;
    return { kind: "typed", value };
  }
  const relation = x < y ? "<" : x > y ? ">" : "=";
  const index = view.choices.indexOf(relation);
  return { kind: "choice", index };
}

export function wrongResponse(correct: AnswerResponse): AnswerResponse {
  if (correct.kind === "typed") return { kind: "typed", value: correct.value + 1_000_000 };
  return { kind: "choice", index: (correct.index + 1) % 3 };
}

export interface RunOutcome {
  readonly won: boolean;
  readonly endRow: number;
}

const BOSS_ROW = 6;
const MAX_STEPS = 20_000;

/** One seeded run. With `topClass`, the run starts on the class pick and picks it; without, the fixed ladder. */
export function playRun(seed: number, profile: Profile, policy: Policy, topClass?: Grade): RunOutcome {
  const sim: BootedMathquestSim =
    topClass === undefined
      ? bootstrapMathquestSim({ seed })
      : bootstrapMathquestSim({ seed, classes: FRESH_CLASS_RECORD });
  const player: Rng = createRng(seed).fork("player");
  let row = 0;
  for (let step = 0; step < MAX_STEPS; step++) {
    const snap = sim.getSnapshot();
    switch (snap.mode) {
      case "choose_class":
        sim.chooseClass(topClass ?? 4);
        break;
      case "map": {
        const nodes = snap.run.map.nodes;
        const reachable = [...snap.run.reachableIds].sort((a, b) => a - b);
        const weak = snap.run.warriorHp < snap.run.warriorMaxHp / 2;
        const rest = weak ? reachable.find((id) => nodes.find((n) => n.id === id)?.type === "rest") : undefined;
        const id = rest ?? reachable[0];
        if (id === undefined) throw new Error("simulated player: no reachable node");
        row = nodes.find((n) => n.id === id)?.row ?? row;
        sim.chooseNode(id);
        break;
      }
      case "combat": {
        const c = snap.combat;
        if (c.phase === "await_action") {
          const view = {
            hp: c.warrior.hp,
            maxHp: c.warrior.maxHp,
            intentKind: c.enemy.intentKind,
            intent: c.enemy.intent,
          };
          sim.chooseAction(policy(view));
        } else if (c.phase === "teach") sim.acknowledgeTeach();
        else if (c.phase === "await_answer" && c.problem !== null) {
          const correct = correctResponseFor(c.problem);
          sim.submitAnswer(player.nextFloat() < profile[c.problem.grade] ? correct : wrongResponse(correct));
        }
        break;
      }
      case "level_up":
        sim.chooseLevelUp(0);
        break;
      case "rest":
        sim.chooseRest(snap.run.warriorHp < snap.run.warriorMaxHp * 0.6 ? "heal" : "train");
        break;
      case "loot":
        sim.chooseLoot(0);
        break;
      case "run_won":
        return { won: true, endRow: BOSS_ROW };
      case "run_lost":
        return { won: false, endRow: row };
    }
  }
  throw new Error(`simulated player: seed ${seed} did not finish in ${MAX_STEPS} steps`);
}

export interface BatchSummary {
  readonly runs: number;
  readonly wins: number;
  readonly winRate: number;
  readonly endRows: readonly number[];
}

export function playBatch(seeds: number, profile: Profile, policy: Policy, topClass?: Grade): BatchSummary {
  const endRows = new Array<number>(BOSS_ROW + 1).fill(0);
  let wins = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const outcome = playRun(seed, profile, policy, topClass);
    if (outcome.won) wins += 1;
    endRows[outcome.endRow] = (endRows[outcome.endRow] ?? 0) + 1;
  }
  return { runs: seeds, wins, winRate: wins / seeds, endRows };
}
