import { describe, it, expect } from "vitest";
import { MIN_VIEWPORT, assertFitsViewport, computeLayout } from "@engine/ui";
import type { ButtonNode, UINode } from "@engine/ui";
import { MATE_THEME } from "../render/mate-theme";
import { createRestScreen } from "./rest-screen";
import { STRINGS_EN, STRINGS_RO } from "../strings";

function walk(node: UINode, out: UINode[] = []): UINode[] {
  out.push(node);
  for (const c of node.children) walk(c, out);
  return out;
}

describe("rest screen", () => {
  it("shows both options with the heal amount, in Romanian and English", () => {
    const ro = createRestScreen({ chooseRest: () => {} }, STRINGS_RO);
    ro.refresh(12);
    const roText = walk(ro.root).flatMap((n) => (n.kind === "label" ? [n.text] : []));
    expect(roText).toContain("+12 PS");
    expect(roText).toContain("Alege o îmbunătățire");
    const en = createRestScreen({ chooseRest: () => {} }, STRINGS_EN);
    en.refresh(0);
    const enText = walk(en.root).flatMap((n) => (n.kind === "label" ? [n.text] : []));
    expect(enText).toContain("+0 HP");
  });

  it("each button posts its option", () => {
    const got: string[] = [];
    const screen = createRestScreen({ chooseRest: (o) => got.push(o) }, STRINGS_EN);
    screen.refresh(20);
    const btns = walk(screen.root).filter((n): n is ButtonNode => n.kind === "button");
    expect(btns.map((b) => b.label)).toEqual(["Rest", "Train"]);
    for (const b of btns) b.onActivate?.();
    expect(got).toEqual(["heal", "train"]);
  });

  it("refresh reports a change only when the heal amount changes", () => {
    const screen = createRestScreen({ chooseRest: () => {} }, STRINGS_EN);
    expect(screen.refresh(20)).toBe(true);
    expect(screen.refresh(20)).toBe(false);
    expect(screen.refresh(5)).toBe(true);
  });

  it("fits MIN_VIEWPORT", () => {
    for (const strings of [STRINGS_RO, STRINGS_EN]) {
      const screen = createRestScreen({ chooseRest: () => {} }, strings);
      screen.refresh(20);
      computeLayout(screen.root, 0, 0, MATE_THEME, { width: MIN_VIEWPORT.width, height: MIN_VIEWPORT.height });
      assertFitsViewport(screen.root, MIN_VIEWPORT, { what: "MateQuest rest card" });
    }
  });
});
