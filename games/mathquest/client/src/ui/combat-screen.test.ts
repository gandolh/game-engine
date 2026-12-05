import { describe, it, expect } from "vitest";
import { MIN_VIEWPORT, assertFitsViewport, computeLayout } from "@engine/ui";
import type { ButtonNode, LabelNode, UINode } from "@engine/ui";
import {
  NO_LIFELINES,
  STARTING_LIFELINES,
  type CombatSnapshot,
  type LifelineCharges,
  type ProblemView,
} from "@mathquest/sim-core";
import { TILE_COLORS, createCombatScreen, type CombatScreenActions } from "./combat-screen";
import { STRINGS_EN, STRINGS_RO as STRINGS, type Strings } from "../strings";
import { MATE_THEME } from "../render/mate-theme";
import { MATE_PAL } from "../render/mate-palette";

const DEFAULT_LIFELINES: LifelineCharges = STARTING_LIFELINES;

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

function baseSnapshot(over: Partial<CombatSnapshot> = {}): CombatSnapshot {
  return {
    phase: "await_action",
    warrior: { hp: 30, maxHp: 30, block: 0 },
    enemy: {
      hp: 24,
      maxHp: 24,
      block: 0,
      name: "Zmeu pui",
      title: "puiul balaurului",
      sprite: "dragon",
      intentKind: "strike",
      intent: 6,
    },
    problem: null,
    grade: 1,
    teach: null,
    hint: null,
    turn: 1,
    lastPlayer: { kind: "none" },
    lastEnemy: { kind: "none" },
    fourthDoubleCount: null,
    ...over,
  };
}

interface Calls {
  chooseAction: string[];
  digits: number[];
  backspace: number;
  submit: number;
  submitChoice: number[];
  acknowledgeTeach: number;
  useLifeline: string[];
  restart: number;
}

function makeScreen(strings: Strings = STRINGS): { screen: ReturnType<typeof createCombatScreen>; calls: Calls } {
  const calls: Calls = {
    chooseAction: [],
    digits: [],
    backspace: 0,
    submit: 0,
    submitChoice: [],
    acknowledgeTeach: 0,
    useLifeline: [],
    restart: 0,
  };
  const actions: CombatScreenActions = {
    chooseAction: (a) => calls.chooseAction.push(a),
    appendDigit: (d) => calls.digits.push(d),
    backspace: () => {
      calls.backspace++;
    },
    submit: () => {
      calls.submit++;
    },
    submitChoice: (i) => calls.submitChoice.push(i),
    acknowledgeTeach: () => {
      calls.acknowledgeTeach++;
    },
    useLifeline: (kind) => calls.useLifeline.push(kind),
    restart: () => {
      calls.restart++;
    },
  };
  return { screen: createCombatScreen(actions, strings), calls };
}

describe("createCombatScreen — action menu / banner (unchanged M1 shapes)", () => {
  it("shows Attack/Heal/Shield only in await_action", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_action" }), "", DEFAULT_LIFELINES);
    expect(buttons(screen.root).map((b) => b.label)).toEqual(
      expect.arrayContaining([STRINGS.actionLabel.attack, STRINGS.actionLabel.heal, STRINGS.actionLabel.shield]),
    );
    screen.refresh(baseSnapshot({ phase: "won" }), "", DEFAULT_LIFELINES);
    expect(buttons(screen.root).map((b) => b.label)).not.toContain(STRINGS.actionLabel.attack);
  });

  it("clicking Attack calls chooseAction('attack')", () => {
    const { screen, calls } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_action" }), "", DEFAULT_LIFELINES);
    byLabel(screen.root, STRINGS.actionLabel.attack).onActivate?.();
    expect(calls.chooseAction).toEqual(["attack"]);
  });

  it("won/lost shows the banner text + a working Restart button", () => {
    const { screen, calls } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "won" }), "", DEFAULT_LIFELINES);
    expect(labels(screen.root).map((l) => l.text)).toContain(STRINGS.won);
    byLabel(screen.root, STRINGS.restart).onActivate?.();
    expect(calls.restart).toBe(1);

    screen.refresh(baseSnapshot({ phase: "lost" }), "", DEFAULT_LIFELINES);
    expect(labels(screen.root).map((l) => l.text)).toContain(STRINGS.lost);
  });
});

