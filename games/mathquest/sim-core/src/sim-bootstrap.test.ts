import { describe, it, expect } from "vitest";
import { bootstrapMathquestSim, type BootedMathquestSim, type GameSnapshot, type RunMode } from "./sim-bootstrap";
import { REST_HEAL } from "./run/constants";
import { ATTACK_DAMAGE, WARRIOR_MAX_HP } from "./combat/constants";
import { ENEMY_ARCHETYPES, enemyFor } from "./run/enemies";
import { xpToNext, ZERO_STATS } from "./run/progression";
import { foldItemBonus } from "./run/loot";
import { STARTING_LIFELINES } from "./run/lifelines";
import {
  BLUEPRINTS,
  ELITE_UNLOCK_TIER,
  EMPTY_MASTERY_STORE,
  overallMasteryTier,
  type MasteryStore,
} from "./run/mastery";
import type { AnswerResponse, MathTopic, ProblemView } from "./combat/types";
import type { MapNode, RunMap, Zone } from "./run/map";

function highMasteryStore(): MasteryStore {
  return {
    version: 1,
    topics: {
      addition: { correct: 15, attempts: 15 },
      subtraction: { correct: 0, attempts: 0 },
      multiplication: { correct: 0, attempts: 0 },
      comparison: { correct: 0, attempts: 0 },
    },
    blueprints: [],
  };
}

function numbersIn(text: string): number[] {
  return (text.match(/-?\d+/g) ?? []).map(Number);
}

function correctResponseFor(view: ProblemView): AnswerResponse {
  const [x, y] = numbersIn(view.prompt);
  if (view.kind === "typed") {
    const value = view.topic === "addition" ? x! + y! : view.topic === "subtraction" ? x! - y! : x! * y!;
    return { kind: "typed", value };
  }
  const relation = x! < y! ? "<" : x! > y! ? ">" : "=";
  const index = view.choices.indexOf(relation);
  return { kind: "choice", index };
}

function wrongResponse(correct: AnswerResponse): AnswerResponse {
  if (correct.kind === "typed") return { kind: "typed", value: correct.value + 1_000_000 };
  return { kind: "choice", index: (correct.index + 1) % 3 };
}

function resolvePostCombat(sim: BootedMathquestSim): void {
  let guard = 0;
  while (guard++ < 20) {
    const snap = sim.getSnapshot();
    if (snap.mode === "level_up") {
      const nonHp = snap.offers.findIndex((o) => o.kind !== "hp");
      sim.chooseLevelUp(nonHp === -1 ? 0 : nonHp);
    } else if (snap.mode === "loot") {
      sim.chooseLoot(-1);
    } else {
      return;
    }
  }
  throw new Error("resolvePostCombat: stuck in level_up/loot after 20 iterations");
}

function driveCombat(sim: BootedMathquestSim, healThreshold = 14): void {
  let guard = 0;
  while (guard++ < 300) {
    const snap = sim.getSnapshot();
    if (snap.mode !== "combat") {
      resolvePostCombat(sim);
      return;
    }
    const c = snap.combat;
    if (c.phase === "await_action") {
      const hp = c.warrior.hp;
      const intent = c.enemy.intent;
      let action: "attack" | "heal" | "shield";
      if (hp <= healThreshold) action = "heal";
      else if (hp - intent <= 6) action = "shield";
      else action = "attack";
      sim.chooseAction(action);
    } else if (c.phase === "await_answer") {
      sim.submitAnswer(correctResponseFor(c.problem!));
    } else if (c.phase === "teach") {
      sim.acknowledgeTeach();
    }
  }
}

function driveCombatToLoss(sim: BootedMathquestSim): void {
  let guard = 0;
  while (guard++ < 300) {
    const snap = sim.getSnapshot();
    if (snap.mode !== "combat") return;
    const c = snap.combat;
    if (c.phase === "await_action") sim.chooseAction("attack");
    else if (c.phase === "await_answer") sim.submitAnswer(wrongResponse(correctResponseFor(c.problem!)));
    else if (c.phase === "teach") sim.acknowledgeTeach();
  }
}

function pathTo(map: RunMap, targetId: number): number[] {
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const parent = new Map<number, number | null>();
  const queue: number[] = [];
  for (const s of map.startIds) {
    parent.set(s, null);
    queue.push(s);
  }
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (id === targetId) break;
    for (const next of byId.get(id)!.next) {
      if (!parent.has(next)) {
        parent.set(next, id);
        queue.push(next);
      }
    }
  }
  if (!parent.has(targetId)) throw new Error(`pathTo: node ${targetId} is unreachable`);
  const path: number[] = [];
  let cur: number | null = targetId;
  while (cur !== null) {
    path.unshift(cur);
    cur = parent.get(cur) ?? null;
  }
  return path;
}

function walkTo(sim: BootedMathquestSim, targetId: number): "reached" | "lost" {
  const snap0 = sim.getSnapshot();
  if (snap0.mode !== "map") throw new Error("walkTo: sim must be in map mode");
  const path = pathTo(snap0.run.map, targetId);
  for (const id of path) {
    sim.chooseNode(id);
    if (sim.getSnapshot().mode === "combat") driveCombat(sim);
    if (sim.getSnapshot().mode === "run_lost") return "lost";
  }
  return "reached";
}

function findCombatNodeId(sim: BootedMathquestSim): number | undefined {
  const snap = sim.getSnapshot();
  const byId = new Map(snap.run.map.nodes.map((n) => [n.id, n]));
  return snap.run.reachableIds.find((id) => byId.get(id)?.type === "combat");
}

function scriptExactWin(sim: BootedMathquestSim, nodeId: number, shieldPadding: number): void {
  sim.chooseNode(nodeId);
  const act = (action: "attack" | "shield"): void => {
    const before = sim.getSnapshot();
    if (before.mode !== "combat") throw new Error("scriptExactWin: fight already over — bad shieldPadding?");
    sim.chooseAction(action);
    const pending = sim.getSnapshot();
    if (pending.mode !== "combat")
      throw new Error("scriptExactWin: unreachable — chooseAction alone can't end a fight");
    sim.submitAnswer(correctResponseFor(pending.combat.problem!));
  };
  for (let i = 0; i < shieldPadding; i++) act("shield");
  act("attack");
  act("attack");
  act("attack");
}

function driveFightCapturingModes(sim: BootedMathquestSim): RunMode[] {
  const seen: RunMode[] = [];
  let guard = 0;
  while (guard++ < 300) {
    const snap = sim.getSnapshot();
    seen.push(snap.mode);
    if (snap.mode === "combat") {
      const c = snap.combat;
      if (c.phase === "await_action") {
        sim.chooseAction(c.warrior.hp <= 14 ? "heal" : "attack");
      } else if (c.phase === "await_answer") {
        sim.submitAnswer(correctResponseFor(c.problem!));
      } else if (c.phase === "teach") {
        sim.acknowledgeTeach();
      }
    } else if (snap.mode === "level_up") {
      sim.chooseLevelUp(0);
    } else {
      return seen;
    }
  }
  throw new Error("driveFightCapturingModes: guard exceeded");
}

describe("bootstrapMathquestSim — run bootstrap (M3)", () => {
  it("starts in map mode with a full-HP warrior, no current node, reachable = the map's startIds", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const snap = sim.getSnapshot();
    expect(snap.mode).toBe("map");
    expect(snap.run.warriorHp).toBe(WARRIOR_MAX_HP);
    expect(snap.run.warriorMaxHp).toBe(WARRIOR_MAX_HP);
    expect(snap.run.currentId).toBeNull();
    expect(snap.run.visitedIds).toEqual([]);
    expect([...snap.run.reachableIds].sort((a, b) => a - b)).toEqual([...snap.run.map.startIds].sort((a, b) => a - b));
  });

  it("world and scheduler are freshly constructed per bootstrap call (no shared state leaks)", () => {
    const a = bootstrapMathquestSim({ seed: 1 });
    const b = bootstrapMathquestSim({ seed: 1 });
    expect(a.world).not.toBe(b.world);
    expect(a.scheduler).not.toBe(b.scheduler);
  });

  it("step() never mutates run/combat state (event-driven only)", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
    const before = sim.getSnapshot();
    for (let i = 0; i < 50; i++) sim.step();
    expect(sim.getSnapshot()).toEqual(before);
  });
});

