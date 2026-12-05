import { describe, expect, it } from "vitest";
import { MIN_VIEWPORT, assertFitsViewport, computeLayout } from "@engine/ui";
import type { ButtonNode, UINode } from "@engine/ui";
import type { Grade } from "@mathquest/sim-core";
import { MATE_THEME } from "../render/mate-theme";
import { STRINGS_EN, STRINGS_RO, type Strings } from "../strings";
import { createClassScreen } from "./class-screen";

function walk(node: UINode, out: UINode[] = []): UINode[] {
  out.push(node);
  for (const c of node.children) walk(c, out);
  return out;
}
const labels = (root: UINode): string[] => walk(root).flatMap((n) => (n.kind === "label" ? [n.text] : []));
const buttons = (root: UINode): ButtonNode[] => walk(root).filter((n): n is ButtonNode => n.kind === "button");

function screenFor(strings: Strings, picked: Grade[] = []) {
  return createClassScreen({ chooseClass: (cls) => picked.push(cls) }, strings);
}

describe("the class card (brief 45)", () => {
  it("reads in Romanian and English: a title, one line, four classes", () => {
    const ro = screenFor(STRINGS_RO);
    ro.refresh({ last: 1, won: [] });
    expect(labels(ro.root)).toEqual(["Alege clasa", "Lupta finală e la clasa aleasă"]);
    expect(buttons(ro.root).map((b) => b.label)).toEqual(["Clasa I", "Clasa II", "Clasa III", "Clasa IV"]);
    const en = screenFor(STRINGS_EN);
    en.refresh({ last: 1, won: [] });
    expect(labels(en.root)).toEqual(["Choose your class", "The final fight is at the class you pick"]);
    expect(buttons(en.root).map((b) => b.label)).toEqual(["Class I", "Class II", "Class III", "Class IV"]);
  });

  it("a won class gets a star, and every class stays open", () => {
    const screen = screenFor(STRINGS_RO);
    screen.refresh({ last: 3, won: [1, 3] });
    expect(buttons(screen.root).map((b) => b.label)).toEqual(["Clasa I ★", "Clasa II", "Clasa III ★", "Clasa IV"]);
    expect(buttons(screen.root).every((b) => b.onActivate !== undefined)).toBe(true);
  });

  it("each button picks its class", () => {
    const picked: Grade[] = [];
    const screen = screenFor(STRINGS_EN, picked);
    screen.refresh({ last: 1, won: [] });
    for (const b of buttons(screen.root)) b.onActivate?.();
    expect(picked).toEqual([1, 2, 3, 4]);
  });

  it("focus starts on the class picked last; a new player's record starts on I", () => {
    const screen = screenFor(STRINGS_RO);
    expect(screen.focusTarget({ last: 3, won: [] }).label).toBe("Clasa III");
    expect(screen.focusTarget({ last: 1, won: [] }).label).toBe("Clasa I");
  });

  it("refresh reports a change only when a star changes", () => {
    const screen = screenFor(STRINGS_RO);
    expect(screen.refresh({ last: 1, won: [] })).toBe(true);
    expect(screen.refresh({ last: 2, won: [] })).toBe(false);
    expect(screen.refresh({ last: 2, won: [2] })).toBe(true);
  });

  it("fits MIN_VIEWPORT with every star showing, in both languages", () => {
    for (const strings of [STRINGS_RO, STRINGS_EN]) {
      const screen = screenFor(strings);
      screen.refresh({ last: 4, won: [1, 2, 3, 4] });
      computeLayout(screen.root, 0, 0, MATE_THEME, { width: MIN_VIEWPORT.width, height: MIN_VIEWPORT.height });
      assertFitsViewport(screen.root, MIN_VIEWPORT, { what: "MateQuest class card" });
    }
  });
});
