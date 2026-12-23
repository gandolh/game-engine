import { describe, expect, it } from "vitest";
import { createRng } from "@engine/core";
import { correctResponseFor } from "../balance/simulated-player";
import type { Grade } from "../combat/types";
import { bootstrapMathquestSim, type BootedMathquestSim } from "../sim-bootstrap";
import {
  ALL_CLASSES,
  CLASS_RECORD_STORAGE_KEY,
  FRESH_CLASS_RECORD,
  markClassWon,
  mergeClassRecords,
  parseClassRecord,
  type ClassRecord,
} from "./classes";
import { generateMap } from "./map";
import { EMPTY_MASTERY_STORE, type MasteryStore } from "./mastery";

describe("the class record", () => {
  it("parses a good record", () => {
    expect(parseClassRecord(JSON.stringify({ last: 3, won: [1, 2] }))).toEqual({ last: 3, won: [1, 2] });
  });

  it("keeps what is sound in a partial record: a bad last reads as I, bad won entries are dropped", () => {
    expect(parseClassRecord(JSON.stringify({ last: 2 }))).toEqual({ last: 2, won: [] });
    expect(parseClassRecord(JSON.stringify({ won: [4, 2, 2, 9, "3", null] }))).toEqual({ last: 1, won: [2, 4] });
    expect(parseClassRecord(JSON.stringify({ last: 7, won: "all" }))).toEqual({ last: 1, won: [] });
  });

  it("reads anything broken as a new player's record", () => {
    for (const raw of [null, "", "{", "null", "42", '"x"', "[]", "true"]) {
      expect(parseClassRecord(raw)).toEqual(FRESH_CLASS_RECORD);
    }
    expect(FRESH_CLASS_RECORD).toEqual({ last: 1, won: [] });
  });

  it("marks a won class once, in class order", () => {
    const record: ClassRecord = { last: 3, won: [4] };
    expect(markClassWon(record, 2)).toEqual({ last: 3, won: [2, 4] });
    expect(markClassWon(markClassWon(record, 2), 2)).toEqual({ last: 3, won: [2, 4] });
  });

  it("is stored under its own key, apart from the mastery store", () => {
    expect(CLASS_RECORD_STORAGE_KEY).toBe("mathquest.classes.v1");
  });
});

describe("generateMap: the run's top class", () => {
  it("class IV is the fixed ladder, draw for draw", () => {
    for (let seed = 1; seed <= 12; seed++) {
      for (const eliteUnlocked of [true, false]) {
        const ladder = generateMap(createRng(seed).fork("map"), { eliteUnlocked });
        expect(generateMap(createRng(seed).fork("map"), { eliteUnlocked, topClass: 4 })).toEqual(ladder);
      }
    }
  });

  it("class I has no row above I except elites at II, and the boss at I", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const map = generateMap(createRng(seed).fork("map"), { topClass: 1 });
      for (const node of map.nodes) {
        if (node.type === "elite") expect(node.grade).toBe(2);
        else expect(node.grade).toBe(1);
      }
    }
  });

  it("the boss sits at the chosen class, and no row is above it but an elite one class up", () => {
    for (const cls of ALL_CLASSES) {
      for (let seed = 1; seed <= 10; seed++) {
        const map = generateMap(createRng(seed).fork("map"), { topClass: cls });
        expect(map.nodes.find((n) => n.id === map.bossId)?.grade).toBe(cls);
        for (const node of map.nodes) {
          const cap = node.type === "elite" ? Math.min(4, cls + 1) : cls;
          expect(node.grade).toBeLessThanOrEqual(cap);
        }
      }
    }
  });

  it("the class moves no draw: the same seed gives the same layout at every class", () => {
    const shape = (cls: Grade) =>
      generateMap(createRng(5).fork("map"), { topClass: cls }).nodes.map((n) => [n.id, n.type, n.row, n.col, n.next]);
    for (const cls of ALL_CLASSES) expect(shape(cls)).toEqual(shape(4));
  });
});

/** Plays every fight right with Atacă (Vindecă when low) and takes the first offer, until the run ends. */
function playOut(sim: BootedMathquestSim): "run_won" | "run_lost" {
  for (let i = 0; i < 5000; i++) {
    const snap = sim.getSnapshot();
    switch (snap.mode) {
      case "choose_class":
        throw new Error("playOut: pick the class first");
      case "map": {
        const id = [...snap.run.reachableIds].sort((a, b) => a - b)[0];
        if (id === undefined) throw new Error("no reachable node");
        sim.chooseNode(id);
        break;
      }
      case "combat": {
        const c = snap.combat;
        if (c.phase === "await_action") sim.chooseAction(c.warrior.hp < 12 ? "heal" : "attack");
        else if (c.phase === "teach") sim.acknowledgeTeach();
        else if (c.problem !== null) sim.submitAnswer(correctResponseFor(c.problem));
        break;
      }
      case "level_up":
        sim.chooseLevelUp(0);
        break;
      case "rest":
        sim.chooseRest("heal");
        break;
      case "loot":
        sim.chooseLoot(0);
        break;
      case "run_won":
      case "run_lost":
        return snap.mode;
    }
  }
  throw new Error("playOut: the run did not end");
}