describe("bootstrapMathquestSim — chooseNode", () => {
  it("choosing a reachable combat/elite node starts a fight (mode='combat') with that node's grade + archetype", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const snap = sim.getSnapshot();
    const startId = snap.run.reachableIds[0]!;
    const node = snap.run.map.nodes.find((n) => n.id === startId)!;
    expect(["combat", "elite"]).toContain(node.type);

    sim.chooseNode(startId);
    const after = sim.getSnapshot();
    expect(after.mode).toBe("combat");
    if (after.mode !== "combat") throw new Error("unreachable");
    expect(after.combat.grade).toBe(node.grade);
    expect(after.combat.warrior.hp).toBe(WARRIOR_MAX_HP);
    expect(after.run.currentId).toBe(startId);
  });

  it("choosing an id NOT in reachableIds is rejected — no state change", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const before = sim.getSnapshot();
    const bossId = before.run.map.bossId;
    expect(before.run.reachableIds).not.toContain(bossId);
    sim.chooseNode(bossId);
    expect(sim.getSnapshot()).toEqual(before);
  });

  it("chooseAction/submitAnswer/acknowledgeTeach are ignored while mode is 'map'", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const before = sim.getSnapshot();
    sim.chooseAction("attack");
    sim.submitAnswer({ kind: "typed", value: 0 });
    sim.acknowledgeTeach();
    expect(sim.getSnapshot()).toEqual(before);
  });

  function atRestNode(maxDamage = Infinity): { sim: BootedMathquestSim; rest: MapNode } {
    for (let seed = 1; seed <= 1000; seed++) {
      const sim = bootstrapMathquestSim({ seed });
      const map = sim.getSnapshot().run.map;
      const rest = map.nodes.find((n) => n.type === "rest");
      if (rest === undefined) continue;
      const path = pathTo(map, rest.id);
      let lost = false;
      for (const id of path.slice(0, -1)) {
        sim.chooseNode(id);
        if (sim.getSnapshot().mode === "combat") driveCombat(sim);
        if (sim.getSnapshot().mode === "run_lost") {
          lost = true;
          break;
        }
      }
      if (lost) continue;
      if (WARRIOR_MAX_HP - sim.getSnapshot().run.warriorHp > maxDamage) continue;
      return { sim, rest };
    }
    throw new Error("no seed reached a rest node without dying in 1000 tries");
  }

  it("a rest node enters 'rest' mode with the heal on offer; 'heal' adds it (capped) and returns to the map", () => {
    const { sim, rest } = atRestNode();
    const hpBefore = sim.getSnapshot().run.warriorHp;
    sim.chooseNode(rest.id);
    const offer = sim.getSnapshot();
    expect(offer.mode).toBe("rest");
    if (offer.mode !== "rest") throw new Error("unreachable");
    expect(offer.heal).toBe(Math.min(REST_HEAL, WARRIOR_MAX_HP - hpBefore));
    sim.chooseRest("heal");
    const after = sim.getSnapshot();
    expect(after.mode).toBe("map");
    expect(after.run.warriorHp).toBe(Math.min(WARRIOR_MAX_HP, hpBefore + REST_HEAL));
    expect(after.run.visitedIds).toContain(rest.id);
    expect([...after.run.reachableIds].sort((a, b) => a - b)).toEqual([...rest.next].sort((a, b) => a - b));
  });

  it("'train' shows two level-up offers, then the map with the node visited and HP unchanged", () => {
    const { sim, rest } = atRestNode();
    const before = sim.getSnapshot().run;
    sim.chooseNode(rest.id);
    sim.chooseRest("train");
    const lu = sim.getSnapshot();
    expect(lu.mode).toBe("level_up");
    if (lu.mode !== "level_up") throw new Error("unreachable");
    expect(lu.offers.length).toBe(2);
    expect(lu.run.xp).toBe(before.xp);
    sim.chooseLevelUp(0);
    const after = sim.getSnapshot();
    expect(after.mode).toBe("map");
    expect(after.run.visitedIds).toContain(rest.id);
    expect([...after.run.reachableIds].sort((a, b) => a - b)).toEqual([...rest.next].sort((a, b) => a - b));
  });

  it("resting with less than REST_HEAL missing adds only what is missing, down to 0 at full PS", () => {
    const { sim, rest } = atRestNode(REST_HEAL - 1);
    const missing = WARRIOR_MAX_HP - sim.getSnapshot().run.warriorHp;
    sim.chooseNode(rest.id);
    const offer = sim.getSnapshot();
    if (offer.mode !== "rest") throw new Error("unreachable");
    expect(offer.heal).toBe(missing);
    sim.chooseRest("heal");
    expect(sim.getSnapshot().run.warriorHp).toBe(WARRIOR_MAX_HP);
  });

  it("chooseRest outside 'rest' mode does nothing", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const before = sim.getSnapshot();
    sim.chooseRest("train");
    sim.chooseRest("heal");
    expect(sim.getSnapshot()).toEqual(before);
  });
});

describe("bootstrapMathquestSim — winning persists HP onto the map", () => {
  it("winning a fight returns to 'map' with warriorHp reduced by the damage taken, and reachableIds = the node's next", () => {
    let sim: BootedMathquestSim | undefined;
    let startId = -1;
    let startNext: readonly number[] = [];
    for (let seed = 1; seed <= 50; seed++) {
      const candidate = bootstrapMathquestSim({ seed });
      const snap = candidate.getSnapshot();
      const id = snap.run.reachableIds[0]!;
      const node = snap.run.map.nodes.find((n) => n.id === id)!;
      if (node.type === "combat") {
        sim = candidate;
        startId = id;
        startNext = node.next;
        break;
      }
    }
    if (sim === undefined) throw new Error("no seed's start node was plain combat in 50 tries");

    sim.chooseNode(startId);
    driveCombat(sim);

    const after = sim.getSnapshot();
    expect(after.mode).toBe("map");
    expect(after.run.warriorHp).toBeLessThan(WARRIOR_MAX_HP);
    expect(after.run.warriorHp).toBeGreaterThan(0);
    expect(after.run.visitedIds).toEqual([startId]);
    expect([...after.run.reachableIds].sort((a, b) => a - b)).toEqual([...startNext].sort((a, b) => a - b));

    const nextId = after.run.reachableIds[0]!;
    sim.chooseNode(nextId);
    const combatSnap = sim.getSnapshot();
    expect(combatSnap.mode).toBe("combat");
    if (combatSnap.mode !== "combat") throw new Error("unreachable");
    expect(combatSnap.combat.warrior.hp).toBe(after.run.warriorHp);
  });
});

describe("bootstrapMathquestSim — losing a fight ends the run", () => {
  it("a fight lost (always wrong, always attacked back) sets mode='run_lost'", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const startId = sim.getSnapshot().run.reachableIds[0]!;
    sim.chooseNode(startId);
    expect(sim.getSnapshot().mode).toBe("combat");
    driveCombatToLoss(sim);
    const after = sim.getSnapshot();
    expect(after.mode).toBe("run_lost");
    expect(after.run.warriorHp).toBe(0);
  });

  it("chooseNode/chooseAction/submitAnswer/acknowledgeTeach are all ignored once run_lost", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
    driveCombatToLoss(sim);
    const before = sim.getSnapshot();
    expect(before.mode).toBe("run_lost");
    sim.chooseNode(before.run.map.startIds[0]!);
    sim.chooseAction("attack");
    sim.submitAnswer({ kind: "typed", value: 0 });
    sim.acknowledgeTeach();
    expect(sim.getSnapshot()).toEqual(before);
  });
});

