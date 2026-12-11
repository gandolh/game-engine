import { describe, expect, it } from "vitest";
import { createRng } from "@engine/core";
import { correctResponseFor, wrongResponse } from "../balance/simulated-player";
import { createCombat, type Combat, type CombatOpts } from "../combat/combat";
import { ATTACK_DAMAGE, HEAL_AMOUNT, SHIELD_BLOCK } from "../combat/constants";
import type { CombatAction, CombatSnapshot, IntentKind } from "../combat/types";
import { bootstrapMathquestSim, type BootedMathquestSim } from "../sim-bootstrap";
import {
  CHARM_BOOST,
  CHARM_ITEMS,
  FOURTH_DOUBLE_EVERY,
  MEND_ON_SOLVE_HP,
  SHIELD_MENDS_HP,
  type CharmState,
} from "./charms";
import { ENEMY_ARCHETYPES } from "./enemies";
import type { CharmId } from "./item";

const BIG = 999;

function fight(charms: readonly CharmId[], over: Partial<CombatOpts> = {}, cycle: IntentKind[] = ["strike"]): Combat {
  return createCombat({
    rng: createRng(5),
    grade: 1,
    warriorHp: BIG,
    warriorMaxHp: BIG,
    enemy: { ...ENEMY_ARCHETYPES.combat, maxHp: BIG, intentCycle: cycle },
    charms,
    ...over,
  });
}

function problemOf(c: CombatSnapshot): NonNullable<CombatSnapshot["problem"]> {
  if (c.problem === null) throw new Error("no problem on screen");
  return c.problem;
}

/** Solves the action right and returns what it landed for (before the creature's block). */
function solve(combat: Combat, action: CombatAction = "attack"): number {
  combat.chooseAction(action);
  combat.submitAnswer(correctResponseFor(problemOf(combat.snapshot())));
  const last = combat.snapshot().lastPlayer;
  if (last.kind !== "landed") throw new Error(`no landed action: ${last.kind}`);
  return last.amount + last.blocked;
}

function miss(combat: Combat, action: CombatAction = "attack"): void {
  combat.chooseAction(action);
  combat.submitAnswer(wrongResponse(correctResponseFor(problemOf(combat.snapshot()))));
  expect(combat.snapshot().phase).toBe("teach");
  combat.acknowledgeTeach();
}

function skip(combat: Combat, action: CombatAction = "attack"): number {
  combat.chooseAction(action);
  expect(combat.useLifeline("skip")).toBe(true);
  const last = combat.snapshot().lastPlayer;
  if (last.kind !== "landed") throw new Error("the skip landed nothing");
  return last.amount + last.blocked;
}

function charmStateAfter(combat: Combat): CharmState {
  const result = combat.result();
  if (result === null) throw new Error("the fight is not over");
  return result.charmState;
}

describe("the five charms", () => {
  it("each is an item with no stat bonus, named in Romanian and English", () => {
    expect(CHARM_ITEMS.map((i) => [i.charm, i.name, i.nameEn])).toEqual([
      ["fourth-double", "Ban de argint", "Silver Coin"],
      ["first-strong", "Mărțișor", "Spring Token"],
      ["mend-on-solve", "Fir de busuioc", "Basil Sprig"],
      ["shield-mends", "Fir roșu", "Red Thread"],
      ["comeback", "Apă vie", "Water of Life"],
    ]);
    for (const item of CHARM_ITEMS) expect(item.bonus).toEqual({});
  });
});

