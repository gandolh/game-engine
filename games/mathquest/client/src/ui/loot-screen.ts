import { box, button, label, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode, LabelNode } from "@engine/ui";
import type { ItemView } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import type { Strings } from "../strings";

const OFFER_SLOTS = 3;

export interface LootScreenActions {
  chooseLoot(index: number): void;
  skipLoot(): void;
}

interface ItemCard {
  readonly card: ContainerNode;
  readonly btn: ButtonNode;
  readonly bonusLbl: LabelNode;
  readonly lifelineLbl: LabelNode;
}

export interface LootScreen {
  readonly root: ContainerNode;
  refresh(offers: readonly ItemView[]): boolean;
}

function makeItemCard(index: number, actions: LootScreenActions): ItemCard {
  const btn = button("", { onActivate: () => actions.chooseLoot(index) });
  const bonusLbl = label("", { color: MATE_PAL.green, maxWidth: 200 });
  const lifelineLbl = label("", { color: MATE_PAL.cyan, maxWidth: 200 });
  const card = panel({ direction: "column", gap: 6, align: "center", padding: 12 }, [btn, bonusLbl, lifelineLbl]);
  return { card, btn, bonusLbl, lifelineLbl };
}

export function createLootScreen(actions: LootScreenActions, strings: Strings): LootScreen {
  const titleLbl = label(strings.lootTitle, { color: MATE_PAL.gold, scale: 3 });
  const cards: readonly ItemCard[] = Array.from({ length: OFFER_SLOTS }, (_, i) => makeItemCard(i, actions));
  const offerRow = box(
    { direction: "row", gap: 16 },
    cards.map((c) => c.card),
  );
  const skipBtn = button(strings.lootSkip, { onActivate: () => actions.skipLoot() });
  const root = panel({ direction: "column", gap: 16, align: "center", padding: 24 }, [titleLbl, offerRow, skipBtn]);

  let changed = false;
  let firstRefresh = true;

  function refresh(offers: readonly ItemView[]): boolean {
    changed = false;
    for (let i = 0; i < OFFER_SLOTS; i++) {
      const item = offers[i];
      const nextLabel = item?.name ?? "";
      // A charm has no stat bonus: its rule takes the bonus line, in the charm colour.
      const charm = item?.charm;
      const nextBonus =
        item === undefined ? "" : charm !== undefined ? strings.charmRule[charm] : strings.bonusSummary(item.bonus);
      const nextColor = charm !== undefined ? MATE_PAL.cyan : MATE_PAL.green;
      const nextLifeline = item !== undefined ? strings.lifelineSummary(item.lifeline) : "";
      const c = cards[i]!;
      if (c.btn.label !== nextLabel) {
        c.btn.label = nextLabel;
        changed = true;
      }
      if (c.bonusLbl.text !== nextBonus || c.bonusLbl.color !== nextColor) {
        c.bonusLbl.text = nextBonus;
        c.bonusLbl.color = nextColor;
        changed = true;
      }
      if (c.lifelineLbl.text !== nextLifeline) {
        c.lifelineLbl.text = nextLifeline;
        changed = true;
      }
    }
    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