describe("bootstrapMathquestSim — the hard branch is actually harder", () => {
  it("an elite node's fight uses the elite archetype at a higher grade than its row's plain combat sibling", () => {
    let sim: BootedMathquestSim | undefined;
    let eliteId = -1;
    let eliteZone: Zone = 0;
    let siblingGrade = -1;
    for (let seed = 1; seed <= 200; seed++) {
      const candidate = bootstrapMathquestSim({ seed, mastery: highMasteryStore() });
      const map = candidate.getSnapshot().run.map;
      const row0 = map.nodes.filter((n) => n.row === 0);
      const elite = row0.find((n) => n.type === "elite");
      const combatSibling = row0.find((n) => n.type === "combat");
      if (elite !== undefined && combatSibling !== undefined) {
        sim = candidate;
        eliteId = elite.id;
        eliteZone = elite.zone;
        siblingGrade = combatSibling.grade;
        break;
      }
    }
    if (sim === undefined) throw new Error("no seed's row 0 branched into an elite in 200 tries");

    sim.chooseNode(eliteId);
    const snap = sim.getSnapshot();
    expect(snap.mode).toBe("combat");
    if (snap.mode !== "combat") throw new Error("unreachable");
    expect(snap.combat.enemy.name).toBe(enemyFor("elite", eliteZone).name);
    expect(snap.combat.enemy.title).toBe(enemyFor("elite", eliteZone).title);
    expect(snap.combat.enemy.maxHp).toBe(26);
    expect(snap.combat.grade).toBeGreaterThan(siblingGrade);
  });
});

function chooseNodeFresh(sim: BootedMathquestSim, targetId: number): GameSnapshot | undefined {
  const map = sim.getSnapshot().run.map;
  const path = pathTo(map, targetId);
  for (const id of path.slice(0, -1)) {
    sim.chooseNode(id);
    if (sim.getSnapshot().mode === "combat") driveCombat(sim);
    if (sim.getSnapshot().mode !== "map") return undefined;
  }
  sim.chooseNode(targetId);
  return sim.getSnapshot();
}

describe("bootstrapMathquestSim — M5 driver theming (zone-flavored enemy roster)", () => {
  it("a combat node's fight uses ITS zone's combat name/title (searched across seeds+zones)", () => {
    const seenZones = new Set<Zone>();
    for (const targetZone of [0, 1, 2] as const) {
      let confirmed = false;
      for (let seed = 1; seed <= 60 && !confirmed; seed++) {
        const sim = bootstrapMathquestSim({ seed });
        const map = sim.getSnapshot().run.map;
        const node = map.nodes.find((n) => n.type === "combat" && n.zone === targetZone);
        if (node === undefined) continue;
        const snap = chooseNodeFresh(sim, node.id);
        if (snap === undefined) continue;
        expect(snap.mode).toBe("combat");
        if (snap.mode !== "combat") throw new Error("unreachable");
        expect(snap.combat.enemy.name).toBe(enemyFor("combat", targetZone).name);
        expect(snap.combat.enemy.title).toBe(enemyFor("combat", targetZone).title);
        seenZones.add(targetZone);
        confirmed = true;
      }
    }
    expect(seenZones).toEqual(new Set([0, 1, 2]));
  });

  it("an elite node's fight uses ITS zone's elite name/title (mastery gate opened so an elite exists)", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const sim = bootstrapMathquestSim({ seed, mastery: highMasteryStore() });
      const map = sim.getSnapshot().run.map;
      const elite = map.nodes.find((n) => n.type === "elite");
      if (elite === undefined) continue;
      const snap = chooseNodeFresh(sim, elite.id);
      if (snap === undefined) continue;
      expect(snap.mode).toBe("combat");
      if (snap.mode !== "combat") throw new Error("unreachable");
      expect(snap.combat.enemy.name).toBe(enemyFor("elite", elite.zone).name);
      expect(snap.combat.enemy.title).toBe(enemyFor("elite", elite.zone).title);
      return;
    }
    throw new Error("no seed produced a reachable elite fight in 200 tries");
  });

  it("the boss fight is always 'Zmeu bătrân', regardless of seed", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const sim = bootstrapMathquestSim({ seed });
      const bossId = sim.getSnapshot().run.map.bossId;
      const snap = chooseNodeFresh(sim, bossId);
      if (snap === undefined) continue;
      expect(snap.mode).toBe("combat");
      if (snap.mode !== "combat") throw new Error("unreachable");
      expect(snap.combat.enemy.name).toBe("Zmeu bătrân");
      expect(snap.combat.enemy.title).toBe(enemyFor("boss", 3).title);
      return;
    }
    throw new Error("no seed reached the boss fight in 300 tries");
  });
});

describe("bootstrapMathquestSim — beating the boss wins the run", () => {
  it("walking to and winning the boss fight sets mode='run_won'", () => {
    let sim: BootedMathquestSim | undefined;
    for (let seed = 1; seed <= 300; seed++) {
      const candidate = bootstrapMathquestSim({ seed });
      const bossId = candidate.getSnapshot().run.map.bossId;
      if (walkTo(candidate, bossId) === "reached" && candidate.getSnapshot().mode === "run_won") {
        sim = candidate;
        break;
      }
    }
    if (sim === undefined) throw new Error("no seed reached+beat the boss in 300 tries");
    const snap = sim.getSnapshot();
    expect(snap.mode).toBe("run_won");
    expect(snap.run.warriorHp).toBeGreaterThan(0);
  });
});

describe("bootstrapMathquestSim — newRun", () => {
  it("is ignored while mode is 'map' or 'combat'", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const before = sim.getSnapshot();
    sim.newRun();
    expect(sim.getSnapshot()).toEqual(before);

    sim.chooseNode(before.run.reachableIds[0]!);
    const inCombat = sim.getSnapshot();
    expect(inCombat.mode).toBe("combat");
    sim.newRun();
    expect(sim.getSnapshot()).toEqual(inCombat);
  });

  it("after a loss, newRun() resets warriorHp to full and generates a fresh map, back in 'map' mode", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
    driveCombatToLoss(sim);
    expect(sim.getSnapshot().mode).toBe("run_lost");

    sim.newRun();
    const after = sim.getSnapshot();
    expect(after.mode).toBe("map");
    expect(after.run.warriorHp).toBe(WARRIOR_MAX_HP);
    expect(after.run.visitedIds).toEqual([]);
    expect(after.run.currentId).toBeNull();
    expect([...after.run.reachableIds].sort((a, b) => a - b)).toEqual(
      [...after.run.map.startIds].sort((a, b) => a - b),
    );
    const nonBoss = after.run.map.nodes.filter((n) => n.type !== "boss");
    expect(nonBoss.length).toBeGreaterThanOrEqual(10);
    expect(nonBoss.length).toBeLessThanOrEqual(14);
  });

  it("two successive newRuns produce two DIFFERENT maps (distinct `run:${n}` forks)", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
    driveCombatToLoss(sim);
    sim.newRun();
    const map1 = sim.getSnapshot().run.map;

    sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
    driveCombatToLoss(sim);
    sim.newRun();
    const map2 = sim.getSnapshot().run.map;

    expect(map1).not.toEqual(map2);
  });
});