describe("createCombatScreen — M2 mixed input: typed keypad vs choice buttons", () => {
  it("a typed problem renders the numeric keypad, no choice buttons", () => {
    const { screen } = makeScreen();
    const problem: ProblemView = { kind: "typed", topic: "addition", grade: 1, prompt: "3 + 4 = ?" };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem }), "", DEFAULT_LIFELINES);
    const btnLabels = buttons(screen.root).map((b) => b.label);
    expect(btnLabels).toEqual(expect.arrayContaining(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]));
    expect(buttons(screen.root).length).toBe(15);
  });

  it("a choice problem renders exactly problem.choices as buttons, no keypad", () => {
    const { screen } = makeScreen();
    const problem: ProblemView = {
      kind: "choice",
      topic: "comparison",
      grade: 2,
      prompt: "Compară: 5 și 9",
      choices: [">", "=", "<"],
      disabledChoices: [],
    };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem, grade: 2 }), "", DEFAULT_LIFELINES);
    const btnLabels = buttons(screen.root).map((b) => b.label);
    expect(btnLabels).toEqual(expect.arrayContaining([">", "=", "<"]));
    expect(btnLabels).not.toContain("0");
    expect(buttons(screen.root).length).toBe(6);
  });

  it("clicking a choice button submits ITS index (tracks the choice order shown)", () => {
    const { screen, calls } = makeScreen();
    const problem: ProblemView = {
      kind: "choice",
      topic: "comparison",
      grade: 1,
      prompt: "Compară: 5 și 9",
      choices: [">", "=", "<"],
      disabledChoices: [],
    };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem }), "", DEFAULT_LIFELINES);
    byLabel(screen.root, "<").onActivate?.();
    expect(calls.submitChoice).toEqual([2]);
  });

  it("switching FROM a choice problem TO a typed problem swaps the input area back to the keypad", () => {
    const { screen } = makeScreen();
    const choiceProblem: ProblemView = {
      kind: "choice",
      topic: "comparison",
      grade: 1,
      prompt: "Compară: 5 și 9",
      choices: [">", "=", "<"],
      disabledChoices: [],
    };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: choiceProblem }), "", DEFAULT_LIFELINES);
    expect(buttons(screen.root).map((b) => b.label)).toContain(">");

    const typedProblem: ProblemView = { kind: "typed", topic: "subtraction", grade: 1, prompt: "9 - 5 = ?" };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: typedProblem }), "", DEFAULT_LIFELINES);
    const btnLabels = buttons(screen.root).map((b) => b.label);
    expect(btnLabels).toContain("0");
    expect(btnLabels).not.toContain(">");
  });

  it("typed mode: digit/backspace/enter buttons call appendDigit/backspace/submit", () => {
    const { screen, calls } = makeScreen();
    const problem: ProblemView = { kind: "typed", topic: "addition", grade: 1, prompt: "3 + 4 = ?" };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem }), "3", DEFAULT_LIFELINES);
    byLabel(screen.root, "7").onActivate?.();
    byLabel(screen.root, STRINGS.backspace).onActivate?.();
    byLabel(screen.root, STRINGS.submit).onActivate?.();
    expect(calls.digits).toEqual([7]);
    expect(calls.backspace).toBe(1);
    expect(calls.submit).toBe(1);
  });
});

describe("createCombatScreen — M2 teach card", () => {
  it("phase 'teach' shows the worked-step text + the fizzle cue + a Continue button", () => {
    const { screen } = makeScreen();
    screen.refresh(
      baseSnapshot({
        phase: "teach",
        teach: "7 + 8: 7 + 3 = 10, apoi + 5 = 15",
        lastPlayer: { kind: "fizzle", action: "attack" },
      }),
      "",
      DEFAULT_LIFELINES,
    );
    const text = labels(screen.root).map((l) => l.text);
    expect(text).toContain("7 + 8: 7 + 3 = 10, apoi + 5 = 15");
    expect(text).toContain(STRINGS.playerResultCue({ kind: "fizzle", action: "attack" }));
    expect(() => byLabel(screen.root, STRINGS.continueLabel)).not.toThrow();
    expect(buttons(screen.root).map((b) => b.label)).not.toContain(STRINGS.actionLabel.attack);
  });

  it("clicking Continue calls acknowledgeTeach", () => {
    const { screen, calls } = makeScreen();
    screen.refresh(
      baseSnapshot({ phase: "teach", teach: "x", lastPlayer: { kind: "fizzle", action: "heal" } }),
      "",
      DEFAULT_LIFELINES,
    );
    byLabel(screen.root, STRINGS.continueLabel).onActivate?.();
    expect(calls.acknowledgeTeach).toBe(1);
  });
});

