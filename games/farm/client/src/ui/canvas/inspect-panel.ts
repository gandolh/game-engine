import { EDG } from "@engine/core";
import { box, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import { personalityColor } from "../colors";

export interface InspectState {
  name: string;
  personality: string;
  gold: number;
  fsm: string;
  apCurrent: number;
  apMax: number;
  region: string;
  currentIntention: string | null;
}

export interface InspectPanel {
  readonly root: ContainerNode;
  refresh(state: InspectState): boolean;
  setScale(k: number): void;
}

function setText(lbl: LabelNode, text: string): boolean {
  if (lbl.text === text) return false;
  lbl.text = text;
  return true;
}
function setColor(lbl: LabelNode, color: string): void {
  if (lbl.color !== color) lbl.color = color;
}

export function createInspectPanel(): InspectPanel {
  const nameLbl = label("", { color: EDG.cream });
  const personalityLbl = label("", { color: EDG.steel });
  const goldLbl = label("", { color: EDG.gold });
  const stateLbl = label("", { color: EDG.silver });
  const regionLbl = label("", { color: EDG.steel });
  const intentionLbl = label("", { color: EDG.tan });

  const header = box({ direction: "row", gap: 6, align: "center" }, [nameLbl, personalityLbl]);
  const root = panel({ direction: "column", gap: 2, align: "start", padding: 6 }, [
    header,
    goldLbl,
    stateLbl,
    regionLbl,
    intentionLbl,
  ]);

  const allLabels: LabelNode[] = [nameLbl, personalityLbl, goldLbl, stateLbl, regionLbl, intentionLbl];

  const BASE_ROOT_PADDING = 6;
  const BASE_ROOT_GAP = 2;
  const BASE_HEADER_GAP = 6;
  let scale = 1;

  function setScale(k: number): void {
    if (k === scale) return;
    scale = k;
    for (const lbl of allLabels) lbl.scale = k;
    root.layout = {
      ...root.layout,
      padding: Math.max(1, Math.round(BASE_ROOT_PADDING * k)),
      gap: Math.max(1, Math.round(BASE_ROOT_GAP * k)),
    };
    header.layout = { ...header.layout, gap: Math.max(1, Math.round(BASE_HEADER_GAP * k)) };
  }

  let changed = false;
  let firstRefresh = true;

  function refresh(state: InspectState): boolean {
    changed = false;

    if (setText(nameLbl, state.name)) changed = true;
    if (setText(personalityLbl, `(${state.personality})`)) changed = true;
    setColor(personalityLbl, personalityColor(state.personality));
    if (setText(goldLbl, `Gold ${state.gold}`)) changed = true;
    if (setText(stateLbl, `${state.fsm}  AP ${state.apCurrent}/${state.apMax}`)) changed = true;
    if (setText(regionLbl, `at ${state.region}`)) changed = true;
    if (setText(intentionLbl, state.currentIntention !== null ? `> ${state.currentIntention}` : "")) {
      changed = true;
    }

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh, setScale };
}