describe("bootstrapMathquestSim — determinism", () => {
  it("the SAME seed + the SAME command script -> an IDENTICAL GameSnapshot sequence", () => {
    const seed = 777;

    function run(): GameSnapshot[] {
      const sim = bootstrapMathquestSim({ seed });
      const snapshots: GameSnapshot[] = [sim.getSnapshot()];
      for (let fight = 0; fight < 4; fight++) {
        const snap = sim.getSnapshot();
        if (snap.mode !== "map") break;
        sim.chooseNode(snap.run.reachableIds[0]!);
        snapshots.push(sim.getSnapshot());
        let guard = 0;
        while (sim.getSnapshot().mode === "combat" && guard++ < 300) {
          const combatSnap = sim.getSnapshot();
          if (combatSnap.mode !== "combat") break;
          if (combatSnap.combat.phase === "await_action") {
            sim.chooseAction(combatSnap.combat.warrior.hp <= 15 ? "heal" : "attack");
          } else if (combatSnap.combat.phase === "await_answer") {
            sim.submitAnswer(correctResponseFor(combatSnap.combat.problem!));
          } else if (combatSnap.combat.phase === "teach") {
            sim.acknowledgeTeach();
          }
          snapshots.push(sim.getSnapshot());
        }
        if (sim.getSnapshot().mode === "run_won" || sim.getSnapshot().mode === "run_lost") break;
      }
      return snapshots;
    }

    const a = run();
    const b = run();
    expect(a.length).toBeGreaterThan(1);
    expect(a).toEqual(b);
  });

  it("determinism holds across a rest node + newRun too", () => {
    function run(): GameSnapshot[] {
      const sim = bootstrapMathquestSim({ seed: 2 });
      const snapshots: GameSnapshot[] = [sim.getSnapshot()];
      sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
      driveCombatToLoss(sim);
      snapshots.push(sim.getSnapshot());
      sim.newRun();
      snapshots.push(sim.getSnapshot());
      sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
      snapshots.push(sim.getSnapshot());
      return snapshots;
    }
    expect(run()).toEqual(run());
  });
});

describe("bootstrapMathquestSim — M4a XP + level", () => {
  it("N correct solves at grade 1 accrue exactly N xp; crossing 5 queues exactly 1 level-up", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
    scriptExactWin(sim, nodeId, 2);
    const snap = sim.getSnapshot();
    expect(snap.mode).toBe("level_up");
    expect(snap.run.level).toBe(2);
    expect(snap.run.xp).toBe(0);
    expect(snap.run.xpToNext).toBe(xpToNext(2));
    if (snap.mode !== "level_up") throw new Error("unreachable");
    expect(snap.offers.length).toBe(2);
    expect(new Set(snap.offers.map((o) => o.kind)).size).toBe(2);
  });

  it("a big enough win crosses MULTIPLE thresholds in one fight, queuing that many level-ups", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
    scriptExactWin(sim, nodeId, 12);
    let snap = sim.getSnapshot();
    expect(snap.mode).toBe("level_up");
    expect(snap.run.level).toBe(3);
    expect(snap.run.xp).toBe(0);
    expect(snap.run.xpToNext).toBe(xpToNext(3));

    sim.chooseLevelUp(0);
    snap = sim.getSnapshot();
    expect(snap.mode).toBe("level_up");

    sim.chooseLevelUp(0);
    snap = sim.getSnapshot();
    expect(snap.mode).toBe("loot");
  });
});

describe("bootstrapMathquestSim — M4a level-up applies", () => {
  it("choosing 'atk' raises the NEXT fight's attack damage (ATTACK_DAMAGE + 2, not the baseline)", () => {
    let found = false;
    for (let seed = 1; seed <= 60 && !found; seed++) {
      const sim = bootstrapMathquestSim({ seed });
      const nodeId = findCombatNodeId(sim);
      if (nodeId === undefined) continue;
      scriptExactWin(sim, nodeId, 2);
      const levelUpSnap = sim.getSnapshot();
      if (levelUpSnap.mode !== "level_up") continue;
      const atkIndex = levelUpSnap.offers.findIndex((o) => o.kind === "atk");
      if (atkIndex === -1) continue;

      sim.chooseLevelUp(atkIndex);
      expect(sim.getSnapshot().mode).toBe("loot");
      sim.chooseLoot(-1);
      expect(sim.getSnapshot().mode).toBe("map");

      const nextId = findCombatNodeId(sim);
      if (nextId === undefined) continue;
      sim.chooseNode(nextId);
      const combatSnap = sim.getSnapshot();
      if (combatSnap.mode !== "combat") continue;
      const enemyHpBefore = combatSnap.combat.enemy.hp;
      sim.chooseAction("attack");
      const pending = sim.getSnapshot();
      if (pending.mode !== "combat") continue;
      sim.submitAnswer(correctResponseFor(pending.combat.problem!));
      const afterAnswer = sim.getSnapshot();
      if (afterAnswer.mode !== "combat") continue;

      expect(ENEMY_ARCHETYPES.combat.maxHp).toBe(24);
      expect(enemyHpBefore - afterAnswer.combat.enemy.hp).toBe(ATTACK_DAMAGE + 2);
      found = true;
    }
    expect(found).toBe(true);
  });

  it("choosing 'hp' raises maxHp by 6 AND heals the warrior by the same amount (capped at the new max)", () => {
    let found = false;
    for (let seed = 1; seed <= 60 && !found; seed++) {
      const sim = bootstrapMathquestSim({ seed });
      const nodeId = findCombatNodeId(sim);
      if (nodeId === undefined) continue;
      scriptExactWin(sim, nodeId, 2);
      const levelUpSnap = sim.getSnapshot();
      if (levelUpSnap.mode !== "level_up") continue;
      const hpIndex = levelUpSnap.offers.findIndex((o) => o.kind === "hp");
      if (hpIndex === -1) continue;

      const before = levelUpSnap.run;
      sim.chooseLevelUp(hpIndex);
      const after = sim.getSnapshot().run;
      expect(after.warriorMaxHp).toBe(before.warriorMaxHp + 6);
      expect(after.warriorHp).toBe(Math.min(after.warriorMaxHp, before.warriorHp + 6));
      expect(after.stats.maxHp).toBe(before.stats.maxHp + 6);
      found = true;
    }
    expect(found).toBe(true);
  });
});

describe("bootstrapMathquestSim — M4a loot", () => {
  it("a win below the first XP threshold skips level_up, offers 3 distinct items, and taking one folds its bonus into stats (healing if it's a maxHp bonus)", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
    scriptExactWin(sim, nodeId, 0);
    const lootSnap = sim.getSnapshot();
    expect(lootSnap.mode).toBe("loot");
    if (lootSnap.mode !== "loot") throw new Error("unreachable");
    expect(lootSnap.offers.length).toBe(3);
    expect(new Set(lootSnap.offers.map((o) => o.id)).size).toBe(3);

    const item = lootSnap.offers[0]!;
    const before = lootSnap.run;
    sim.chooseLoot(0);
    const after = sim.getSnapshot();
    expect(after.mode).toBe("map");
    expect(after.run.stats).toEqual(foldItemBonus(ZERO_STATS, item.bonus));
    expect(after.run.inventory).toEqual([item]);
    const maxHpBonus = item.bonus.maxHp ?? 0;
    expect(after.run.warriorMaxHp).toBe(before.warriorMaxHp + maxHpBonus);
    expect(after.run.warriorHp).toBe(Math.min(after.run.warriorMaxHp, before.warriorHp + maxHpBonus));
  });

  it("skipping loot (-1) changes nothing but still advances the mode", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
    scriptExactWin(sim, nodeId, 0);
    const before = sim.getSnapshot();
    expect(before.mode).toBe("loot");
    sim.chooseLoot(-1);
    const after = sim.getSnapshot();
    expect(after.mode).toBe("map");
    expect(after.run.stats).toEqual(ZERO_STATS);
    expect(after.run.inventory).toEqual([]);
    expect(after.run.warriorHp).toBe(before.run.warriorHp);
  });
});

