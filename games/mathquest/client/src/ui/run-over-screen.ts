import { button, label, panel } from "@engine/ui";
import type { ContainerNode } from "@engine/ui";
import type { MathTopic, RunView } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import type { Strings } from "../strings";

const TOPICS: readonly MathTopic[] = ["addition", "subtraction", "multiplication", "comparison"];

export interface RunOverScreenActions {
  newRun(): void;
}

export interface RunOverScreen {
  readonly root: ContainerNode;
  refresh(mode: "run_won" | "run_lost", run: RunView): boolean;
}

export function createRunOverScreen(actions: RunOverScreenActions, strings: Strings): RunOverScreen {
  const bannerLbl = label("", { color: MATE_PAL.gold, scale: 3 });
  const summaryLbl = label("", { color: MATE_PAL.cream });
  const masteryLbls = TOPICS.map(() => label("", { color: MATE_PAL.steel }));
  const newRunBtn = button(strings.newRun, { onActivate: () => actions.newRun() });
  const root = panel({ direction: "column", gap: 16, align: "center", padding: 24 }, [
    bannerLbl,
    summaryLbl,
    ...masteryLbls,
    newRunBtn,
  ]);

  let changed = false;
  let firstRefresh = true;

  function refresh(mode: "run_won" | "run_lost", run: RunView): boolean {
    changed = false;

    const nextBanner = mode === "run_won" ? strings.runWon : strings.runLost;
    if (bannerLbl.text !== nextBanner) {
      bannerLbl.text = nextBanner;
      changed = true;
    }

    const nextSummary = strings.runSummary(run.visitedIds.length, run.warriorHp, run.warriorMaxHp);
    if (summaryLbl.text !== nextSummary) {
      summaryLbl.text = nextSummary;
      changed = true;
    }

    TOPICS.forEach((topic, i) => {
      const lbl = masteryLbls[i]!;
      const next = strings.masteryLine(topic, run.mastery.topics[topic]);
      if (lbl.text !== next) {
        lbl.text = next;
        changed = true;
      }
    });

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
