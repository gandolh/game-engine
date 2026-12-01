import { EDG } from "@engine/core";
import { box, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import { formatSeed } from "./home-screen";

export interface LoadingScreenState {
  seed?: number;
  progress: string;
}

export interface LoadingScreen {
  readonly root: ContainerNode;
  refresh(state: LoadingScreenState): boolean;
}

export function createLoadingScreen(): LoadingScreen {
  const titleLbl = label("Loading...", { color: EDG.cream, scale: 2 });
  const seedLbl = label("", { color: EDG.steel });
  const progressLbl = label("", { color: EDG.tan });
  const dotsLbl = label("* * *", { color: EDG.tan, muted: true });

  const column = box({ direction: "column", gap: 12, align: "center" }, [titleLbl, seedLbl, progressLbl, dotsLbl]);
  const root = panel({ direction: "column", align: "center", padding: 24 }, [column]);

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }

  function refresh(state: LoadingScreenState): boolean {
    changed = false;

    setText(seedLbl, state.seed !== undefined ? `Seed ${formatSeed(state.seed)}` : "");
    setText(progressLbl, state.progress);

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