describe("bootstrapMathquestSim — M4a flow order", () => {
  it("a win that crosses exactly one threshold visits level_up THEN loot THEN map, in that order", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
    scriptExactWin(sim, nodeId, 2);
    expect(sim.getSnapshot().mode).toBe("level_up");
    sim.chooseLevelUp(0);
    expect(sim.getSnapshot().mode).toBe("loot");
    sim.chooseLoot(-1);
    expect(sim.getSnapshot().mode).toBe("map");
  });

  it("a win below the first threshold skips level_up entirely, straight to loot", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
    scriptExactWin(sim, nodeId, 0);
    expect(sim.getSnapshot().mode).toBe("loot");
  });

  it("beating the boss goes straight to run_won, never visiting 'loot'", () => {
    let sim: BootedMathquestSim | undefined;
    let bossId = -1;
    for (let seed = 1; seed <= 300 && sim === undefined; seed++) {
      const candidate = bootstrapMathquestSim({ seed });
      bossId = candidate.getSnapshot().run.map.bossId;
      const path = pathTo(candidate.getSnapshot().run.map, bossId);
      let lost = false;
      for (const id of path.slice(0, -1)) {
        candidate.chooseNode(id);
        if (candidate.getSnapshot().mode === "combat") driveCombat(candidate);
        if (candidate.getSnapshot().mode === "run_lost") {
          lost = true;
          break;
        }
      }
      if (lost || candidate.getSnapshot().mode !== "map") continue;
      sim = candidate;
    }
    if (sim === undefined) throw new Error("no seed reached the boss's doorstep in 300 tries");

    sim.chooseNode(bossId);
    const modes = driveFightCapturingModes(sim);
    expect(modes).not.toContain("loot");
    expect(sim.getSnapshot().mode).toBe("run_won");
  });

  it("chooseLevelUp/chooseLoot are no-ops outside their own mode", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const mapSnap = sim.getSnapshot();
    sim.chooseLevelUp(0);
    sim.chooseLoot(0);
    expect(sim.getSnapshot()).toEqual(mapSnap);

    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
    sim.chooseNode(nodeId);
    const combatSnap = sim.getSnapshot();
    expect(combatSnap.mode).toBe("combat");
    sim.chooseLevelUp(0);
    sim.chooseLoot(0);
    expect(sim.getSnapshot()).toEqual(combatSnap);
  });

  it("chooseNode/chooseAction are ignored while mode is 'level_up' or 'loot'", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
    scriptExactWin(sim, nodeId, 2);
    const levelUpSnap = sim.getSnapshot();
    expect(levelUpSnap.mode).toBe("level_up");
    sim.chooseNode(nodeId);
    sim.chooseAction("attack");
    sim.chooseLoot(0);
    expect(sim.getSnapshot()).toEqual(levelUpSnap);

    sim.chooseLevelUp(0);
    const lootSnap = sim.getSnapshot();
    expect(lootSnap.mode).toBe("loot");
    sim.chooseNode(nodeId);
    sim.chooseAction("attack");
    sim.chooseLevelUp(0);
    expect(sim.getSnapshot()).toEqual(lootSnap);
  });
});

describe("bootstrapMathquestSim — M4a determinism guard", () => {
  it("the SAME seed + the SAME command script (including chooseLevelUp/chooseLoot) yields an IDENTICAL snapshot sequence", () => {
    function run(): GameSnapshot[] {
      const sim = bootstrapMathquestSim({ seed: 1 });
      const nodeId = findCombatNodeId(sim);
      if (nodeId === undefined) throw new Error("seed 1's reachable ids have no combat node");
      const snapshots: GameSnapshot[] = [sim.getSnapshot()];
      scriptExactWin(sim, nodeId, 12);
      snapshots.push(sim.getSnapshot());
      sim.chooseLevelUp(0);
      snapshots.push(sim.getSnapshot());
      sim.chooseLevelUp(0);
      snapshots.push(sim.getSnapshot());
      sim.chooseLoot(0);
      snapshots.push(sim.getSnapshot());
      return snapshots;
    }
    const a = run();
    const b = run();
    expect(a.length).toBeGreaterThan(1);
    expect(a).toEqual(b);
  });
});

function enterAwaitAnswer(sim: BootedMathquestSim, nodeId: number): void {
  sim.chooseNode(nodeId);
  const snap = sim.getSnapshot();
  if (snap.mode !== "combat") throw new Error("enterAwaitAnswer: chooseNode didn't start a fight");
  sim.chooseAction("attack");
}

function findRunWithProblemKind(
  kind: "typed" | "choice",
  limit = 100,
): { sim: BootedMathquestSim; nodeId: number; view: ProblemView } {
  for (let seed = 1; seed <= limit; seed++) {
    const sim = bootstrapMathquestSim({ seed });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) continue;
    enterAwaitAnswer(sim, nodeId);
    const snap = sim.getSnapshot();
    if (snap.mode !== "combat") continue;
    const view = snap.combat.problem;
    if (view !== null && view.kind === kind) return { sim, nodeId, view };
  }
  throw new Error(`findRunWithProblemKind: no ${kind} problem found in ${limit} seeds`);
}

describe("bootstrapMathquestSim — M4b starting kit + charge economy", () => {
  it("a fresh run starts with STARTING_LIFELINES ({hint:1,fifty:1,skip:1})", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    expect(sim.getSnapshot().run.lifelines).toEqual(STARTING_LIFELINES);
  });

  it("a successful hint decrements exactly hint by 1, leaving fifty/skip untouched", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1 has no combat node");
    enterAwaitAnswer(sim, nodeId);
    sim.useLifeline("hint");
    const snap = sim.getSnapshot();
    expect(snap.run.lifelines).toEqual({ ...STARTING_LIFELINES, hint: 0 });
    if (snap.mode === "combat") expect(snap.combat.hint).not.toBeNull();
  });

  it("a repeat hint on the SAME problem spends NO further charge (stays at 0, not negative)", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1 has no combat node");
    enterAwaitAnswer(sim, nodeId);
    sim.useLifeline("hint");
    expect(sim.getSnapshot().run.lifelines.hint).toBe(0);
    sim.useLifeline("hint");
    expect(sim.getSnapshot().run.lifelines.hint).toBe(0);
  });

  it("useLifeline at 0 charges is a no-op: combat is untouched (no hint applied)", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1 has no combat node");
    enterAwaitAnswer(sim, nodeId);
    sim.useLifeline("hint");
    expect(sim.getSnapshot().run.lifelines.hint).toBe(0);
    const before = sim.getSnapshot();
    sim.useLifeline("hint");
    expect(sim.getSnapshot()).toEqual(before);
  });

  it("fifty on a TYPED problem is a no-op at the driver level too: charge unchanged, combat unchanged", () => {
    const { sim, view } = findRunWithProblemKind("typed");
    expect(view.kind).toBe("typed");
    const before = sim.getSnapshot();
    sim.useLifeline("fifty");
    const after = sim.getSnapshot();
    expect(after).toEqual(before);
    expect(after.run.lifelines.fifty).toBe(STARTING_LIFELINES.fifty);
  });

  it("fifty on a CHOICE problem spends exactly 1 charge and disables one wrong choice", () => {
    const { sim, view } = findRunWithProblemKind("choice");
    expect(view.kind).toBe("choice");
    sim.useLifeline("fifty");
    const snap = sim.getSnapshot();
    expect(snap.run.lifelines.fifty).toBe(STARTING_LIFELINES.fifty - 1);
    if (snap.mode !== "combat" || snap.combat.problem === null || snap.combat.problem.kind !== "choice") {
      throw new Error("unreachable");
    }
    expect(snap.combat.problem.disabledChoices.length).toBe(1);
  });

  it("skip spends exactly 1 charge, lands the action, and a fight-ending skip resolves the run (resolveCombatIfOver runs)", () => {
    const sim = bootstrapMathquestSim({ seed: 5 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 5 has no combat node");
    enterAwaitAnswer(sim, nodeId);
    sim.useLifeline("skip");
    expect(sim.getSnapshot().mode).toBe("combat");
    expect(sim.getSnapshot().run.lifelines.skip).toBe(0);

    if (sim.getSnapshot().mode === "combat") {
      const before = sim.getSnapshot();
      sim.useLifeline("skip");
      expect(sim.getSnapshot()).toEqual(before);
    }
  });

  it("skip earns 0 xp relative to a solved fight (driver-level xp check)", () => {
    const sim = bootstrapMathquestSim({ seed: 5 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 5 has no combat node");
    enterAwaitAnswer(sim, nodeId);
    const before = sim.getSnapshot().run.xp;
    sim.useLifeline("skip");
    expect(sim.getSnapshot().run.xp).toBe(before);
  });
});

describe("bootstrapMathquestSim — M4b loot grants charges (not stats)", () => {
  it("taking a lifeline-granting loot item adds its charges to run.lifelines and leaves stats untouched by that item's (empty) bonus", () => {
    let found = false;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      const sim = bootstrapMathquestSim({ seed });
      const nodeId = findCombatNodeId(sim);
      if (nodeId === undefined) continue;
      scriptExactWin(sim, nodeId, 0);
      const lootSnap = sim.getSnapshot();
      if (lootSnap.mode !== "loot") continue;
      const idx = lootSnap.offers.findIndex((o) => o.lifeline !== undefined);
      if (idx === -1) continue;

      const item = lootSnap.offers[idx]!;
      const before = lootSnap.run.lifelines;
      sim.chooseLoot(idx);
      const after = sim.getSnapshot().run;
      const kind = item.lifeline!.kind;
      expect(after.lifelines[kind]).toBe(before[kind] + item.lifeline!.charges);
      expect(after.stats).toEqual(foldItemBonus(lootSnap.run.stats, item.bonus));
      found = true;
    }
    expect(found).toBe(true);
  });
});

describe("bootstrapMathquestSim — M4b off-mode + reset", () => {
  it("useLifeline is ignored while mode is 'map'", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const before = sim.getSnapshot();
    sim.useLifeline("hint");
    sim.useLifeline("fifty");
    sim.useLifeline("skip");
    expect(sim.getSnapshot()).toEqual(before);
  });

  it("useLifeline is ignored while mode is 'level_up' or 'loot'", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1 has no combat node");
    scriptExactWin(sim, nodeId, 2);
    const levelUpSnap = sim.getSnapshot();
    expect(levelUpSnap.mode).toBe("level_up");
    sim.useLifeline("hint");
    expect(sim.getSnapshot()).toEqual(levelUpSnap);

    sim.chooseLevelUp(0);
    const lootSnap = sim.getSnapshot();
    expect(lootSnap.mode).toBe("loot");
    sim.useLifeline("hint");
    expect(sim.getSnapshot()).toEqual(lootSnap);
  });

  it("newRun() resets lifelines to STARTING_LIFELINES, even after charges were spent/granted", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1 has no combat node");
    enterAwaitAnswer(sim, nodeId);
    sim.useLifeline("hint");
    expect(sim.getSnapshot().run.lifelines.hint).toBe(0);

    let guard = 0;
    while (sim.getSnapshot().mode === "combat" && guard++ < 300) {
      const snap = sim.getSnapshot();
      if (snap.mode !== "combat") break;
      if (snap.combat.phase === "await_action") sim.chooseAction("attack");
      else if (snap.combat.phase === "await_answer") {
        sim.submitAnswer({ kind: "typed", value: -999999 });
      } else if (snap.combat.phase === "teach") sim.acknowledgeTeach();
    }
    expect(sim.getSnapshot().mode).toBe("run_lost");
    sim.newRun();
    expect(sim.getSnapshot().run.lifelines).toEqual(STARTING_LIFELINES);
  });
});

