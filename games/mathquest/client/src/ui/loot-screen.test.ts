import { describe, expect, it } from "vitest";
import { MIN_VIEWPORT, assertFitsViewport, computeLayout } from "@engine/ui";
import type { ButtonNode, LabelNode, UINode } from "@engine/ui";
import { CHARM_ITEMS, toItemView, type ItemView } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import { MATE_THEME } from "../render/mate-theme";
import { STRINGS_EN, STRINGS_RO, type Strings } from "../strings";
import { createLootScreen } from "./loot-screen";

function walk(node: UINode, out: UINode[] = []): UINode[] {
  out.push(node);
  for (const c of node.children) walk(c, out);
  return out;
}
const labels = (root: UINode): LabelNode[] => walk(root).filter((n): n is LabelNode => n.kind === "label");
const buttons = (root: UINode): ButtonNode[] => walk(root).filter((n): n is ButtonNode => n.kind === "button");

function charm(id: NonNullable<ItemView["charm"]>, locale: "ro" | "en" = "ro"): ItemView {
  const item = CHARM_ITEMS.find((i) => i.charm === id);
  if (item === undefined) throw new Error(`no charm ${id}`);
  return toItemView(item, locale);
}

const SWORD: ItemView = { id: "sabie-ascutita", name: "Sabie ascuțită", bonus: { atk: 2 } };
const SCROLL: ItemView = {
  id: "pergament-indicii",
  name: "Pergament cu indicii",
  bonus: {},
  lifeline: { kind: "hint", charges: 2 },
};

function screenFor(strings: Strings) {
  return createLootScreen({ chooseLoot: () => {}, skipLoot: () => {} }, strings);
}

describe("loot screen: charms (brief 44)", () => {
  it("a charm's card shows its rule where an item's bonus goes, in cyan; a stat item's stays green", () => {
    const screen = screenFor(STRINGS_RO);
    screen.refresh([SWORD, charm("comeback"), SCROLL]);
    expect(
      buttons(screen.root)
        .slice(0, 3)
        .map((b) => b.label),
    ).toEqual(["Sabie ascuțită", "Apă vie", "Pergament cu indicii"]);
    const rule = labels(screen.root).find((l) => l.text === "După o greșeală, următorul bun: +4");
    expect(rule?.color).toBe(MATE_PAL.cyan);
    const bonus = labels(screen.root).find((l) => l.text === STRINGS_RO.bonusSummary(SWORD.bonus));
    expect(bonus?.color).toBe(MATE_PAL.green);
  });

  it("every charm's rule reads in Romanian and English", () => {
    const ro = screenFor(STRINGS_RO);
    ro.refresh([charm("fourth-double"), charm("first-strong"), charm("mend-on-solve")]);
    expect(labels(ro.root).map((l) => l.text)).toEqual(
      expect.arrayContaining([
        "Al 4-lea răspuns bun: dublu",
        "Primul răspuns bun din luptă: +4",
        "Fiecare răspuns bun: +1 PS",
      ]),
    );
    const en = screenFor(STRINGS_EN);
    en.refresh([charm("shield-mends", "en"), charm("comeback", "en"), charm("fourth-double", "en")]);
    expect(
      buttons(en.root)
        .slice(0, 3)
        .map((b) => b.label),
    ).toEqual(["Red Thread", "Water of Life", "Silver Coin"]);
    expect(labels(en.root).map((l) => l.text)).toEqual(
      expect.arrayContaining([
        "Landed Shield: also +2 HP",
        "After a miss, the next right answer: +4",
        "Every 4th right answer: double",
      ]),
    );
  });

  it("a slot that held a charm goes back to green when a stat item takes it", () => {
    const screen = screenFor(STRINGS_RO);
    screen.refresh([charm("first-strong"), SWORD, SCROLL]);
    expect(screen.refresh([SWORD, SCROLL, charm("first-strong")])).toBe(true);
    const first = labels(screen.root).find((l) => l.text === STRINGS_RO.bonusSummary(SWORD.bonus));
    expect(first?.color).toBe(MATE_PAL.green);
  });

  it("fits MIN_VIEWPORT with the longest rule on a card, in both languages", () => {
    for (const [strings, locale] of [
      [STRINGS_RO, "ro"],
      [STRINGS_EN, "en"],
    ] as const) {
      const screen = screenFor(strings);
      screen.refresh([charm("comeback", locale), charm("first-strong", locale), charm("fourth-double", locale)]);
      computeLayout(screen.root, 0, 0, MATE_THEME, { width: MIN_VIEWPORT.width, height: MIN_VIEWPORT.height });
      assertFitsViewport(screen.root, MIN_VIEWPORT, { what: `MateQuest loot (charm rules, ${locale})` });
    }
  });
});
