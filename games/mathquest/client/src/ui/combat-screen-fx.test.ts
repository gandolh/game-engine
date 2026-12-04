import { describe, expect, it } from "vitest";
import { computeLayout } from "@engine/ui";
import { bootstrapMathquestSim, type CombatSnapshot, type GameSnapshot } from "@mathquest/sim-core";
import { COMBAT_ATLAS_ID } from "@mathquest/atlas-recipes";
import { MATE_PAL } from "../render/mate-palette";
import { MATE_THEME } from "../render/mate-theme";
import { STRINGS_RO } from "../strings";
import { solveProblem } from "../bench";
import { createCombatScreen, drawBattle, type CombatScreenActions } from "./combat-screen";

interface Quad {
  x: number;
  y: number;
  w: number;
  h: number;
  atlasId: string | undefined;
  frame: string | undefined;
  color: string | undefined;
  alpha: number;
}

function recordingSurface(): { surface: never; quads: Quad[] } {
  const quads: Quad[] = [];
  const quad = (
    x: number,
    y: number,
    w: number,
    h: number,
    atlasId: string | undefined,
    frame: string | undefined,
    color: string | undefined,
    alpha: number,
  ): void => {
    quads.push({ x, y, w, h, atlasId, frame, color, alpha });
  };
  const surface = {
    quad,
    rect: (x: number, y: number, w: number, h: number, color: string, alpha = 1) =>
      quad(x, y, w, h, undefined, undefined, color, alpha),
    sprite: (x: number, y: number, w: number, h: number, atlasId: string, frame: string, alpha = 1, tint?: string) =>
      quad(x, y, w, h, atlasId, frame, tint, alpha),
  };
  return { surface: surface as never, quads };
}

const NO_ACTIONS: CombatScreenActions = {
  chooseAction: () => {},
  appendDigit: () => {},
  backspace: () => {},
  submit: () => {},
  submitChoice: () => {},
  acknowledgeTeach: () => {},
  useLifeline: () => {},
  restart: () => {},
};

const VIEW = { w: 1280, h: 800 };

function creature(quads: readonly Quad[]): Quad | undefined {
  return quads.find((q) => q.atlasId === COMBAT_ATLAS_ID && q.frame?.startsWith("enemy/") === true);
}

describe("the combat screen plays the hit effects", () => {
  it("drawBattle with no effects draws what it drew before, and a still effect frame moves nothing", () => {
    const plain = recordingSurface();
    drawBattle(plain.surface, VIEW.w, VIEW.h, 40, 560, "dragon", 24);
    const still = recordingSurface();
    const sprite = { dx: 0, tint: undefined };
    drawBattle(still.surface, VIEW.w, VIEW.h, 40, 560, "dragon", 24, {
      hero: sprite,
      enemy: sprite,
      shakeX: 0,
      shakeY: 0,
    });
    expect(still.quads).toEqual(plain.quads);
  });

  it("a correct Atacă recoils and tints the creature at contact, and draws its yellow damage number", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const screen = createCombatScreen(NO_ACTIONS, STRINGS_RO);
    const startId = sim.getSnapshot().run.reachableIds[0];
    if (startId === undefined) throw new Error("no start node");
    sim.chooseNode(startId);
    sim.chooseAction("attack");
    const before: GameSnapshot = sim.getSnapshot();
    if (before.mode !== "combat" || before.combat.problem === null) throw new Error("not answering");
    const answer = solveProblem(before.combat.problem);
    if (answer === null) throw new Error("unsolvable");
    sim.submitAnswer(answer);
    const after = sim.getSnapshot();
    if (after.mode !== "combat") throw new Error("the fight ended early");
    const combat: CombatSnapshot = after.combat;

    screen.refresh(combat, "", after.run.lifelines);
    computeLayout(screen.root, 0, 0, MATE_THEME, { width: VIEW.w, height: VIEW.h });
    screen.observe(before, 0);
    const idle = recordingSurface();
    screen.drawScene(idle.surface, combat, VIEW.w, VIEW.h, 0, false);

    screen.observe(after, 1000);
    const hit = recordingSurface();
    screen.drawScene(hit.surface, combat, VIEW.w, VIEW.h, 1080, false);
    const still = creature(idle.quads);
    const struck = creature(hit.quads);
    expect(still?.color).toBeUndefined();
    expect(struck?.color).toBe(MATE_PAL.salmon);
    expect((struck?.x ?? 0) - (still?.x ?? 0)).toBe(6);

    const calm = recordingSurface();
    screen.drawScene(calm.surface, combat, VIEW.w, VIEW.h, 1080, true);
    expect(creature(calm.quads)).toMatchObject({ x: still?.x, color: MATE_PAL.salmon });

    const fx = recordingSurface();
    screen.drawFx(fx.surface, combat, 1080, false);
    const glyphs = fx.quads.filter((q) => q.color === MATE_PAL.yellow && q.frame !== undefined);
    expect(glyphs).toHaveLength(2);
    expect(fx.quads.filter((q) => q.color === MATE_PAL.ink && q.frame !== undefined)).toHaveLength(16);
  });

  it("a new fight starts with no effects left over from the last one", () => {
    const sim = bootstrapMathquestSim({ seed: 1 });
    const screen = createCombatScreen(NO_ACTIONS, STRINGS_RO);
    const firstId = sim.getSnapshot().run.reachableIds[0];
    if (firstId === undefined) throw new Error("no start node");
    sim.chooseNode(firstId);
    screen.observe(sim.getSnapshot(), 0);
    let guard = 0;
    while (sim.getSnapshot().mode === "combat" && guard++ < 20) {
      sim.chooseAction("attack");
      const asking = sim.getSnapshot();
      if (asking.mode !== "combat" || asking.combat.problem === null) throw new Error("not answering");
      const answer = solveProblem(asking.combat.problem);
      if (answer === null) throw new Error("unsolvable");
      screen.observe(asking, 0);
      sim.submitAnswer(answer);
      screen.observe(sim.getSnapshot(), 1000);
    }
    while (sim.getSnapshot().mode === "level_up") sim.chooseLevelUp(0);
    if (sim.getSnapshot().mode === "loot") sim.chooseLoot(-1);
    screen.observe(sim.getSnapshot(), 1010);
    const nextId = sim.getSnapshot().run.reachableIds[0];
    if (nextId === undefined) throw new Error("no next node");
    sim.chooseNode(nextId);
    const next = sim.getSnapshot();
    if (next.mode !== "combat") throw new Error("the next node is not a fight");
    screen.observe(next, 1020);

    screen.refresh(next.combat, "", next.run.lifelines);
    computeLayout(screen.root, 0, 0, MATE_THEME, { width: VIEW.w, height: VIEW.h });
    const scene = recordingSurface();
    screen.drawScene(scene.surface, next.combat, VIEW.w, VIEW.h, 1100, false);
    expect(creature(scene.quads)?.color).toBeUndefined();
    const fx = recordingSurface();
    screen.drawFx(fx.surface, next.combat, 1100, false);
    expect(fx.quads.filter((q) => q.color === MATE_PAL.yellow)).toEqual([]);
  });
});
