import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { box, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";

export interface VillagerPanelState {
  id: number;
  job: string;
  fsm: string;
  carryGood: string | null;
}

export interface VillagerPanel {
  readonly root: ContainerNode;
  refresh(state: VillagerPanelState): boolean;
  markOpened(): void;
}

export function createVillagerPanel(): VillagerPanel {
  const titleLbl = label("Villager", { color: EDG.cyan });
  const header = box({ direction: "row", align: "center", gap: 8 }, [titleLbl]);

  const jobLbl = label("", { color: EDG.gold, scale: 2 });
  const fsmLbl = label("");
  const cargoLbl = label("");
  const hintLbl = label("[Esc to release]", { muted: true });

  const root = panel({ direction: "column", gap: 6, width: 288 }, [header, jobLbl, fsmLbl, cargoLbl, hintLbl]);

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }

  function refresh(state: VillagerPanelState): boolean {
    changed = false;
    setText(titleLbl, `Villager #${state.id}`);
    setText(jobLbl, jobLabel(state.job));
    setText(fsmLbl, `Activity: ${state.fsm}`);
    setText(cargoLbl, `Carrying: ${state.carryGood !== null ? titleCase(state.carryGood) : "none"}`);

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  function markOpened(): void {
    firstRefresh = true;
  }

  return { root, refresh, markOpened };
}

function titleCase(word: string): string {
  return word.length === 0 ? word : word[0]!.toUpperCase() + word.slice(1);
}

function jobLabel(job: string): string {
  return `Job: ${titleCase(job)}`;
}
