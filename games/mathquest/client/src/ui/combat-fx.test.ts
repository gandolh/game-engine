import { describe, expect, it } from "vitest";
import {
  ATTACK_DAMAGE,
  bootstrapMathquestSim,
  type AnswerResponse,
  type BootedMathquestSim,
  type CombatSnapshot,
  type GameSnapshot,
} from "@mathquest/sim-core";
import { solveProblem } from "../bench";
import { detectFxEvents, type FxEvent } from "./combat-fx";

interface Recorder {
  readonly sim: BootedMathquestSim;
  step(act: (sim: BootedMathquestSim) => void): FxEvent[];
  combat(): CombatSnapshot;
  last(): GameSnapshot;
}

function recorder(seed = 1): Recorder {
  const sim = bootstrapMathquestSim({ seed });
  let prev: GameSnapshot = sim.getSnapshot();
  return {
    sim,
    step(act) {
      act(sim);
      const next = sim.getSnapshot();
      const events = detectFxEvents(prev, next);
      prev = next;
      return events;
    },
    combat() {
      if (prev.mode !== "combat") throw new Error(`not in combat: ${prev.mode}`);
      return prev.combat;
    },
    last: () => prev,
  };
}

function enterFight(r: Recorder): void {
  const id = r.last().run.reachableIds[0];
  if (id === undefined) throw new Error("no reachable node");
  expect(r.step((sim) => sim.chooseNode(id))).toEqual([]);
  expect(r.last().mode).toBe("combat");
}

function rightAnswer(c: CombatSnapshot): AnswerResponse {
  if (c.problem === null) throw new Error("no problem on screen");
  const answer = solveProblem(c.problem);
  if (answer === null) throw new Error(`cannot solve ${c.problem.prompt}`);
  return answer;
}

function wrongAnswer(c: CombatSnapshot): AnswerResponse {
  const right = rightAnswer(c);
  return right.kind === "typed"
    ? { kind: "typed", value: right.value + 1_000_000 }
    : { kind: "choice", index: (right.index + 1) % 3 };
}

function choose(r: Recorder, action: "attack" | "heal" | "shield" = "attack"): void {
  expect(r.step((sim) => sim.chooseAction(action))).toEqual([]);
}

function takeHitsUntilNextOneKills(r: Recorder): void {
  let guard = 0;
  while (guard++ < 50) {
    const c = r.combat();
    if (c.warrior.hp <= c.enemy.intent) return;
    choose(r);
    r.step((sim) => sim.submitAnswer(wrongAnswer(r.combat())));
    r.step((sim) => sim.acknowledgeTeach());
  }
  throw new Error("takeHitsUntilNextOneKills: guard exceeded");
}

describe("detectFxEvents", () => {
  it("a correct answer plays the player's landed action, then the enemy's hit", () => {
    const r = recorder();
    enterFight(r);
    choose(r);
    const events = r.step((sim) => sim.submitAnswer(rightAnswer(r.combat())));
    const c = r.combat();
    expect(c.lastEnemy.kind).toBe("enemy_hit");
    if (c.lastEnemy.kind !== "enemy_hit") return;
    expect(events).toEqual([
      { kind: "landed", action: "attack", amount: ATTACK_DAMAGE },
      { kind: "enemy_hit", amount: c.lastEnemy.amount, blocked: c.lastEnemy.blocked },
    ]);
  });

  it("a wrong answer plays the fizzle; Mai departe then plays only the enemy's hit", () => {
    const r = recorder();
    enterFight(r);
    choose(r);
    expect(r.step((sim) => sim.submitAnswer(wrongAnswer(r.combat())))).toEqual([{ kind: "fizzle" }]);
    expect(r.combat().phase).toBe("teach");
    const events = r.step((sim) => sim.acknowledgeTeach());
    const c = r.combat();
    if (c.lastEnemy.kind !== "enemy_hit") throw new Error("no enemy hit after Mai departe");
    expect(events).toEqual([{ kind: "enemy_hit", amount: c.lastEnemy.amount, blocked: c.lastEnemy.blocked }]);
  });

  it("a killing blow plays the player's action alone, read from run.lastFight", () => {
    const r = recorder();
    enterFight(r);
    let events: FxEvent[] = [];
    let guard = 0;
    while (r.last().mode === "combat" && guard++ < 20) {
      choose(r);
      events = r.step((sim) => sim.submitAnswer(rightAnswer(r.combat())));
    }
    expect(["level_up", "loot"]).toContain(r.last().mode);
    expect(events).toEqual([{ kind: "landed", action: "attack", amount: ATTACK_DAMAGE }]);
  });

  it("the hero's death after a correct answer plays the landed action, then the fatal hit", () => {
    const r = recorder();
    enterFight(r);
    takeHitsUntilNextOneKills(r);
    choose(r);
    const events = r.step((sim) => sim.submitAnswer(rightAnswer(r.combat())));
    const after = r.last();
    expect(after.mode).toBe("run_lost");
    const hit = after.run.lastFight?.lastEnemy;
    if (hit?.kind !== "enemy_hit") throw new Error("no fatal hit on lastFight");
    expect(events).toEqual([
      { kind: "landed", action: "attack", amount: ATTACK_DAMAGE },
      { kind: "enemy_hit", amount: hit.amount, blocked: hit.blocked },
    ]);
  });

  it("the hero's death after Mai departe plays only the fatal hit", () => {
    const r = recorder();
    enterFight(r);
    takeHitsUntilNextOneKills(r);
    choose(r);
    expect(r.step((sim) => sim.submitAnswer(wrongAnswer(r.combat())))).toEqual([{ kind: "fizzle" }]);
    const events = r.step((sim) => sim.acknowledgeTeach());
    const after = r.last();
    expect(after.mode).toBe("run_lost");
    const hit = after.run.lastFight?.lastEnemy;
    if (hit?.kind !== "enemy_hit") throw new Error("no fatal hit on lastFight");
    expect(events).toEqual([{ kind: "enemy_hit", amount: hit.amount, blocked: hit.blocked }]);
  });

  it("a skip lands like a correct answer", () => {
    const r = recorder();
    enterFight(r);
    choose(r, "shield");
    const events = r.step((sim) => sim.useLifeline("skip"));
    const c = r.combat();
    if (c.lastEnemy.kind !== "enemy_hit") throw new Error("no enemy hit after the skip");
    expect(events).toEqual([
      { kind: "landed", action: "shield", amount: c.lastPlayer.kind === "landed" ? c.lastPlayer.amount : -1 },
      { kind: "enemy_hit", amount: c.lastEnemy.amount, blocked: c.lastEnemy.blocked },
    ]);
    expect(c.lastEnemy.blocked).toBeGreaterThan(0);
  });

  it("fires nothing when nothing changed: the same snapshot twice, an action chosen, a hint, no previous snapshot", () => {
    const r = recorder();
    enterFight(r);
    expect(detectFxEvents(r.last(), r.last())).toEqual([]);
    choose(r);
    expect(r.step((sim) => sim.useLifeline("hint"))).toEqual([]);
    expect(detectFxEvents(null, r.last())).toEqual([]);
  });
});