describe("Ban de argint (fourth-double)", () => {
  it("doubles every 4th right answer, and the snapshot shows the count", () => {
    const combat = fight(["fourth-double"]);
    expect(combat.snapshot().fourthDoubleCount).toBe(0);
    const dealt = [solve(combat), solve(combat), solve(combat), solve(combat), solve(combat)];
    expect(dealt).toEqual([ATTACK_DAMAGE, ATTACK_DAMAGE, ATTACK_DAMAGE, ATTACK_DAMAGE * 2, ATTACK_DAMAGE]);
    expect(combat.snapshot().fourthDoubleCount).toBe(1);
    expect(FOURTH_DOUBLE_EVERY).toBe(4);
  });

  it("doubles Vindecă's healing and Scut's block too", () => {
    const heal = fight(["fourth-double"], { warriorHp: 1, charmState: { count: 3, comebackArmed: false } }, ["guard"]);
    expect(solve(heal, "heal")).toBe(HEAL_AMOUNT * 2);
    const shield = fight(["fourth-double"], { charmState: { count: 3, comebackArmed: false } }, ["guard"]);
    expect(solve(shield, "shield")).toBe(SHIELD_BLOCK * 2);
  });

  it("a miss does not reset the count", () => {
    const combat = fight(["fourth-double"]);
    solve(combat);
    solve(combat);
    miss(combat);
    expect(combat.snapshot().fourthDoubleCount).toBe(2);
    solve(combat);
    expect(solve(combat)).toBe(ATTACK_DAMAGE * 2);
  });

  it("a lifeline skip is not a solve: it neither counts nor doubles", () => {
    const combat = fight(["fourth-double"], { charmState: { count: 3, comebackArmed: false } });
    expect(skip(combat)).toBe(ATTACK_DAMAGE);
    expect(combat.snapshot().fourthDoubleCount).toBe(3);
    expect(solve(combat)).toBe(ATTACK_DAMAGE * 2);
  });

  it("the count crosses fights: the run hands it from one fight to the next", () => {
    const first = fight(["fourth-double"], { enemy: { ...ENEMY_ARCHETYPES.combat, maxHp: ATTACK_DAMAGE * 2 } });
    solve(first);
    solve(first);
    expect(first.snapshot().phase).toBe("won");
    const carried = charmStateAfter(first);
    expect(carried.count).toBe(2);
    const second = fight(["fourth-double"], { charmState: carried });
    expect([solve(second), solve(second)]).toEqual([ATTACK_DAMAGE, ATTACK_DAMAGE * 2]);
  });

  it("does nothing while not owned: no count, no snapshot field", () => {
    const combat = fight([], { charmState: { count: 3, comebackArmed: false } });
    expect(combat.snapshot().fourthDoubleCount).toBeNull();
    expect(solve(combat)).toBe(ATTACK_DAMAGE);
  });
});

describe("Mărțișor (first-strong)", () => {
  it("adds 4 to the first right answer of each fight, a miss before it included", () => {
    const combat = fight(["first-strong"]);
    miss(combat);
    expect([solve(combat), solve(combat)]).toEqual([ATTACK_DAMAGE + CHARM_BOOST, ATTACK_DAMAGE]);
    expect(solve(fight(["first-strong"]))).toBe(ATTACK_DAMAGE + CHARM_BOOST);
  });

  it("adds to Vindecă and Scut as well", () => {
    expect(solve(fight(["first-strong"], { warriorHp: 1 }, ["guard"]), "heal")).toBe(HEAL_AMOUNT + CHARM_BOOST);
    expect(solve(fight(["first-strong"], {}, ["guard"]), "shield")).toBe(SHIELD_BLOCK + CHARM_BOOST);
  });

  it("a skip first does not spend it", () => {
    const combat = fight(["first-strong"]);
    expect(skip(combat)).toBe(ATTACK_DAMAGE);
    expect(solve(combat)).toBe(ATTACK_DAMAGE + CHARM_BOOST);
  });
});

describe("Apă vie (comeback)", () => {
  it("a miss arms it and the next right answer adds 4, once", () => {
    const combat = fight(["comeback"]);
    expect(solve(combat)).toBe(ATTACK_DAMAGE);
    miss(combat);
    miss(combat);
    expect([solve(combat), solve(combat)]).toEqual([ATTACK_DAMAGE + CHARM_BOOST, ATTACK_DAMAGE]);
  });

  it("stays armed across a fight a skip won, and fires on the next fight's first right answer", () => {
    const first = fight(["comeback"], { enemy: { ...ENEMY_ARCHETYPES.combat, maxHp: ATTACK_DAMAGE } });
    miss(first);
    skip(first);
    expect(first.snapshot().phase).toBe("won");
    const carried = charmStateAfter(first);
    expect(carried.comebackArmed).toBe(true);
    expect(solve(fight(["comeback"], { charmState: carried }))).toBe(ATTACK_DAMAGE + CHARM_BOOST);
  });

  it("a miss does not arm it while it isn't owned", () => {
    const first = fight([], { enemy: { ...ENEMY_ARCHETYPES.combat, maxHp: ATTACK_DAMAGE } });
    miss(first);
    skip(first);
    expect(charmStateAfter(first).comebackArmed).toBe(false);
  });
});

describe("the order: the amount with stat bonuses, then every +4, then the doubling", () => {
  it("Mărțișor and Apă vie both add before Ban de argint doubles", () => {
    const combat = fight(["fourth-double", "first-strong", "comeback"], {
      mods: { atk: 2, maxHp: 0, block: 0, heal: 0 },
      charmState: { count: 3, comebackArmed: true },
    });
    expect(solve(combat)).toBe((ATTACK_DAMAGE + 2 + CHARM_BOOST + CHARM_BOOST) * 2);
    expect(combat.snapshot().fourthDoubleCount).toBe(0);
  });

  it("an Atacă so boosted still goes through the creature's block first", () => {
    const combat = fight(["first-strong"], {}, ["guard"]);
    solve(combat, "shield");
    combat.chooseAction("attack");
    combat.submitAnswer(correctResponseFor(problemOf(combat.snapshot())));
    expect(combat.snapshot().lastPlayer).toEqual({ kind: "landed", action: "attack", amount: 2, blocked: 6 });
  });
});