describe("createCombatScreen — grade readout (M3: read-only, no selector)", () => {
  it("shows the fight's fixed grade as text, with no grade BUTTONS anywhere", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ grade: 1 }), "", DEFAULT_LIFELINES);
    expect(labels(screen.root).map((l) => l.text)).toContain(STRINGS.gradeReadout(1));
    expect(buttons(screen.root).map((b) => b.label)).not.toContain("I");

    screen.refresh(baseSnapshot({ grade: 3 }), "", DEFAULT_LIFELINES);
    expect(labels(screen.root).map((l) => l.text)).toContain(STRINGS.gradeReadout(3));
  });
});

describe("createCombatScreen — M5 folklore theming", () => {
  it("shows STRINGS.heroName ('Făt-Frumos'), never the old hardcoded 'Warrior' literal", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot(), "", DEFAULT_LIFELINES);
    const text = labels(screen.root).map((l) => l.text);
    expect(text).toContain(STRINGS.heroName);
    expect(text).not.toContain("Warrior");
  });

  it("renders the enemy's epithet (snapshot.enemy.title) as its own label, rebound on refresh", () => {
    const { screen } = makeScreen();
    screen.refresh(
      baseSnapshot({
        enemy: {
          hp: 24,
          maxHp: 24,
          block: 0,
          name: "Zmeu pui",
          title: "puiul balaurului",
          sprite: "dragon",
          intentKind: "strike",
          intent: 6,
        },
      }),
      "",
      DEFAULT_LIFELINES,
    );
    expect(labels(screen.root).map((l) => l.text)).toContain("puiul balaurului");

    screen.refresh(
      baseSnapshot({
        enemy: {
          hp: 26,
          maxHp: 26,
          block: 0,
          name: "Balaur",
          title: "balaurul cu multe capete",
          sprite: "balaur",
          intentKind: "strike",
          intent: 6,
        },
      }),
      "",
      DEFAULT_LIFELINES,
    );
    const text = labels(screen.root).map((l) => l.text);
    expect(text).toContain("balaurul cu multe capete");
    expect(text).not.toContain("puiul balaurului");
  });
});

describe("createCombatScreen — refresh() change reporting", () => {
  it("reports true on the first refresh, false when nothing changed, true again on a real change", () => {
    const { screen } = makeScreen();
    expect(screen.refresh(baseSnapshot(), "", DEFAULT_LIFELINES)).toBe(true);
    expect(screen.refresh(baseSnapshot(), "", DEFAULT_LIFELINES)).toBe(false);
    expect(screen.refresh(baseSnapshot({ turn: 2 }), "", DEFAULT_LIFELINES)).toBe(true);
  });
});

const typedProblemView: ProblemView = { kind: "typed", topic: "addition", grade: 1, prompt: "3 + 4 = ?" };
const choiceProblemView: ProblemView = {
  kind: "choice",
  topic: "comparison",
  grade: 1,
  prompt: "Compară: 5 și 9",
  choices: [">", "=", "<"],
  disabledChoices: [],
};

