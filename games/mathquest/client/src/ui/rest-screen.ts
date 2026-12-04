import { box, button, label, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode, LabelNode } from "@engine/ui";
import type { RestOption } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import type { Strings } from "../strings";

export interface RestScreenActions {
  chooseRest(option: RestOption): void;
}

interface OptionCard {
  readonly card: ContainerNode;
  readonly btn: ButtonNode;
  readonly descLbl: LabelNode;
}

export interface RestScreen {
  readonly root: ContainerNode;
  refresh(heal: number): boolean;
}

function makeCard(option: RestOption, actions: RestScreenActions): OptionCard {
  const btn = button("", { onActivate: () => actions.chooseRest(option) });
  const descLbl = label("", { color: MATE_PAL.steel, maxWidth: 220 });
  const card = panel({ direction: "column", gap: 6, align: "center", padding: 12 }, [btn, descLbl]);
  return { card, btn, descLbl };
}

export function createRestScreen(actions: RestScreenActions, strings: Strings): RestScreen {
  const titleLbl = label(strings.restTitle, { color: MATE_PAL.gold, scale: 3 });
  const heal = makeCard("heal", actions);
  const train = makeCard("train", actions);
  train.btn.label = strings.restTrainLabel.label;
  train.descLbl.text = strings.restTrainLabel.desc;
  const row = box({ direction: "row", gap: 16 }, [heal.card, train.card]);
  const root = panel({ direction: "column", gap: 16, align: "center", padding: 24 }, [titleLbl, row]);

  let lastHeal = -1;

  function refresh(amount: number): boolean {
    if (amount === lastHeal) return false;
    lastHeal = amount;
    const text = strings.restHealLabel(amount);
    heal.btn.label = text.label;
    heal.descLbl.text = text.desc;
    return true;
  }

  return { root, refresh };
}