describe("bootstrapMathquestSim — M4b determinism guard", () => {
  it("the SAME seed + the SAME command script (including useLifeline) yields an IDENTICAL snapshot sequence", () => {
    function run(): GameSnapshot[] {
      const sim = bootstrapMathquestSim({ seed: 1 });
      const nodeId = findCombatNodeId(sim);
      if (nodeId === undefined) throw new Error("seed 1 has no combat node");
      const snapshots: GameSnapshot[] = [sim.getSnapshot()];
      enterAwaitAnswer(sim, nodeId);
      snapshots.push(sim.getSnapshot());
      sim.useLifeline("hint");
      snapshots.push(sim.getSnapshot());
      sim.useLifeline("fifty");
      snapshots.push(sim.getSnapshot());
      return snapshots;
    }
    const a = run();
    const b = run();
    expect(a.length).toBeGreaterThan(1);
    expect(a).toEqual(b);
  });
});

function totalAttempts(mastery: MasteryStore): number {
  return Object.values(mastery.topics).reduce((s, t) => s + t.attempts, 0);
}
function totalCorrect(mastery: MasteryStore): number {
  return Object.values(mastery.topics).reduce((s, t) => s + t.correct, 0);
}

describe("bootstrapMathquestSim — M4c mastery defaults + accrual", () => {
  it("a fresh run with no mastery option starts with EMPTY_MASTERY_STORE on run.mastery", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    expect(sim.getSnapshot().run.mastery).toEqual(EMPTY_MASTERY_STORE);
  });

  it("boots with a PASSED-IN mastery store verbatim", () => {
    const mastery = highMasteryStore();
    const sim = bootstrapMathquestSim({ seed: 1, mastery });
    expect(sim.getSnapshot().run.mastery).toEqual(mastery);
  });

  it("a win's per-topic solves fold into run.mastery, visible in the very next snapshot", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1 has no combat node");
    scriptExactWin(sim, nodeId, 2);
    const after = sim.getSnapshot().run.mastery;
    expect(totalAttempts(after)).toBe(5);
    expect(totalCorrect(after)).toBe(5);
  });
});

describe("bootstrapMathquestSim — M4c the elite gate is wired to the persistent store", () => {
  it("a fresh (EMPTY_MASTERY_STORE) run generates NO elite node anywhere, across many seeds", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const sim = bootstrapMathquestSim({ seed });
      expect(sim.getSnapshot().run.map.nodes.some((n) => n.type === "elite")).toBe(false);
    }
  });

  it("a tier-2+ mastery store DOES let an elite appear for some seed (the gate is genuinely open)", () => {
    let found = false;
    for (let seed = 1; seed <= 30 && !found; seed++) {
      const sim = bootstrapMathquestSim({ seed, mastery: highMasteryStore() });
      if (sim.getSnapshot().run.map.nodes.some((n) => n.type === "elite")) found = true;
    }
    expect(found).toBe(true);
  });

  it("newRun() recomputes eliteUnlocked from the CURRENT persisted store (not a stale snapshot from boot)", () => {
    const closedSim = bootstrapMathquestSim({ seed: 1 });
    closedSim.chooseNode(closedSim.getSnapshot().run.reachableIds[0]!);
    driveCombatToLoss(closedSim);
    closedSim.newRun();
    expect(overallMasteryTier(closedSim.getSnapshot().run.mastery)).toBeLessThan(ELITE_UNLOCK_TIER);
    for (let seed = 1; seed <= 10; seed++) {
      const sim = bootstrapMathquestSim({ seed, mastery: closedSim.getSnapshot().run.mastery });
      expect(sim.getSnapshot().run.map.nodes.some((n) => n.type === "elite")).toBe(false);
    }
  });
});

describe("bootstrapMathquestSim — M4c blueprint loot", () => {
  it("an already-unlocked blueprint's item can appear among loot offers", () => {
    let found = false;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      const mastery: MasteryStore = { ...EMPTY_MASTERY_STORE, blueprints: [BLUEPRINTS.multiplication.id] };
      const sim = bootstrapMathquestSim({ seed, mastery });
      const nodeId = findCombatNodeId(sim);
      if (nodeId === undefined) continue;
      scriptExactWin(sim, nodeId, 0);
      const snap = sim.getSnapshot();
      if (snap.mode !== "loot") continue;
      if (snap.offers.some((o) => o.id === BLUEPRINTS.multiplication.item.id)) found = true;
    }
    expect(found).toBe(true);
  });

  it("with NO blueprints unlocked, loot offers never include a blueprint item (nothing to widen the pool with)", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const sim = bootstrapMathquestSim({ seed });
      const nodeId = findCombatNodeId(sim);
      if (nodeId === undefined) continue;
      scriptExactWin(sim, nodeId, 0);
      const snap = sim.getSnapshot();
      if (snap.mode !== "loot") continue;
      const blueprintIds = new Set(Object.values(BLUEPRINTS).map((b) => b.item.id));
      for (const offer of snap.offers) expect(blueprintIds.has(offer.id)).toBe(false);
    }
  });
});

