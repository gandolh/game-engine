import { describe, expect, it } from "vitest";
import { assertFitsViewport, computeLayout, MIN_VIEWPORT } from "@engine/ui";
import type { UINode } from "@engine/ui";
import { NewGameModal, type KeptTown } from "./new-game-modal";

function textsOf(node: UINode): string[] {
  const own = node.kind === "label" ? [node.text] : node.kind === "button" ? [node.label] : [];
  return [...own, ...node.children.flatMap(textsOf)];
}

function modalWith(town: Pick<KeptTown, "day" | "mode">): NewGameModal {
  return new NewGameModal(
    { onChoose: () => undefined, keptTown: { ...town, onContinue: () => undefined } },
    { openAtStart: true },
  );
}

describe("the start dialog with a kept town", () => {
  it.each([
    ["challenge", "Day 24, Challenge. Founding a new town replaces it."],
    ["cozy", "Day 24, Cozy. Founding a new town replaces it."],
  ] as const)("offers it above the rulesets (%s)", (mode, line) => {
    const texts = textsOf(modalWith({ day: 24, mode }).root);
    expect(texts.slice(0, 4)).toEqual(["Your last town", "Continue", line, "Found your settlement"]);
  });

  it("fits the smallest window with a four-digit day", () => {
    const { root } = modalWith({ day: 9999, mode: "challenge" });
    computeLayout(root, 0, 0);
    const { width, height } = root.rect;
    computeLayout(root, (MIN_VIEWPORT.width - width) / 2, (MIN_VIEWPORT.height - height) / 2);
    assertFitsViewport(root, MIN_VIEWPORT, { includeContent: true });
  });

  it("is as large as it was before towns were kept, without one and once it is gone", () => {
    const plain = new NewGameModal({ onChoose: () => undefined }, { openAtStart: true });
    const dropped = modalWith({ day: 24, mode: "cozy" });
    dropped.dropKeptTown();
    for (const { root } of [plain, dropped]) {
      computeLayout(root, 0, 0);
      expect(root.rect).toEqual({ x: 0, y: 0, width: 485, height: 250 });
    }
  });
});