describe("createCombatScreen — M4b lifeline bar", () => {
  it("shows 3 lifeline buttons labelled with STRINGS.lifelineLabel, only in await_answer", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: typedProblemView }), "", DEFAULT_LIFELINES);
    const btnLabels = buttons(screen.root).map((b) => b.label);
    expect(btnLabels).toContain(STRINGS.lifelineLabel("hint", 1));
    expect(btnLabels).toContain(STRINGS.lifelineLabel("fifty", 1));
    expect(btnLabels).toContain(STRINGS.lifelineLabel("skip", 1));

    screen.refresh(baseSnapshot({ phase: "await_action" }), "", DEFAULT_LIFELINES);
    expect(buttons(screen.root).map((b) => b.label)).not.toContain(STRINGS.lifelineLabel("hint", 1));
  });

  it("reflects the CURRENT charge count in each button's label", () => {
    const { screen } = makeScreen();
    const lifelines = { hint: 2, fifty: 0, skip: 1 };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: typedProblemView }), "", lifelines);
    const btnLabels = buttons(screen.root).map((b) => b.label);
    expect(btnLabels).toContain(STRINGS.lifelineLabel("hint", 2));
    expect(btnLabels).toContain(STRINGS.lifelineLabel("fifty", 0));
    expect(btnLabels).toContain(STRINGS.lifelineLabel("skip", 1));
  });

  it("clicking a lifeline button calls useLifeline(kind)", () => {
    const { screen, calls } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: typedProblemView }), "", DEFAULT_LIFELINES);
    byLabel(screen.root, STRINGS.lifelineLabel("hint", 1)).onActivate?.();
    expect(calls.useLifeline).toEqual(["hint"]);
  });

  it("disables a lifeline button at 0 charges", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: choiceProblemView }), "", {
      hint: 0,
      fifty: 1,
      skip: 1,
    });
    expect(byLabel(screen.root, STRINGS.lifelineLabel("hint", 0)).state).toBe("disabled");
    expect(byLabel(screen.root, STRINGS.lifelineLabel("fifty", 1)).state).toBe("normal");
  });

  it("disables 'fifty' on a TYPED problem even with charges available", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: typedProblemView }), "", DEFAULT_LIFELINES);
    expect(byLabel(screen.root, STRINGS.lifelineLabel("fifty", 1)).state).toBe("disabled");
  });

  it("enables 'fifty' on a CHOICE problem with charges available", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: choiceProblemView }), "", DEFAULT_LIFELINES);
    expect(byLabel(screen.root, STRINGS.lifelineLabel("fifty", 1)).state).toBe("normal");
  });

  it("disables 'hint' once a hint was already used on the current problem (snapshot.hint !== null)", () => {
    const { screen } = makeScreen();
    screen.refresh(
      baseSnapshot({ phase: "await_answer", problem: typedProblemView, hint: "3+4: count on from 4" }),
      "",
      DEFAULT_LIFELINES,
    );
    expect(byLabel(screen.root, STRINGS.lifelineLabel("hint", 1)).state).toBe("disabled");
  });

  it("disables 'fifty' once already used on the current problem (disabledChoices non-empty)", () => {
    const { screen } = makeScreen();
    const problem: ProblemView = { ...choiceProblemView, disabledChoices: [1] };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem }), "", DEFAULT_LIFELINES);
    expect(byLabel(screen.root, STRINGS.lifelineLabel("fifty", 1)).state).toBe("disabled");
  });

  it("all three lifeline buttons are disabled when NO_LIFELINES (a fresh depleted kit)", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: typedProblemView }), "", NO_LIFELINES);
    expect(byLabel(screen.root, STRINGS.lifelineLabel("hint", 0)).state).toBe("disabled");
    expect(byLabel(screen.root, STRINGS.lifelineLabel("fifty", 0)).state).toBe("disabled");
    expect(byLabel(screen.root, STRINGS.lifelineLabel("skip", 0)).state).toBe("disabled");
  });
});

describe("createCombatScreen — M4b hint line", () => {
  it("shows the hint text (prefixed) when snapshot.hint is set, absent when null", () => {
    const { screen } = makeScreen();
    screen.refresh(
      baseSnapshot({ phase: "await_answer", problem: typedProblemView, hint: "3+4: count on from 4" }),
      "",
      DEFAULT_LIFELINES,
    );
    expect(labels(screen.root).map((l) => l.text)).toContain(`${STRINGS.hintPrefix} 3+4: count on from 4`);

    screen.refresh(
      baseSnapshot({ phase: "await_answer", problem: typedProblemView, hint: null }),
      "",
      DEFAULT_LIFELINES,
    );
    expect(labels(screen.root).map((l) => l.text)).not.toContain(`${STRINGS.hintPrefix} 3+4: count on from 4`);
  });

  it("never shows a hint line outside await_answer (e.g. teach)", () => {
    const { screen } = makeScreen();
    screen.refresh(
      baseSnapshot({ phase: "teach", teach: "x", hint: null, lastPlayer: { kind: "fizzle", action: "attack" } }),
      "",
      DEFAULT_LIFELINES,
    );
    expect(
      labels(screen.root)
        .map((l) => l.text)
        .some((t) => t.startsWith(STRINGS.hintPrefix)),
    ).toBe(false);
  });
});

