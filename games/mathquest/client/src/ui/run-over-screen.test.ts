import { describe, it, expect } from "vitest";
import { MIN_VIEWPORT, assertFitsViewport, computeLayout } from "@engine/ui";
import { MATE_THEME } from "../render/mate-theme";
import { createRng } from "@engine/core";
import type { ButtonNode, LabelNode, UINode } from "@engine/ui";
import { EMPTY_MASTERY_STORE, generateMap, STARTING_LIFELINES, type RunView } from "@mathquest/sim-core";
import { createRunOverScreen, type RunOverScreenActions } from "./run-over-screen";
import { STRINGS_EN, STRINGS_RO } from "../strings";

function walk(node: UINode, out: UINode[] = []): UINode[] {
  out.push(node);
  for (const c of node.children) walk(c, out);
  return out;
}
function buttons(root: UINode): ButtonNode[] {
  return walk(root).filter((n): n is ButtonNode => n.kind === "button");
}
function labels(root: UINode): LabelNode[] {
  return walk(root).filter((n): n is LabelNode => n.kind === "label");
}
function byLabel(root: UINode, text: string): ButtonNode {
  const b = buttons(root).find((x) => x.label === text);
  if (b === undefined) throw new Error(`no button "${text}"`);
  return b;
}

function testRun(over: Partial<RunView> = {}): RunView {
  const map = generateMap(createRng(1).fork("map"));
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

describe("createRunOverScreen", () => {
  it("run_won builds the 'Ai învins!' banner + a New run button", () => {
    let calls = 0;
    const actions: RunOverScreenActions = { newRun: () => calls++ };
    const screen = createRunOverScreen(actions, STRINGS_RO);
    screen.refresh("run_won", testRun());
    expect(labels(screen.root).map((l) => l.text)).toContain("Ai învins!");
    byLabel(screen.root, "Rulare nouă").onActivate?.();
    expect(calls).toBe(1);
  });

  it("run_lost builds the 'Ai pierdut' banner + a New run button", () => {
    const actions: RunOverScreenActions = { newRun: () => {} };
    const screen = createRunOverScreen(actions, STRINGS_RO);
    screen.refresh("run_lost", testRun());
    expect(labels(screen.root).map((l) => l.text)).toContain("Ai pierdut");
    expect(() => byLabel(screen.root, "Rulare nouă")).not.toThrow();
  });

  it("shows a summary line with the visited count and final HP", () => {
    const actions: RunOverScreenActions = { newRun: () => {} };
    const screen = createRunOverScreen(actions, STRINGS_RO);
    screen.refresh("run_lost", testRun({ visitedIds: [0, 1, 2], warriorHp: 0, warriorMaxHp: 30 }));
    expect(
      labels(screen.root)
        .map((l) => l.text)
        .some((t) => t.includes("3") && t.includes("0/30")),
    ).toBe(true);
  });

  it("refresh() reports true on first call, false when nothing changed, true when the mode flips", () => {
    const actions: RunOverScreenActions = { newRun: () => {} };
    const screen = createRunOverScreen(actions, STRINGS_RO);
    const run = testRun();
    expect(screen.refresh("run_won", run)).toBe(true);
    expect(screen.refresh("run_won", run)).toBe(false);
    expect(screen.refresh("run_lost", run)).toBe(true);
  });

  it("shows one line per topic with its correct/attempts and tier, e.g. Adunare: 12/15 · Treapta 2, not a Nivel like the hero's", () => {
    const actions: RunOverScreenActions = { newRun: () => {} };
    const screen = createRunOverScreen(actions, STRINGS_RO);
    const run = testRun({
      mastery: {
        ...EMPTY_MASTERY_STORE,
        topics: { ...EMPTY_MASTERY_STORE.topics, addition: { correct: 12, attempts: 15 } },
      },
    });
    screen.refresh("run_won", run);
    const text = labels(screen.root).map((l) => l.text);
    expect(text.some((t) => t.includes("Adunare") && t.includes("12/15") && t.includes("Treapta 1"))).toBe(true);
    expect(text.some((t) => t.includes("Adunare") && t.includes("Nivel"))).toBe(false);
  });

  it("the mastery readout is IDENTICAL on run_lost as run_won for the SAME store (mastery survives death)", () => {
    const actions: RunOverScreenActions = { newRun: () => {} };
    const wonScreen = createRunOverScreen(actions, STRINGS_RO);
    const lostScreen = createRunOverScreen(actions, STRINGS_RO);
    const run = testRun({
      mastery: {
        ...EMPTY_MASTERY_STORE,
        topics: { ...EMPTY_MASTERY_STORE.topics, comparison: { correct: 20, attempts: 25 } },
      },
    });
    wonScreen.refresh("run_won", run);
    lostScreen.refresh("run_lost", run);
    const masteryLine = (root: typeof wonScreen.root): string | undefined =>
      labels(root)
        .map((l) => l.text)
        .find((t) => t.includes("Comparare"));
    expect(masteryLine(wonScreen.root)).toBe(masteryLine(lostScreen.root));
    expect(masteryLine(wonScreen.root)).toContain("20/25");
  });
});

describe("createRunOverScreen — M5 slice 2 locale (constructed with STRINGS_EN)", () => {
  it("run_won builds the EN 'You won!' banner + an EN 'New run' button, never the RO text", () => {
    const actions: RunOverScreenActions = { newRun: () => {} };
    const screen = createRunOverScreen(actions, STRINGS_EN);
    screen.refresh("run_won", testRun());
    const text = labels(screen.root).map((l) => l.text);
    expect(text).toContain("You won!");
    expect(text).not.toContain("Ai învins!");
    expect(() => byLabel(screen.root, "New run")).not.toThrow();
  });

  it("the EN mastery readout uses topicName.addition ('Addition'), not the RO 'Adunare'", () => {
    const actions: RunOverScreenActions = { newRun: () => {} };
    const screen = createRunOverScreen(actions, STRINGS_EN);
    const run = testRun({
      mastery: {
        ...EMPTY_MASTERY_STORE,
        topics: { ...EMPTY_MASTERY_STORE.topics, addition: { correct: 12, attempts: 15 } },
      },
    });
    screen.refresh("run_won", run);
    const text = labels(screen.root).map((l) => l.text);
    expect(text.some((t) => t.includes("Addition") && t.includes("12/15"))).toBe(true);
    expect(text.some((t) => t.includes("Adunare"))).toBe(false);
  });
});

describe("createRunOverScreen — what the run unlocked", () => {
  const SWORD = { id: "sabie-de-maestru", name: "Sabie de maestru", bonus: { atk: 4 } };
  const HAMMER = { id: "ciocan-de-razboi", name: "Ciocan de război", bonus: { atk: 4, heal: 3 } };
  const texts = (screen: ReturnType<typeof createRunOverScreen>): string[] => labels(screen.root).map((l) => l.text);
  const all = (): RunView =>
    testRun({
      unlocks: { blueprints: [SWORD, HAMMER], elites: true },
      nextUnlock: { topic: "subtraction", correctLeft: 3, item: { ...SWORD, name: "Platoșă de fier" } },
    });

  it("shows no unlock lines when nothing applies", () => {
    const screen = createRunOverScreen({ newRun: () => {} }, STRINGS_RO);
    screen.refresh("run_won", testRun());
    expect(texts(screen).some((t) => t.startsWith("Nou în pradă") || t.startsWith("Încă"))).toBe(false);
  });

  it("lists every new blueprint on one line, then the elite line, then the next unlock, before the tallies", () => {
    const screen = createRunOverScreen({ newRun: () => {} }, STRINGS_RO);
    screen.refresh("run_lost", all());
    const t = texts(screen);
    expect(t).toContain("Nou în pradă: Sabie de maestru, Ciocan de război");
    expect(t).toContain("De la următoarea rulare apar lupte de elită");
    expect(t).toContain("Încă 3 scăderi corecte: Platoșă de fier");
    const loot = t.findIndex((x) => x.startsWith("Nou în pradă"));
    expect(t.findIndex((x) => x.startsWith("De la"))).toBe(loot + 1);
    expect(t.findIndex((x) => x.startsWith("Încă"))).toBe(loot + 2);
    expect(loot).toBeLessThan(t.findIndex((x) => x.includes("Adunare:")));
  });

  it("uses the singular for 1, in both locales", () => {
    const one = testRun({ nextUnlock: { topic: "addition", correctLeft: 1, item: SWORD } });
    const ro = createRunOverScreen({ newRun: () => {} }, STRINGS_RO);
    ro.refresh("run_won", one);
    expect(texts(ro)).toContain("Încă o adunare corectă: Sabie de maestru");
    const en = createRunOverScreen({ newRun: () => {} }, STRINGS_EN);
    en.refresh("run_won", one);
    expect(texts(en)).toContain("1 more correct addition: Sabie de maestru");
  });

  it("English lines and plural", () => {
    const en = createRunOverScreen({ newRun: () => {} }, STRINGS_EN);
    en.refresh("run_won", all());
    const t = texts(en);
    expect(t).toContain("New in the loot: Sabie de maestru, Ciocan de război");
    expect(t).toContain("Elite fights appear from the next run");
    expect(t).toContain("3 more correct subtractions: Platoșă de fier");
  });

  it("refresh reports a change when a line appears or goes", () => {
    const screen = createRunOverScreen({ newRun: () => {} }, STRINGS_RO);
    expect(screen.refresh("run_won", testRun())).toBe(true);
    expect(screen.refresh("run_won", all())).toBe(true);
    expect(screen.refresh("run_won", all())).toBe(false);
    expect(screen.refresh("run_won", testRun())).toBe(true);
  });

  it("fits MIN_VIEWPORT with all three lines showing", () => {
    for (const strings of [STRINGS_RO, STRINGS_EN]) {
      const screen = createRunOverScreen({ newRun: () => {} }, strings);
      screen.refresh("run_won", all());
      computeLayout(screen.root, 0, 0, MATE_THEME, { width: MIN_VIEWPORT.width, height: MIN_VIEWPORT.height });
      assertFitsViewport(screen.root, MIN_VIEWPORT, { what: "MateQuest run-over (three unlock lines)" });
    }
  });
});