describe("Fir de busuioc (mend-on-solve) and Fir roșu (shield-mends)", () => {
  // A creature that only guards never hits, so PS moves only by the charms and Vindecă.
  const mend = (charms: readonly CharmId[], hp: number, act: (c: Combat) => void): number => {
    const combat = fight(charms, { warriorHp: hp, warriorMaxHp: 30 }, ["guard"]);
    act(combat);
    return combat.snapshot().warrior.hp;
  };

  it("Fir de busuioc heals 1 after each right answer, after the action, capped at max PS", () => {
    expect(mend(["mend-on-solve"], 20, (c) => solve(c))).toBe(20 + MEND_ON_SOLVE_HP);
    expect(mend(["mend-on-solve"], 20, (c) => solve(c, "heal"))).toBe(20 + HEAL_AMOUNT + MEND_ON_SOLVE_HP);
    expect(mend(["mend-on-solve"], 30, (c) => solve(c))).toBe(30);
    expect(mend(["mend-on-solve"], 20, (c) => miss(c))).toBe(20);
    expect(mend(["mend-on-solve"], 20, (c) => skip(c))).toBe(20);
  });

  it("Fir roșu heals 2 after a landed Scut only", () => {
    expect(mend(["shield-mends"], 20, (c) => solve(c, "shield"))).toBe(20 + SHIELD_MENDS_HP);
    expect(mend(["shield-mends"], 20, (c) => solve(c))).toBe(20);
    expect(mend(["shield-mends"], 29, (c) => solve(c, "shield"))).toBe(30);
    expect(mend(["shield-mends"], 20, (c) => miss(c, "shield"))).toBe(20);
  });

  it("both together after a landed Scut: 3", () => {
    expect(mend(["mend-on-solve", "shield-mends"], 20, (c) => solve(c, "shield"))).toBe(23);
  });
});

describe("the run owns the counters (sim-bootstrap)", () => {
  function step(sim: BootedMathquestSim): void {
    const snap = sim.getSnapshot();
    switch (snap.mode) {
      case "choose_class":
        sim.chooseClass(4);
        return;
      case "map": {
        const id = [...snap.run.reachableIds].sort((a, b) => a - b)[0];
        if (id === undefined) throw new Error("no reachable node");
        sim.chooseNode(id);
        return;
      }
      case "combat": {
        const c = snap.combat;
        if (c.phase === "await_action") sim.chooseAction(c.warrior.hp < 12 ? "heal" : "attack");
        else if (c.phase === "teach") sim.acknowledgeTeach();
        else if (c.problem !== null) sim.submitAnswer(correctResponseFor(c.problem));
        return;
      }
      case "level_up":
        sim.chooseLevelUp(0);
        return;
      case "rest":
        sim.chooseRest("heal");
        return;
      case "loot": {
        const coin = snap.offers.findIndex((o) => o.charm === "fourth-double");
        sim.chooseLoot(coin >= 0 ? coin : -1);
        return;
      }
      case "run_won":
      case "run_lost":
        sim.newRun();
        return;
    }
  }

  it("a taken Ban de argint counts from the next fight on, carries its count between fights, and a new run drops it", () => {
    let checked = false;
    for (let seed = 1; seed <= 40 && !checked; seed++) {
      const sim = bootstrapMathquestSim({ seed });
      const startCounts: (number | null)[] = [];
      let owned = false;
      for (let i = 0; i < 4000; i++) {
        const before = sim.getSnapshot();
        step(sim);
        const after = sim.getSnapshot();
        owned ||= after.run.inventory.some((it) => it.charm === "fourth-double");
        if (owned && before.mode === "map" && after.mode === "combat") startCounts.push(after.combat.fourthDoubleCount);
        if (before.mode === "run_won" || before.mode === "run_lost") {
          if (!owned) continue;
          // The fights after the pick all showed a count, and at least one started where the last left off.
          expect(startCounts.length).toBeGreaterThan(1);
          expect(startCounts.every((n) => n !== null && n >= 0 && n < FOURTH_DOUBLE_EVERY)).toBe(true);
          expect(startCounts.some((n) => n !== null && n > 0)).toBe(true);
          expect(after.run.inventory).toEqual([]);
          step(sim);
          const next = sim.getSnapshot();
          if (next.mode !== "combat") throw new Error("a new run's first node is not a fight");
          expect(next.combat.fourthDoubleCount).toBeNull();
          checked = true;
          break;
        }
      }
    }
    expect(checked).toBe(true);
  });
});