describe("createCombatScreen — M4b 50-50 choice rendering", () => {
  it("marks the disabled choice button's state='disabled', others stay 'normal'", () => {
    const { screen } = makeScreen();
    const problem: ProblemView = { ...choiceProblemView, disabledChoices: [1] };
    screen.refresh(baseSnapshot({ phase: "await_answer", problem }), "", DEFAULT_LIFELINES);
    expect(byLabel(screen.root, "=").state).toBe("disabled");
    expect(byLabel(screen.root, ">").state).toBe("normal");
    expect(byLabel(screen.root, "<").state).toBe("normal");
  });

  it("no choice is disabled when disabledChoices is empty (the M4a baseline)", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: choiceProblemView }), "", DEFAULT_LIFELINES);
    expect(byLabel(screen.root, ">").state).toBe("normal");
    expect(byLabel(screen.root, "=").state).toBe("normal");
    expect(byLabel(screen.root, "<").state).toBe("normal");
  });
});

describe("createCombatScreen — M5 slice 2 locale (constructed with STRINGS_EN)", () => {
  it("action buttons + banner + teach card read STRINGS_EN, not the RO bundle", () => {
    const { screen } = makeScreen(STRINGS_EN);
    screen.refresh(baseSnapshot({ phase: "await_action" }), "", DEFAULT_LIFELINES);
    const btnLabels = buttons(screen.root).map((b) => b.label);
    expect(btnLabels).toEqual(
      expect.arrayContaining([
        STRINGS_EN.actionLabel.attack,
        STRINGS_EN.actionLabel.heal,
        STRINGS_EN.actionLabel.shield,
      ]),
    );
    expect(btnLabels).not.toContain(STRINGS.actionLabel.attack);

    screen.refresh(baseSnapshot({ phase: "won" }), "", DEFAULT_LIFELINES);
    expect(labels(screen.root).map((l) => l.text)).toContain(STRINGS_EN.won);
    expect(labels(screen.root).map((l) => l.text)).not.toContain(STRINGS.won);
  });

  it("heroName is the SAME folklore proper name regardless of which Strings bundle it was built with", () => {
    const { screen } = makeScreen(STRINGS_EN);
    screen.refresh(baseSnapshot(), "", DEFAULT_LIFELINES);
    expect(labels(screen.root).map((l) => l.text)).toContain(STRINGS_EN.heroName);
    expect(STRINGS_EN.heroName).toBe(STRINGS.heroName);
  });

  it("a screen built with STRINGS_RO never shows an EN-only label", () => {
    const { screen } = makeScreen(STRINGS);
    screen.refresh(baseSnapshot({ phase: "await_action" }), "", DEFAULT_LIFELINES);
    expect(buttons(screen.root).map((b) => b.label)).not.toContain(STRINGS_EN.actionLabel.attack);
  });
});

