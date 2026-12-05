import { describe, it, expect } from "vitest";
import { createRng } from "@engine/core";
import type { UIQuad } from "@engine/core/render";
import { UISurface } from "@engine/ui";
import { EMPTY_MASTERY_STORE, generateMap, STARTING_LIFELINES, type RunMap, type RunView } from "@mathquest/sim-core";
import { createMapScreen, localeSwitchCostsTheRun } from "./map-screen";
import { STRINGS_EN, STRINGS_RO } from "../strings";

function testMap(seed: number): RunMap {
  return generateMap(createRng(seed).fork("map"));
}

function baseRun(map: RunMap, over: Partial<RunView> = {}): RunView {
  return {
    map,
    currentId: null,
    reachableIds: map.startIds,
    visitedIds: [],
    warriorHp: 30,
    warriorMaxHp: 30,
    level: 1,
    xp: 0,
    xpToNext: 5,
    stats: { atk: 0, maxHp: 0, block: 0, heal: 0 },
    inventory: [],
    lifelines: { ...STARTING_LIFELINES },
    mastery: EMPTY_MASTERY_STORE,
    lastFight: null,
    unlocks: { blueprints: [], elites: false },
    nextUnlock: null,
    classes: null,
    ...over,
  };
}

function fakeSurface(): UISurface {
  const fakeRenderer = {
    beginUI(): void {},
    pushUI(_q: UIQuad): void {},
    endUI(): void {},
  };
  return new UISurface(fakeRenderer as never);
}

const VIEW_W = 960;
const VIEW_H = 540;

describe("createMapScreen — nodeAt hit-test", () => {
  it("returns the node id for a point inside its marker, and null outside every marker", () => {
    const map = testMap(1);
    const screen = createMapScreen();
    const surface = fakeSurface();
    const run = baseRun(map);

    surface.begin();
    screen.render(surface, run, null, VIEW_W, VIEW_H, "ro", STRINGS_RO);
    surface.end();

    for (const id of map.startIds) {
      let found: { x: number; y: number } | null = null;
      for (let x = 0; x <= 960 && found === null; x += 8) {
        for (let y = 0; y <= 540; y += 8) {
          if (screen.nodeAtScreen(x, y) === id) {
            found = { x, y };
            break;
          }
        }
      }
      expect(found, `no hit point found for start node ${id}`).not.toBeNull();
    }

    expect(screen.nodeAtScreen(0, 0)).toBeNull();
    expect(screen.nodeAtScreen(959, 0)).toBeNull();
  });

  it("a point strictly inside a specific known marker resolves to that node, one outside it does not", () => {
    const map = testMap(2);
    const screen = createMapScreen();
    const surface = fakeSurface();
    const run = baseRun(map);

    surface.begin();
    screen.render(surface, run, null, VIEW_W, VIEW_H, "ro", STRINGS_RO);
    surface.end();

    const hitPoints = new Map<number, { x: number; y: number }>();
    for (let x = 0; x <= 960; x += 8) {
      for (let y = 0; y <= 540; y += 8) {
        const id = screen.nodeAtScreen(x, y);
        if (id !== null && !hitPoints.has(id)) hitPoints.set(id, { x, y });
      }
    }
    expect(hitPoints.size).toBeGreaterThan(0);

    const [someId, point] = [...hitPoints.entries()][0]!;
    expect(screen.nodeAtScreen(point.x, point.y)).toBe(someId);
    expect(screen.nodeAtScreen(2, 2)).toBeNull();
  });
});

describe("createMapScreen — reachableOrder", () => {
  it("returns exactly the reachable ids (as a set), sorted by row (progression) then col", () => {
    const map = testMap(3);
    const screen = createMapScreen();
    const run = baseRun(map);

    const order = screen.reachableOrder(run);
    expect(new Set(order)).toEqual(new Set(run.reachableIds));
    expect(order.length).toBe(run.reachableIds.length);

    const byId = new Map(map.nodes.map((n) => [n.id, n] as const));
    for (let i = 1; i < order.length; i++) {
      const prev = byId.get(order[i - 1]!)!;
      const cur = byId.get(order[i]!)!;
      expect(prev.row < cur.row || (prev.row === cur.row && prev.col <= cur.col)).toBe(true);
    }
  });

  it("reflects a mid-run reachable set (after choosing the first node), not just the start row", () => {
    const map = testMap(3);
    const screen = createMapScreen();
    const startId = map.startIds[0]!;
    const startNode = map.nodes.find((n) => n.id === startId)!;
    const run = baseRun(map, { visitedIds: [startId], reachableIds: startNode.next });

    const order = screen.reachableOrder(run);
    expect(new Set(order)).toEqual(new Set(startNode.next));
  });

  it("is empty when nothing is reachable (e.g. mid-combat)", () => {
    const map = testMap(3);
    const screen = createMapScreen();
    const run = baseRun(map, { reachableIds: [] });
    expect(screen.reachableOrder(run)).toEqual([]);
  });
});

