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
  const lootLbl = label("", { color: MATE_PAL.gold });
  const eliteLbl = label("", { color: MATE_PAL.gold });
  const nextLbl = label("", { color: MATE_PAL.cream });
  const masteryLbls = new Map(TOPICS.map((topic) => [topic, label("", { color: MATE_PAL.steel })]));
  const newRunBtn = button(strings.newRun, { onActivate: () => actions.newRun() });
  const root = panel({ direction: "column", gap: 16, align: "center", padding: 24 }, [
    bannerLbl,
    summaryLbl,
    ...masteryLbls.values(),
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

    const names = run.unlocks.blueprints.map((it) => it.name);
    const lines: [typeof lootLbl, string][] = [
      [lootLbl, names.length > 0 ? strings.unlockedLoot(names) : ""],
      [eliteLbl, run.unlocks.elites ? strings.unlockedElites : ""],
      [
        nextLbl,
        run.nextUnlock !== null
          ? strings.nextUnlockLine(run.nextUnlock.topic, run.nextUnlock.correctLeft, run.nextUnlock.item.name)
          : "",
      ],
    ];
    for (const [lbl, next] of lines) {
      if (lbl.text !== next) {
        lbl.text = next;
        changed = true;
      }
    }
    const shown = lines.filter(([, text]) => text !== "").map(([lbl]) => lbl);
    const nextChildren = [bannerLbl, summaryLbl, ...shown, ...masteryLbls.values(), newRunBtn];
    if (root.children.length !== nextChildren.length || root.children.some((c, i) => c !== nextChildren[i])) {
      root.children = nextChildren;
      changed = true;
    }

    for (const [topic, lbl] of masteryLbls) {
      const next = strings.masteryLine(topic, run.mastery.topics[topic]);
      if (lbl.text !== next) {
        lbl.text = next;
        changed = true;
      }
    }

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