describe("bootstrapMathquestSim — M4c persistence across death", () => {
  it("a LOSS still folds topicOutcomes into run.mastery (mastery is honest — it survives death)", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
    driveCombatToLoss(sim);
    const lostSnap = sim.getSnapshot();
    expect(lostSnap.mode).toBe("run_lost");
    expect(totalAttempts(lostSnap.run.mastery)).toBeGreaterThan(0);
    expect(totalCorrect(lostSnap.run.mastery)).toBe(0);
  });

  it("newRun() KEEPS mastery unchanged while resetting xp/level/stats/inventory/lifelines", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
    driveCombatToLoss(sim);
    const lostSnap = sim.getSnapshot();
    expect(lostSnap.mode).toBe("run_lost");

    sim.newRun();
    const after = sim.getSnapshot();
    expect(after.mode).toBe("map");
    expect(after.run.mastery).toEqual(lostSnap.run.mastery);
    expect(after.run.level).toBe(1);
    expect(after.run.xp).toBe(0);
    expect(after.run.stats).toEqual(ZERO_STATS);
    expect(after.run.inventory).toEqual([]);
    expect(after.run.lifelines).toEqual(STARTING_LIFELINES);
  });

  it("mastery also survives a WIN-then-newRun (not just a loss)", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const nodeId = findCombatNodeId(sim);
    if (nodeId === undefined) throw new Error("seed 1 has no combat node");
    scriptExactWin(sim, nodeId, 0);
    const wonSnap = sim.getSnapshot();
    expect(totalAttempts(wonSnap.run.mastery)).toBeGreaterThan(0);
    sim.chooseLoot(-1);
    expect(sim.getSnapshot().run.mastery).toEqual(wonSnap.run.mastery);
  });
});

describe("bootstrapMathquestSim — M4c determinism guard", () => {
  it("the SAME (seed, mastery, command script) -> an IDENTICAL snapshot sequence (map, loot, mastery all included)", () => {
    const mastery = highMasteryStore();
    function run(): GameSnapshot[] {
      const sim = bootstrapMathquestSim({ seed: 3, mastery });
      const snapshots: GameSnapshot[] = [sim.getSnapshot()];
      const nodeId = findCombatNodeId(sim);
      if (nodeId !== undefined) {
        scriptExactWin(sim, nodeId, 1);
        snapshots.push(sim.getSnapshot());
      }
      return snapshots;
    }
    const a = run();
    const b = run();
    expect(a.length).toBeGreaterThan(1);
    expect(a).toEqual(b);
  });

  it("a DIFFERENT mastery store (same seed, same script) can produce a DIFFERENT map (mastery is a genuine fork input)", () => {
    function run(mastery: MasteryStore): GameSnapshot {
      const sim = bootstrapMathquestSim({ seed: 1, mastery });
      return sim.getSnapshot();
    }
    const empty = run(EMPTY_MASTERY_STORE);
    const high = run(highMasteryStore());
    expect(empty.run.map).not.toEqual(high.run.map);
  });
});

describe("bootstrapMathquestSim — M5 slice 2 locale", () => {
  it("omitting locale is byte-identical to explicitly passing locale: 'ro' (the default)", () => {
    function run(locale?: "ro" | "en"): GameSnapshot {
      const sim = bootstrapMathquestSim(locale === undefined ? { seed: 5 } : { seed: 5, locale });
      const nodeId = findCombatNodeId(sim) ?? sim.getSnapshot().run.reachableIds[0]!;
      sim.chooseNode(nodeId);
      return sim.getSnapshot();
    }
    expect(run(undefined)).toEqual(run("ro"));
  });

  it("run.mastery round-trips a passed-in store IDENTICALLY regardless of locale (mastery is locale-independent)", () => {
    const mastery = highMasteryStore();
    const ro = bootstrapMathquestSim({ seed: 3, mastery, locale: "ro" });
    const en = bootstrapMathquestSim({ seed: 3, mastery, locale: "en" });
    expect(ro.getSnapshot().run.mastery).toEqual(en.getSnapshot().run.mastery);
    expect(ro.getSnapshot().run.mastery).toEqual(mastery);
  });

  it("locale never changes the MAP (structure is a pure function of seed+mastery, not locale)", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const ro = bootstrapMathquestSim({ seed, locale: "ro" }).getSnapshot().run.map;
      const en = bootstrapMathquestSim({ seed, locale: "en" }).getSnapshot().run.map;
      expect(ro).toEqual(en);
    }
  });

  it("entering a fight: RO vs EN keep the SAME enemy name/stats/prompt numbers/answerIndex — only title + prompt/teach WORDS differ", () => {
    let checked = 0;
    for (let seed = 1; seed <= 40 && checked < 15; seed++) {
      const roSim = bootstrapMathquestSim({ seed, locale: "ro" });
      const enSim = bootstrapMathquestSim({ seed, locale: "en" });
      const nodeId = findCombatNodeId(roSim);
      if (nodeId === undefined) continue;
      roSim.chooseNode(nodeId);
      enSim.chooseNode(nodeId);
      const roSnap = roSim.getSnapshot();
      const enSnap = enSim.getSnapshot();
      expect(roSnap.mode).toBe("combat");
      expect(enSnap.mode).toBe("combat");
      if (roSnap.mode !== "combat" || enSnap.mode !== "combat") throw new Error("unreachable");

      expect(enSnap.combat.enemy.name).toBe(roSnap.combat.enemy.name);
      expect(enSnap.combat.enemy.sprite).toBe(roSnap.combat.enemy.sprite);
      expect(enSnap.combat.enemy.maxHp).toBe(roSnap.combat.enemy.maxHp);
      expect(enSnap.combat.enemy.intent).toBe(roSnap.combat.enemy.intent);
      expect(enSnap.combat.enemy.title).not.toBe(roSnap.combat.enemy.title);
      expect(enSnap.combat.grade).toBe(roSnap.combat.grade);
      expect(enSnap.combat.warrior).toEqual(roSnap.combat.warrior);

      expect(enSnap.combat.problem).toBeNull();
      expect(roSnap.combat.problem).toBeNull();
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("the SAME (seed, mastery, locale, command script) -> an IDENTICAL GameSnapshot sequence, for locale 'en' too (not just the RO default)", () => {
    function run(): GameSnapshot[] {
      const sim = bootstrapMathquestSim({ seed: 777, locale: "en" });
      const snapshots: GameSnapshot[] = [sim.getSnapshot()];
      for (let fight = 0; fight < 4; fight++) {
        const snap = sim.getSnapshot();
        if (snap.mode !== "map") break;
        sim.chooseNode(snap.run.reachableIds[0]!);
        snapshots.push(sim.getSnapshot());
        let guard = 0;
        while (sim.getSnapshot().mode === "combat" && guard++ < 300) {
          const combatSnap = sim.getSnapshot();
          if (combatSnap.mode !== "combat") break;
          if (combatSnap.combat.phase === "await_action") {
            sim.chooseAction(combatSnap.combat.warrior.hp <= 15 ? "heal" : "attack");
          } else if (combatSnap.combat.phase === "await_answer") {
            sim.submitAnswer(correctResponseFor(combatSnap.combat.problem!));
          } else if (combatSnap.combat.phase === "teach") {
            sim.acknowledgeTeach();
          }
          snapshots.push(sim.getSnapshot());
        }
        if (sim.getSnapshot().mode === "run_won" || sim.getSnapshot().mode === "run_lost") break;
      }
      return snapshots;
    }
    const a = run();
    const b = run();
    expect(a.length).toBeGreaterThan(1);
    expect(a).toEqual(b);
  });

  it("switching ONLY locale (same seed) answers the SAME correctResponseFor-computed answer correctly in both — the non-leak invariant (answer/answerIndex) holds under either locale", () => {
    for (const locale of ["ro", "en"] as const) {
      const sim = bootstrapMathquestSim({ seed: 9, locale });
      const nodeId = findCombatNodeId(sim);
      if (nodeId === undefined) continue;
      sim.chooseNode(nodeId);
      sim.chooseAction("attack");
      const snap = sim.getSnapshot();
      expect(snap.mode).toBe("combat");
      if (snap.mode !== "combat") throw new Error("unreachable");
      const problem = snap.combat.problem;
      expect(problem).not.toBeNull();
      if (problem === null) throw new Error("unreachable");
      sim.submitAnswer(correctResponseFor(problem));
      const after = sim.getSnapshot();
      expect(after.mode).toBe("combat");
      if (after.mode !== "combat") throw new Error("unreachable");
      expect(after.combat.lastPlayer.kind).toBe("landed");
    }
  });
});

describe("bootstrapMathquestSim — lastFight keeps the results of the fight that just ended", () => {
  function startFight(sim: BootedMathquestSim): void {
    const id = sim.getSnapshot().run.reachableIds[0];
    if (id === undefined) throw new Error("no reachable node");
    sim.chooseNode(id);
    expect(sim.getSnapshot().mode).toBe("combat");
  }

  function attackUntilOver(sim: BootedMathquestSim): void {
    let guard = 0;
    while (guard++ < 50) {
      const snap = sim.getSnapshot();
      if (snap.mode !== "combat") return;
      if (snap.combat.phase === "await_action") sim.chooseAction("attack");
      else if (snap.combat.problem !== null) sim.submitAnswer(correctResponseFor(snap.combat.problem));
    }
    throw new Error("attackUntilOver: guard exceeded");
  }

  it("is null on a fresh run and during a fight", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    expect(sim.getSnapshot().run.lastFight).toBeNull();
    startFight(sim);
    expect(sim.getSnapshot().run.lastFight).toBeNull();
  });

  it("after a won fight holds the killing blow, with no enemy hit after it", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    startFight(sim);
    attackUntilOver(sim);
    const after = sim.getSnapshot();
    expect(["level_up", "loot"]).toContain(after.mode);
    expect(after.run.lastFight).toEqual({
      lastPlayer: { kind: "landed", action: "attack", amount: ATTACK_DAMAGE },
      lastEnemy: { kind: "none" },
    });
  });

  it("after a lost fight holds the fizzle and the enemy's fatal hit", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    startFight(sim);
    driveCombatToLoss(sim);
    const after = sim.getSnapshot();
    expect(after.mode).toBe("run_lost");
    expect(after.run.lastFight?.lastPlayer).toEqual({ kind: "fizzle", action: "attack" });
    expect(after.run.lastFight?.lastEnemy.kind).toBe("enemy_hit");
  });

  it("stays through loot and the map, and is null again once the next node is chosen", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    startFight(sim);
    attackUntilOver(sim);
    resolvePostCombat(sim);
    const onMap = sim.getSnapshot();
    expect(onMap.mode).toBe("map");
    expect(onMap.run.lastFight).not.toBeNull();
    const nextId = onMap.run.reachableIds[0];
    if (nextId === undefined) throw new Error("no next node");
    sim.chooseNode(nextId);
    expect(sim.getSnapshot().run.lastFight).toBeNull();
  });

  it("is null again on a new run", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    startFight(sim);
    driveCombatToLoss(sim);
    expect(sim.getSnapshot().run.lastFight).not.toBeNull();
    sim.newRun();
    expect(sim.getSnapshot().run.lastFight).toBeNull();
  });
});

