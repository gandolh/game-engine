import { describe, expect, it } from "vitest";
import {
  ATTACK_DAMAGE,
  GUARD_BLOCK,
  SHIELD_BLOCK,
  bootstrapMathquestSim,
  type AnswerResponse,
  type BootedMathquestSim,
  type CombatSnapshot,
  type GameSnapshot,
} from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import { solveProblem } from "../bench";
import {
  BLOCK_NUMBER_COLOR,
  ENEMY_EVENT_AT_MS,
  detectFxEvents,
  finalCombatView,
  planFx,
  sampleFx,
  type FxEvent,
  type FxFrame,
} from "./combat-fx";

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
    if (c.enemy.intentKind !== "guard" && c.warrior.hp <= c.enemy.intent) return;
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
      { kind: "landed", action: "attack", amount: ATTACK_DAMAGE, blocked: 0 },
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
    expect(events).toEqual([{ kind: "landed", action: "attack", amount: ATTACK_DAMAGE, blocked: 0 }]);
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
      { kind: "landed", action: "attack", amount: ATTACK_DAMAGE, blocked: 0 },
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
      {
        kind: "landed",
        action: "shield",
        amount: c.lastPlayer.kind === "landed" ? c.lastPlayer.amount : -1,
        blocked: 0,
      },
      { kind: "enemy_hit", amount: c.lastEnemy.amount, blocked: c.lastEnemy.blocked },
    ]);
    expect(c.lastEnemy.blocked).toBeGreaterThan(0);
  });

  it("a creature that guards plays its guard, not a hit (brief 43)", () => {
    const r = recorder();
    enterFight(r);
    const prev = r.last();
    if (prev.mode !== "combat") throw new Error("not in combat");
    const next: GameSnapshot = {
      ...prev,
      combat: {
        ...prev.combat,
        turn: prev.combat.turn + 1,
        lastPlayer: { kind: "landed", action: "shield", amount: SHIELD_BLOCK, blocked: 0 },
        lastEnemy: { kind: "enemy_guard", block: GUARD_BLOCK },
      },
    };
    expect(detectFxEvents(prev, next)).toEqual([
      { kind: "landed", action: "shield", amount: SHIELD_BLOCK, blocked: 0 },
      { kind: "enemy_guard", block: GUARD_BLOCK },
    ]);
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

const T0 = 1000;
const ATTACK_8: FxEvent = { kind: "landed", action: "attack", amount: 8, blocked: 0 };

function at(events: readonly FxEvent[], ms: number, reducedMotion = false): FxFrame {
  return sampleFx(planFx(events, T0), T0 + ms, reducedMotion);
}

describe("the effects timeline", () => {
  it("a landed Atacă lunges the hero 10 px toward the creature over 80 ms and back over 160 ms", () => {
    expect(at([ATTACK_8], 0).hero.dx).toBe(0);
    expect(at([ATTACK_8], 40).hero.dx).toBeCloseTo(7.5);
    expect(at([ATTACK_8], 80).hero.dx).toBeCloseTo(10);
    expect(at([ATTACK_8], 160).hero.dx).toBeCloseTo(5);
    expect(at([ATTACK_8], 240).hero.dx).toBe(0);
    expect(at([{ kind: "landed", action: "heal", amount: 8, blocked: 0 }], 40).hero.dx).toBe(0);
  });

  it("the struck creature steps 6 px back at contact, holds 90 ms tinted salmon, then eases back over 150 ms", () => {
    expect(at([ATTACK_8], 79).enemy).toEqual({ dx: 0, tint: undefined });
    expect(at([ATTACK_8], 80).enemy).toEqual({ dx: 6, tint: MATE_PAL.salmon });
    expect(at([ATTACK_8], 169).enemy).toEqual({ dx: 6, tint: MATE_PAL.salmon });
    expect(at([ATTACK_8], 170).enemy.tint).toBeUndefined();
    expect(at([ATTACK_8], 245).enemy.dx).toBeCloseTo(0.75);
    expect(at([ATTACK_8], 320).enemy.dx).toBe(0);
    expect(at([ATTACK_8], 120).hero.tint).toBeUndefined();
  });

  it("the enemy's hit starts at 450 ms, even alone after Mai departe, and pushes the hero back", () => {
    const hit: FxEvent = { kind: "enemy_hit", amount: 5, blocked: 0 };
    expect(ENEMY_EVENT_AT_MS).toBe(450);
    for (const events of [[ATTACK_8, hit], [hit]]) {
      expect(at(events, 449).hero.tint).toBeUndefined();
      expect(at(events, 450).hero).toEqual({ dx: -6, tint: MATE_PAL.salmon });
      expect(at(events, 450).numbers).toContainEqual(expect.objectContaining({ target: "hero", text: "-5" }));
    }
  });

  it("shakes only on a hit of 8 or more: trauma min(1, amount / 12), trauma² × 3 px, gone after 250 ms", () => {
    const big: FxEvent = { kind: "enemy_hit", amount: 12, blocked: 0 };
    const e = 10;
    const d = (1 - e / 250) ** 2 * 3;
    const frame = at([big], ENEMY_EVENT_AT_MS + e);
    expect(frame.shakeX).toBeCloseTo(Math.sin(e * 0.137) * d);
    expect(frame.shakeY).toBeCloseTo(Math.sin(e * 0.173) * d);
    for (let ms = 0; ms < 250; ms += 7) {
      const f = at([big], ENEMY_EVENT_AT_MS + ms);
      expect(Math.abs(f.shakeX)).toBeLessThanOrEqual(3);
      expect(Math.abs(f.shakeY)).toBeLessThanOrEqual(3);
      const small = at([{ kind: "enemy_hit", amount: 7, blocked: 0 }], ENEMY_EVENT_AT_MS + ms);
      expect([small.shakeX, small.shakeY]).toEqual([0, 0]);
    }
    expect(at([big], ENEMY_EVENT_AT_MS + 250).shakeX).toBe(0);
    const eight = at([ATTACK_8], 80 + e);
    expect(eight.shakeX).toBeCloseTo(Math.sin(e * 0.137) * ((8 / 12) * (1 - e / 250)) ** 2 * 3);
  });

  it("numbers rise 24 px over 700 ms and fade over the last 300 ms, in their palette colours", () => {
    const enemyNumber = (ms: number) => at([ATTACK_8], ms).numbers.find((n) => n.target === "enemy");
    expect(enemyNumber(79)).toBeUndefined();
    expect(enemyNumber(80)).toMatchObject({ text: "-8", color: MATE_PAL.yellow, rise: 0, alpha: 1, row: 0 });
    expect(enemyNumber(80 + 350)?.rise).toBeCloseTo(21);
    expect(enemyNumber(80 + 399)?.alpha).toBe(1);
    expect(enemyNumber(80 + 550)?.alpha).toBeCloseTo(0.5);
    expect(enemyNumber(80 + 700)).toBeUndefined();

    expect(at([{ kind: "landed", action: "heal", amount: 6, blocked: 0 }], 0).numbers).toEqual([
      { target: "hero", text: "+6", color: MATE_PAL.green, rise: 0, alpha: 1, row: 0 },
    ]);
    expect(at([{ kind: "landed", action: "shield", amount: 8, blocked: 0 }], 0).numbers).toEqual([
      { target: "hero", text: "◆ 8", color: BLOCK_NUMBER_COLOR, rise: 0, alpha: 1, row: 0 },
    ]);
    expect(BLOCK_NUMBER_COLOR).toBe(MATE_PAL.white);
  });

  it("a blocked hit shows the damage in red and the Scut's part in white on one line, under the older line", () => {
    const events: FxEvent[] = [
      { kind: "landed", action: "shield", amount: 8, blocked: 0 },
      { kind: "enemy_hit", amount: 2, blocked: 6 },
    ];
    expect(at(events, ENEMY_EVENT_AT_MS).numbers.map((n) => [n.text, n.color, n.row])).toEqual([
      ["◆ 8", BLOCK_NUMBER_COLOR, 1],
      ["-2", MATE_PAL.red, 0],
      ["◆ 6", BLOCK_NUMBER_COLOR, 0],
    ]);
    const blockedAll = at([{ kind: "enemy_hit", amount: 0, blocked: 7 }], ENEMY_EVENT_AT_MS);
    expect(blockedAll.hero).toEqual({ dx: 0, tint: undefined });
    expect(blockedAll.numbers.map((n) => n.text)).toEqual(["◆ 7"]);
  });

  it("a creature's guard shows its block over the creature in white, with no recoil or shake", () => {
    const guard = planFx([{ kind: "enemy_guard", block: 6 }], T0);
    expect(guard.strikes).toEqual([]);
    expect(guard.lunges).toEqual([]);
    const frame = at([{ kind: "enemy_guard", block: 6 }], ENEMY_EVENT_AT_MS);
    expect(frame.numbers).toEqual([
      { target: "enemy", text: "◆ 6", color: BLOCK_NUMBER_COLOR, rise: 0, alpha: 1, row: 0 },
    ]);
    expect(frame.enemy).toEqual({ dx: 0, tint: undefined });
    expect([frame.shakeX, frame.shakeY]).toEqual([0, 0]);
  });

  it("an Atacă into a guard shows what got through in yellow and what the guard took in white", () => {
    const frame = at([{ kind: "landed", action: "attack", amount: 2, blocked: 6 }], 80);
    expect(frame.numbers.map((n) => [n.target, n.text, n.color])).toEqual([
      ["enemy", "-2", MATE_PAL.yellow],
      ["enemy", "◆ 6", BLOCK_NUMBER_COLOR],
    ]);
    const allBlocked = at([{ kind: "landed", action: "attack", amount: 0, blocked: 6 }], 80);
    expect(allBlocked.enemy).toEqual({ dx: 0, tint: undefined });
    expect(allBlocked.numbers.map((n) => n.text)).toEqual(["◆ 6"]);
  });

  it("a zero amount shows no number, and a fizzle plays nothing", () => {
    expect(at([{ kind: "landed", action: "heal", amount: 0, blocked: 0 }], 10).numbers).toEqual([]);
    const fizzle = planFx([{ kind: "fizzle" }], T0);
    expect(fizzle).toEqual({ lunges: [], strikes: [], popups: [] });
    expect(sampleFx(fizzle, T0 + 100, false)).toEqual({
      hero: { dx: 0, tint: undefined },
      enemy: { dx: 0, tint: undefined },
      shakeX: 0,
      shakeY: 0,
      numbers: [],
    });
  });

  it("under reduced motion: no lunge, recoil or shake; the tint hold stays and numbers fade in place", () => {
    const big: FxEvent = { kind: "landed", action: "attack", amount: 12, blocked: 0 };
    const contact = at([big], 85, true);
    expect(contact.hero.dx).toBe(0);
    expect(contact.enemy).toEqual({ dx: 0, tint: MATE_PAL.salmon });
    expect([contact.shakeX, contact.shakeY]).toEqual([0, 0]);
    const late = at([big], 80 + 550, true).numbers[0];
    expect(late).toMatchObject({ text: "-12", rise: 0 });
    expect(late?.alpha).toBeCloseTo(0.5);
  });
});

describe("finalCombatView: the held scene after a fight's last answer", () => {
  it("after a killing blow: the creature at 0 HP, the hero's HP from the run, the blow in the cues", () => {
    const r = recorder();
    enterFight(r);
    let last = r.combat();
    let guard = 0;
    while (r.last().mode === "combat" && guard++ < 20) {
      choose(r);
      last = r.combat();
      r.step((sim) => sim.submitAnswer(rightAnswer(last)));
    }
    const next = r.last();
    const view = finalCombatView(last, next);
    expect(view.enemy.hp).toBe(0);
    expect(view.warrior.hp).toBe(next.run.warriorHp);
    expect(view.turn).toBe(last.turn + 1);
    expect(view.lastPlayer).toEqual({ kind: "landed", action: "attack", amount: ATTACK_DAMAGE, blocked: 0 });
    expect(view.lastEnemy).toEqual({ kind: "none" });
    expect(view.phase).toBe(last.phase);
    expect(view.problem).toBe(last.problem);
  });

  it("after the hero's death on a correct Atacă: the creature took the blow, the hero is at 0", () => {
    const r = recorder();
    enterFight(r);
    takeHitsUntilNextOneKills(r);
    choose(r);
    const last = r.combat();
    r.step((sim) => sim.submitAnswer(rightAnswer(last)));
    const view = finalCombatView(last, r.last());
    expect(view.enemy.hp).toBe(Math.max(0, last.enemy.hp - ATTACK_DAMAGE));
    expect(view.warrior.hp).toBe(0);
    expect(view.lastEnemy.kind).toBe("enemy_hit");
  });

  it("after the hero's death on Mai departe: the creature's HP is unchanged", () => {
    const r = recorder();
    enterFight(r);
    takeHitsUntilNextOneKills(r);
    choose(r);
    r.step((sim) => sim.submitAnswer(wrongAnswer(r.combat())));
    const last = r.combat();
    r.step((sim) => sim.acknowledgeTeach());
    const view = finalCombatView(last, r.last());
    expect(view.enemy.hp).toBe(last.enemy.hp);
    expect(view.warrior.hp).toBe(0);
  });
});