describe("the run starts on the class pick (sim-bootstrap)", () => {
  it("without a record the sim boots onto the fixed ladder and a new run skips the pick, as before", () => {
    const sim = bootstrapMathquestSim({ seed: 3 });
    const snap = sim.getSnapshot();
    expect(snap.mode).toBe("map");
    expect(snap.run.classes).toBeNull();
    expect(snap.run.map.nodes.find((n) => n.id === snap.run.map.bossId)?.grade).toBe(4);
    sim.chooseClass(1);
    expect(sim.getSnapshot()).toEqual(snap);
    playOut(sim);
    sim.newRun();
    expect(sim.getSnapshot().mode).toBe("map");
  });

  it("with a record the sim waits on choose_class with no map, and ignores other commands there", () => {
    const sim = bootstrapMathquestSim({ seed: 3, classes: { last: 2, won: [] } });
    const snap = sim.getSnapshot();
    expect(snap.mode).toBe("choose_class");
    expect(snap.run.classes).toEqual({ last: 2, won: [] });
    expect(snap.run.map.nodes).toEqual([]);
    sim.chooseNode(0);
    sim.chooseClass(7 as Grade);
    expect(sim.getSnapshot()).toEqual(snap);
  });

  it("picking class IV gives the fixed ladder's run, draw for draw", () => {
    for (const seed of [1, 7, 19]) {
      const ladder = bootstrapMathquestSim({ seed });
      const picked = bootstrapMathquestSim({ seed, classes: FRESH_CLASS_RECORD });
      picked.chooseClass(4);
      expect(picked.getSnapshot().run.map).toEqual(ladder.getSnapshot().run.map);
      expect(playOut(picked)).toBe(playOut(ladder));
      const a = ladder.getSnapshot();
      const b = picked.getSnapshot();
      expect({ ...b.run, classes: null }).toEqual(a.run);
    }
  });

  it("picking a class sets last and puts the boss at that class; a new run returns to the pick", () => {
    const sim = bootstrapMathquestSim({ seed: 4, classes: FRESH_CLASS_RECORD });
    sim.chooseClass(3);
    const snap = sim.getSnapshot();
    expect(snap.mode).toBe("map");
    expect(snap.run.classes?.last).toBe(3);
    expect(snap.run.map.nodes.find((n) => n.id === snap.run.map.bossId)?.grade).toBe(3);
    playOut(sim);
    sim.newRun();
    const next = sim.getSnapshot();
    expect(next.mode).toBe("choose_class");
    expect(next.run.map.nodes).toEqual([]);
    expect(next.run.classes?.last).toBe(3);
  });

  it("a won run marks its class with a star, and a lost one doesn't", () => {
    let won = false;
    let lost = false;
    for (let seed = 1; seed <= 30 && !(won && lost); seed++) {
      const sim = bootstrapMathquestSim({ seed, classes: { last: 1, won: [3] } });
      sim.chooseClass(1);
      const end = playOut(sim);
      const record = sim.getSnapshot().run.classes;
      if (end === "run_won") {
        expect(record).toEqual({ last: 1, won: [1, 3] });
        won = true;
      } else {
        expect(record).toEqual({ last: 1, won: [3] });
        lost = true;
      }
    }
    expect(won).toBe(true);
  });

  it("at class I the next unlock never points at multiplication", () => {
    const store: MasteryStore = {
      ...EMPTY_MASTERY_STORE,
      topics: { ...EMPTY_MASTERY_STORE.topics, multiplication: { correct: 9, attempts: 9 } },
    };
    const ladder = bootstrapMathquestSim({ seed: 2, mastery: store });
    expect(ladder.getSnapshot().run.nextUnlock?.topic).toBe("multiplication");
    const classI = bootstrapMathquestSim({ seed: 2, mastery: store, classes: FRESH_CLASS_RECORD });
    classI.chooseClass(1);
    expect(classI.getSnapshot().run.nextUnlock?.topic).not.toBe("multiplication");
    const classII = bootstrapMathquestSim({ seed: 2, mastery: store, classes: FRESH_CLASS_RECORD });
    classII.chooseClass(2);
    expect(classII.getSnapshot().run.nextUnlock?.topic).toBe("multiplication");
  });
});

describe("mergeClassRecords", () => {
  it("keeps the class won on each side, once each, and the last class of the one being saved", () => {
    expect(mergeClassRecords({ last: 4, won: [4, 2] }, { last: 1, won: [1, 2] })).toEqual({ last: 1, won: [1, 2, 4] });
  });

  it("changes nothing when the stored record is empty, as a broken one reads", () => {
    const own: ClassRecord = { last: 3, won: [3] };
    expect(mergeClassRecords(parseClassRecord("{broken"), own)).toEqual(own);
  });
});
