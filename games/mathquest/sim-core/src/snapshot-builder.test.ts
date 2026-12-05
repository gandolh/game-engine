import { describe, it, expect } from "vitest";
import { buildGameSnapshot, buildRunView, type SnapshotInputs } from "./snapshot-builder";
import { generateMap } from "./run/map";
import { createRng } from "@engine/core";
import { STARTING_LIFELINES } from "./run/lifelines";
import { EMPTY_MASTERY_STORE } from "./run/mastery";
import { ZERO_STATS, xpToNext } from "./run/progression";
import { DEFAULT_LOCALE } from "./i18n";

function inputs(over: Partial<SnapshotInputs> = {}): SnapshotInputs {
  return {
    mode: "map",
    map: generateMap(createRng(1)),
    currentId: null,
    reachableIds: [1, 2],
    visitedIds: [],
    warriorHp: 17,
    warriorMaxHp: 25,
    level: 3,
    xp: 4,
    stats: ZERO_STATS,
    inventory: [],
    lifelines: { ...STARTING_LIFELINES },
    mastery: EMPTY_MASTERY_STORE,
    runStartMastery: EMPTY_MASTERY_STORE,
    lastFight: null,
    locale: DEFAULT_LOCALE,
    combat: null,
    levelUpOffers: null,
    lootOffers: null,
    restHeal: 0,
    classes: null,
    topClass: 4,
    ...over,
  };
}

describe("buildGameSnapshot (no sim boot)", () => {
  it("a rest snapshot carries the heal on offer", () => {
    const snap = buildGameSnapshot(inputs({ mode: "rest", restHeal: 12 }));
    expect(snap.mode).toBe("rest");
    if (snap.mode !== "rest") throw new Error("unreachable");
    expect(snap.heal).toBe(12);
  });

  it("projects run state onto RunView with exact values", () => {
    const run = buildRunView(inputs());
    expect(run.warriorHp).toBe(17);
    expect(run.warriorMaxHp).toBe(25);
    expect(run.level).toBe(3);
    expect(run.xp).toBe(4);
    expect(run.xpToNext).toBe(xpToNext(3));
    expect(run.reachableIds).toEqual([1, 2]);
  });

  it("copies lifelines rather than aliasing the caller's object", () => {
    const lifelines = { ...STARTING_LIFELINES };
    const run = buildRunView(inputs({ lifelines }));
    expect(run.lifelines).toEqual(lifelines);
    expect(run.lifelines).not.toBe(lifelines);
  });

  it("carries the last fight's results onto RunView", () => {
    const lastFight = {
      lastPlayer: { kind: "landed", action: "attack", amount: 8, blocked: 0 },
      lastEnemy: { kind: "enemy_hit", amount: 5, blocked: 2 },
    } as const;
    expect(buildRunView(inputs({ lastFight })).lastFight).toEqual(lastFight);
    expect(buildRunView(inputs()).lastFight).toBeNull();
  });

  it("returns the mode-specific payload for each mode", () => {
    expect(buildGameSnapshot(inputs({ mode: "map" })).mode).toBe("map");
    expect(buildGameSnapshot(inputs({ mode: "run_won" })).mode).toBe("run_won");
    expect(buildGameSnapshot(inputs({ mode: "run_lost" })).mode).toBe("run_lost");

    const combatSnap = { turn: 7 } as never;
    const inCombat = buildGameSnapshot(inputs({ mode: "combat", combat: { snapshot: () => combatSnap } }));
    expect(inCombat.mode).toBe("combat");
    expect(inCombat.mode === "combat" && inCombat.combat).toBe(combatSnap);
  });

  it("describes level-up offers through the locale it was given", () => {
    const snap = buildGameSnapshot(inputs({ mode: "level_up", levelUpOffers: ["attack", "maxHp"] as never }));
    expect(snap.mode).toBe("level_up");
    if (snap.mode !== "level_up") throw new Error("unreachable");
    expect(snap.offers).toHaveLength(2);
    for (const o of snap.offers) expect(String((o as { title?: string }).title ?? o)).not.toBe("");
  });

  it("shares one RunView shape across every mode", () => {
    const keys = (m: SnapshotInputs["mode"]) => Object.keys(buildGameSnapshot(inputs({ mode: m })).run).sort();
    expect(keys("map")).toEqual(keys("run_won"));
    expect(keys("map")).toEqual(keys("run_lost"));
  });
});