describe("createCombatScreen — fits MIN_VIEWPORT (playtest-01)", () => {
  const TYPED: ProblemView = { kind: "typed", topic: "subtraction", grade: 1, prompt: "5 − 2 = ?" };
  const CHOICE: ProblemView = {
    kind: "choice",
    topic: "comparison",
    grade: 1,
    prompt: "Compară: 10 și 7",
    choices: ["<", "=", ">"],
    disabledChoices: [],
  };

  function layout(screen: ReturnType<typeof createCombatScreen>, viewport = MIN_VIEWPORT): void {
    computeLayout(screen.root, 0, 0, MATE_THEME, { width: viewport.width, height: viewport.height });
  }

  it("a typed problem keeps the keypad, Trimite and every lifeline on screen", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: TYPED }), "3", DEFAULT_LIFELINES);
    layout(screen);
    assertFitsViewport(screen.root, MIN_VIEWPORT, { what: "MateQuest combat (typed problem)" });
  });

  it("a choice problem keeps its tiles and lifelines on screen", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: CHOICE }), "", DEFAULT_LIFELINES);
    layout(screen);
    assertFitsViewport(screen.root, MIN_VIEWPORT, { what: "MateQuest combat (choice problem)" });
  });

  it("stays on screen with a hint line shown — the tallest await_answer state", () => {
    const { screen } = makeScreen();
    screen.refresh(
      baseSnapshot({ phase: "await_answer", problem: TYPED, hint: "Scade întâi până la 10." }),
      "12",
      DEFAULT_LIFELINES,
    );
    layout(screen);
    assertFitsViewport(screen.root, MIN_VIEWPORT, { what: "MateQuest combat (typed + hint)" });
  });

  it("every other phase fits too — action menu, teach card, win banner", () => {
    const { screen } = makeScreen();
    for (const snap of [
      baseSnapshot({ phase: "await_action" }),
      baseSnapshot({
        phase: "teach",
        teach: "9 > 6: 9 este cu 3 mai mult decât 6",
        lastPlayer: { kind: "fizzle", action: "attack" },
      }),
      baseSnapshot({ phase: "won" }),
      baseSnapshot({ phase: "lost" }),
    ]) {
      screen.refresh(snap, "", DEFAULT_LIFELINES);
      layout(screen);
      assertFitsViewport(screen.root, MIN_VIEWPORT, { what: `MateQuest combat (${snap.phase})` });
    }
  });

  it("fits with the longest telegraph (★ 13 lovitură grea) and a block on both sides, at both viewports", () => {
    const { screen } = makeScreen();
    const heavy = baseSnapshot({
      phase: "await_answer",
      problem: TYPED,
      hint: "Scade întâi până la 10.",
      warrior: { hp: 30, maxHp: 30, block: 8 },
      enemy: { ...baseSnapshot().enemy, block: 6, intentKind: "heavy", intent: 13 },
    });
    screen.refresh(heavy, "12", DEFAULT_LIFELINES);
    expect(labels(screen.root).map((l) => l.text)).toContain("★ 13 lovitură grea");
    for (const viewport of [MIN_VIEWPORT, { width: 1280, height: 577 }]) {
      layout(screen, viewport);
      assertFitsViewport(screen.root, viewport, { what: `MateQuest combat (heavy telegraph) @${viewport.width}` });
    }
  });

  it("also fits the shorter viewport the playtest actually ran at (1280×577)", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ phase: "await_answer", problem: TYPED }), "7", DEFAULT_LIFELINES);
    layout(screen, { width: 1280, height: 577 });
    assertFitsViewport(screen.root, { width: 1280, height: 577 }, { what: "MateQuest combat @1280×577" });
  });
});

describe("choice tile rings are distinguishable (playtest-05)", () => {
  it("no ring colour collides with any button-state fill", () => {
    const fills = Object.values(MATE_THEME.buttonBg);
    for (const ring of TILE_COLORS) {
      expect(fills, `ring ${ring} is also a button fill`).not.toContain(ring);
    }
  });

  it("the three rings are distinct from each other, and none is the 50-50 eliminated colour", () => {
    expect(new Set(TILE_COLORS).size).toBe(TILE_COLORS.length);
    expect(TILE_COLORS).not.toContain(MATE_PAL.crimson);
  });
});

