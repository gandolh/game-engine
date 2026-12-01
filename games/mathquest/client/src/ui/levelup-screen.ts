import { box, button, label, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode, LabelNode } from "@engine/ui";
import type { UpgradeOffer } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import type { Strings } from "../strings";

const OFFER_SLOTS = 2;

export interface LevelUpScreenActions {
  chooseUpgrade(index: number): void;
}

interface OfferCard {
  readonly card: ContainerNode;
  readonly btn: ButtonNode;
  readonly descLbl: LabelNode;
}

export interface LevelUpScreen {
  readonly root: ContainerNode;
  refresh(offers: readonly UpgradeOffer[]): boolean;
}

function makeOfferCard(index: number, actions: LevelUpScreenActions): OfferCard {
  const btn = button("", { onActivate: () => actions.chooseUpgrade(index) });
  const descLbl = label("", { color: MATE_PAL.steel, maxWidth: 220 });
  const card = panel({ direction: "column", gap: 6, align: "center", padding: 12 }, [btn, descLbl]);
  return { card, btn, descLbl };
}

export function createLevelUpScreen(actions: LevelUpScreenActions, strings: Strings): LevelUpScreen {
  const titleLbl = label(strings.levelUpTitle, { color: MATE_PAL.gold, scale: 3 });
  const cards: readonly OfferCard[] = Array.from({ length: OFFER_SLOTS }, (_, i) => makeOfferCard(i, actions));
  const offerRow = box(
    { direction: "row", gap: 16 },
    cards.map((c) => c.card),
  );
  const root = panel({ direction: "column", gap: 16, align: "center", padding: 24 }, [titleLbl, offerRow]);

  let changed = false;
  let firstRefresh = true;

  function refresh(offers: readonly UpgradeOffer[]): boolean {
    changed = false;
    for (let i = 0; i < OFFER_SLOTS; i++) {
      const offer = offers[i];
      const nextLabel = offer?.label ?? "";
      const nextDesc = offer?.desc ?? "";
      const c = cards[i]!;
      if (c.btn.label !== nextLabel) {
        c.btn.label = nextLabel;
        changed = true;
      }
      if (c.descLbl.text !== nextDesc) {
        c.descLbl.text = nextDesc;
        changed = true;
      }
    }
    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
