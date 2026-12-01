import { EDG } from "@engine/core";
import { box, label, layoutText, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";

const DESCRIPTION_MAX_WIDTH = 330;
export const TOOLTIP_CURSOR_OFFSET = { dx: 12, dy: -20 } as const;

export interface TooltipState {
  label: string | null;
  description?: string | null;
}

export interface Tooltip {
  readonly root: ContainerNode;
  refresh(state: TooltipState): boolean;
  isVisible(): boolean;
}

function setText(lbl: LabelNode, text: string): boolean {
  if (lbl.text === text) return false;
  lbl.text = text;
  return true;
}

function wrapDescription(text: string): string {
  const laid = layoutText(text, { maxWidth: DESCRIPTION_MAX_WIDTH });
  return laid.lines.map((l) => l.text).join("\n");
}

export function createTooltip(): Tooltip {
  const titleLbl = label("", { color: EDG.cream });
  const descLbl = label("", { color: EDG.steel });

  const column = box({ direction: "column", gap: 2 }, [titleLbl, descLbl]);
  const root = panel({ direction: "row" }, [column]);
  root.opacity = 0;

  let changed = false;
  let firstRefresh = true;
  let visible = false;

  function refresh(state: TooltipState): boolean {
    changed = false;

    if (state.label === null) {
      if (root.opacity !== 0) changed = true;
      root.opacity = 0;
      visible = false;
      const result = changed || firstRefresh;
      firstRefresh = false;
      return result;
    }

    if (root.opacity !== 1) changed = true;
    root.opacity = 1;
    visible = true;

    if (setText(titleLbl, state.label)) changed = true;

    const description = state.description ?? null;
    const wrapped = description !== null && description !== "" ? wrapDescription(description) : "";
    if (setText(descLbl, wrapped)) changed = true;

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh, isVisible: () => visible };
}
