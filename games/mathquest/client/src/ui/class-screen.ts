import { button, label, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode } from "@engine/ui";
import { ALL_CLASSES, type ClassRecord, type Grade } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import type { Strings } from "../strings";

export interface ClassScreenActions {
  chooseClass(cls: Grade): void;
}

export interface ClassScreen {
  readonly root: ContainerNode;
  /** Sets each button's label from the record; true when something changed. */
  refresh(record: ClassRecord): boolean;
  /** The button focus starts on: the class picked last (a new player's record says I). */
  focusTarget(record: ClassRecord): ButtonNode;
}

/** The card before a run: four classes, all open, a star on each one a run was won at. */
export function createClassScreen(actions: ClassScreenActions, strings: Strings): ClassScreen {
  const titleLbl = label(strings.classTitle, { color: MATE_PAL.gold, scale: 3 });
  const lineLbl = label(strings.classLine, { color: MATE_PAL.cream });
  const buttons = new Map<Grade, ButtonNode>(
    ALL_CLASSES.map((cls) => [
      cls,
      button(strings.classButton(cls, false), { onActivate: () => actions.chooseClass(cls) }),
    ]),
  );
  const root = panel({ direction: "column", gap: 12, align: "center", padding: 24 }, [
    titleLbl,
    lineLbl,
    ...buttons.values(),
  ]);

  let firstRefresh = true;

  function refresh(record: ClassRecord): boolean {
    let changed = firstRefresh;
    firstRefresh = false;
    for (const [cls, btn] of buttons) {
      const next = strings.classButton(cls, record.won.includes(cls));
      if (btn.label !== next) {
        btn.label = next;
        changed = true;
      }
    }
    return changed;
  }

  function focusTarget(record: ClassRecord): ButtonNode {
    const btn = buttons.get(record.last) ?? buttons.get(1);
    if (btn === undefined) throw new Error("class screen: no class I button");
    return btn;
  }

  return { root, refresh, focusTarget };
}