describe("createCombatScreen — the creature's telegraph (brief 43)", () => {
  const TYPED: ProblemView = { kind: "typed", topic: "addition", grade: 1, prompt: "2 + 3 = ?" };
  const texts = (screen: ReturnType<typeof createCombatScreen>) => labels(screen.root).map((l) => l.text);
  const intentLabel = (screen: ReturnType<typeof createCombatScreen>) =>
    labels(screen.root).find((l) => /^[†★◆] \d+ /.test(l.text));

  it("shows the move with its icon, number and word in every phase while the creature lives", () => {
    const { screen } = makeScreen();
    for (const phase of ["await_action", "await_answer", "teach"] as const) {
      screen.refresh(
        baseSnapshot({
          phase,
          problem: phase === "await_answer" ? TYPED : null,
          teach: phase === "teach" ? "x" : null,
        }),
        "",
        DEFAULT_LIFELINES,
      );
      expect(texts(screen), phase).toContain("† 6 lovitură");
    }
    for (const phase of ["won", "lost"] as const) {
      screen.refresh(baseSnapshot({ phase }), "", DEFAULT_LIFELINES);
      expect(intentLabel(screen), phase).toBeUndefined();
    }
  });

  it("colours each kind: strike gold, heavy red, guard sky blue", () => {
    const { screen } = makeScreen();
    const cases = [
      ["strike", 6, "† 6 lovitură", MATE_PAL.gold],
      ["heavy", 12, "★ 12 lovitură grea", MATE_PAL.red],
      ["guard", 6, "◆ 6 apărare", MATE_PAL.skyBlue],
    ] as const;
    for (const [intentKind, intent, text, color] of cases) {
      screen.refresh(baseSnapshot({ enemy: { ...baseSnapshot().enemy, intentKind, intent } }), "", DEFAULT_LIFELINES);
      const lbl = intentLabel(screen);
      expect(lbl?.text).toBe(text);
      expect(lbl?.color).toBe(color);
    }
  });

  it("speaks English with the English strings", () => {
    const { screen } = makeScreen(STRINGS_EN);
    screen.refresh(
      baseSnapshot({ enemy: { ...baseSnapshot().enemy, intentKind: "heavy", intent: 11 } }),
      "",
      DEFAULT_LIFELINES,
    );
    expect(texts(screen)).toContain("★ 11 heavy hit");
  });

  it("shows the creature's block under its HP bar, like the hero's, and nothing at 0", () => {
    const { screen } = makeScreen();
    screen.refresh(baseSnapshot({ enemy: { ...baseSnapshot().enemy, block: 6 } }), "", DEFAULT_LIFELINES);
    expect(texts(screen)).toContain("◆ 6");
    screen.refresh(baseSnapshot(), "", DEFAULT_LIFELINES);
    expect(texts(screen)).not.toContain("◆ 6");
  });
});

describe("createCombatScreen — Ban de argint's count (brief 44)", () => {
  it("shows the count under the hero's block while the charm is owned, in Romanian and English", () => {
    const { screen } = makeScreen(STRINGS);
    screen.refresh(baseSnapshot({ fourthDoubleCount: 2 }), "", DEFAULT_LIFELINES);
    const count = labels(screen.root).find((l) => l.text === "Ban de argint 2/4");
    expect(count?.color).toBe(MATE_PAL.cyan);
    const en = makeScreen(STRINGS_EN).screen;
    en.refresh(baseSnapshot({ fourthDoubleCount: 0 }), "", DEFAULT_LIFELINES);
    expect(labels(en.root).map((l) => l.text)).toContain("Silver Coin 0/4");
  });

  it("shows nothing while the charm isn't owned", () => {
    const { screen } = makeScreen(STRINGS);
    screen.refresh(baseSnapshot({ fourthDoubleCount: 3 }), "", DEFAULT_LIFELINES);
    expect(screen.refresh(baseSnapshot({ fourthDoubleCount: null }), "", DEFAULT_LIFELINES)).toBe(true);
    expect(labels(screen.root).some((l) => l.text.startsWith("Ban de argint"))).toBe(false);
  });

  it("fits MIN_VIEWPORT with the count, a hint, both blocks and the longest telegraph showing", () => {
    for (const strings of [STRINGS, STRINGS_EN]) {
      const { screen } = makeScreen(strings);
      const tallest = baseSnapshot({
        phase: "await_answer",
        problem: { kind: "typed", topic: "subtraction", grade: 1, prompt: "5 − 2 = ?" },
        hint: "Scade întâi până la 10.",
        warrior: { hp: 30, maxHp: 30, block: 8 },
        enemy: { ...baseSnapshot().enemy, block: 6, intentKind: "heavy", intent: 13 },
        fourthDoubleCount: 3,
      });
      screen.refresh(tallest, "12", DEFAULT_LIFELINES);
      computeLayout(screen.root, 0, 0, MATE_THEME, { width: MIN_VIEWPORT.width, height: MIN_VIEWPORT.height });
      assertFitsViewport(screen.root, MIN_VIEWPORT, { what: "MateQuest combat (Ban de argint count)" });
    }
  });
});