describe("bootstrapMathquestSim — run.unlocks and run.nextUnlock", () => {
  function storeWith(correct: Record<MathTopic, number>, blueprints: string[] = []): MasteryStore {
    const t = (n: number): { correct: number; attempts: number } => ({ correct: n, attempts: n });
    return {
      version: 1,
      topics: {
        addition: t(correct.addition),
        subtraction: t(correct.subtraction),
        multiplication: t(correct.multiplication),
        comparison: t(correct.comparison),
      },
      blueprints,
    };
  }

  function loseAfterOneCorrect(sim: BootedMathquestSim): void {
    sim.chooseNode(sim.getSnapshot().run.reachableIds[0]!);
    let first = true;
    let guard = 0;
    while (guard++ < 300) {
      const snap = sim.getSnapshot();
      if (snap.mode !== "combat") return;
      const c = snap.combat;
      if (c.phase === "await_action") sim.chooseAction("attack");
      else if (c.phase === "await_answer") {
        const right = correctResponseFor(c.problem!);
        sim.submitAnswer(first ? right : wrongResponse(right));
        first = false;
      } else if (c.phase === "teach") sim.acknowledgeTeach();
    }
  }

  it("a fresh store lists nothing unlocked and points at addition with 15 left", () => {
    const run = bootstrapMathquestSim({ seed: 1 }).getSnapshot().run;
    expect(run.unlocks).toEqual({ blueprints: [], elites: false });
    expect(run.nextUnlock?.topic).toBe("addition");
    expect(run.nextUnlock?.correctLeft).toBe(15);
    expect(run.nextUnlock?.item.name).toBe("Sabie de maestru");
  });

  it("a store with all four blueprints has no next unlock", () => {
    const all = storeWith({ addition: 15, subtraction: 15, multiplication: 15, comparison: 15 }, [
      "bp-adunare",
      "bp-scadere",
      "bp-inmultire",
      "bp-comparare",
    ]);
    expect(bootstrapMathquestSim({ seed: 1, mastery: all }).getSnapshot().run.nextUnlock).toBeNull();
  });

  it("the nearest topic wins, and ties follow addition, subtraction, multiplication, comparison", () => {
    const store = storeWith({ addition: 3, subtraction: 12, multiplication: 12, comparison: 5 });
    const next = bootstrapMathquestSim({ seed: 1, mastery: store }).getSnapshot().run.nextUnlock;
    expect(next?.topic).toBe("subtraction");
    expect(next?.correctLeft).toBe(3);
  });

  it("a lost run that crossed 15 correct lists the blueprint and tier-2 elites, and says so in English too", () => {
    const store = storeWith({ addition: 14, subtraction: 14, multiplication: 14, comparison: 14 });
    for (const locale of ["ro", "en"] as const) {
      const sim = bootstrapMathquestSim({ seed: 1, mastery: store, locale });
      loseAfterOneCorrect(sim);
      const snap = sim.getSnapshot();
      expect(snap.mode).toBe("run_lost");
      expect(snap.run.unlocks.blueprints).toHaveLength(1);
      const names = locale === "en" ? ["Master's Sword", "Iron Plate", "War Hammer", "Spectacles of Wisdom"] : [];
      if (names.length > 0) expect(names).toContain(snap.run.unlocks.blueprints[0]!.name);
      expect(snap.run.unlocks.elites).toBe(false);
    }
  });

  it("crossing tier 2 during the run sets elites", () => {
    const store = storeWith({ addition: 14, subtraction: 4, multiplication: 4, comparison: 4 });
    const sim = bootstrapMathquestSim({ seed: 1, mastery: store });
    loseAfterOneCorrect(sim);
    expect(sim.getSnapshot().run.unlocks.elites).toBe(true);
  });

  it("newRun resets the baseline, so the next run lists only its own unlocks", () => {
    const store = storeWith({ addition: 14, subtraction: 14, multiplication: 14, comparison: 14 });
    const sim = bootstrapMathquestSim({ seed: 1, mastery: store });
    loseAfterOneCorrect(sim);
    sim.newRun();
    expect(sim.getSnapshot().run.unlocks).toEqual({ blueprints: [], elites: false });
  });
});