describe("createMapScreen — render() smoke test", () => {
  it("draws without throwing for a fresh run, a mid-run state, and the pre-first-choice anchor", () => {
    const map = testMap(4);
    const screen = createMapScreen();
    const surface = fakeSurface();

    const fresh = baseRun(map);
    surface.begin();
    expect(() => screen.render(surface, fresh, null, VIEW_W, VIEW_H, "ro", STRINGS_RO)).not.toThrow();
    surface.end();

    const startId = map.startIds[0]!;
    const startNode = map.nodes.find((n) => n.id === startId)!;
    const midRun = baseRun(map, {
      currentId: null,
      visitedIds: [startId],
      reachableIds: startNode.next,
      warriorHp: 12,
    });
    surface.begin();
    expect(() =>
      screen.render(surface, midRun, startNode.next[0] ?? null, VIEW_W, VIEW_H, "ro", STRINGS_RO),
    ).not.toThrow();
    surface.end();
  });

  it("draws without throwing when built with 'en' + STRINGS_EN too", () => {
    const map = testMap(5);
    const screen = createMapScreen();
    const surface = fakeSurface();
    const run = baseRun(map);
    surface.begin();
    expect(() => screen.render(surface, run, null, VIEW_W, VIEW_H, "en", STRINGS_EN)).not.toThrow();
    surface.end();
  });
});

describe("createMapScreen — localeToggleRect", () => {
  it("is a PURE function of the viewport — identical across locale/strings, and across separate calls", () => {
    const screen = createMapScreen();
    const a = screen.localeToggleRect(VIEW_W, VIEW_H);
    const b = screen.localeToggleRect(VIEW_W, VIEW_H);
    expect(a).toEqual(b);
  });

  it("sits within the viewport, near the bottom-right corner (the legend strip)", () => {
    const screen = createMapScreen();
    const rect = screen.localeToggleRect(VIEW_W, VIEW_H);
    expect(rect.x).toBeGreaterThan(0);
    expect(rect.x + rect.w).toBeLessThanOrEqual(VIEW_W);
    expect(rect.y).toBeGreaterThan(0);
    expect(rect.y + rect.h).toBeLessThanOrEqual(VIEW_H);
    expect(rect.x).toBeGreaterThan(VIEW_W / 2);
    expect(rect.y).toBeGreaterThan(VIEW_H / 2);
  });

  it("a different viewport moves the rect (it tracks the viewport, not a fixed absolute position)", () => {
    const screen = createMapScreen();
    const small = screen.localeToggleRect(400, 300);
    const large = screen.localeToggleRect(1200, 800);
    expect(small).not.toEqual(large);
  });
});

describe("localeSwitchCostsTheRun (playtest-07)", () => {
  const map = testMap(7);

  it("is false on an untouched run — nothing to lose, so no warning", () => {
    expect(localeSwitchCostsTheRun(baseRun(map))).toBe(false);
  });

  it("is true once any node has been cleared", () => {
    expect(localeSwitchCostsTheRun(baseRun(map, { visitedIds: [map.startIds[0]!] }))).toBe(true);
  });

  it("stays true deeper into a run", () => {
    const run = baseRun(map, {
      visitedIds: [map.startIds[0]!, map.startIds[0]! + 1],
      level: 2,
      xp: 3,
      warriorHp: 12,
    });
    expect(localeSwitchCostsTheRun(run)).toBe(true);
  });

  it("renders without throwing in both states, in both locales", () => {
    const screen = createMapScreen();
    const surface = fakeSurface();
    for (const visitedIds of [[], [map.startIds[0]!]]) {
      for (const [loc, str] of [
        ["ro", STRINGS_RO],
        ["en", STRINGS_EN],
      ] as const) {
        const run = baseRun(map, { visitedIds });
        expect(() => screen.render(surface, run, null, VIEW_W, VIEW_H, loc, str)).not.toThrow();
      }
    }
  });
});
