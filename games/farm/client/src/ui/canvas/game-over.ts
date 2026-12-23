import { EDG } from "@engine/core";
import { box, button, computeLayout, label, MIN_VIEWPORT, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import type { FinalStandingRow, RunRecap } from "@farm/sim-core/snapshot";
import { formatSeed } from "./home-screen";

export interface GameOverActions {
  onShare(): void;
  onNewRun(): void;
}

export interface GameOverState {
  rows: FinalStandingRow[];
  finalDay: number;
  seed: number;
  recap: RunRecap | null;
  shareStatus: string;
}

const MAX_ROWS = 21;

// Two columns that sit side by side in the smallest window the games support.
const COLUMN_GAP = 24;
const STANDINGS_WIDTH = 680;
const STORY_WIDTH = 500;
const PANEL_WIDTH = STANDINGS_WIDTH + COLUMN_GAP + STORY_WIDTH;

export interface GameOverPanel {
  readonly root: ContainerNode;
  refresh(state: GameOverState): boolean;
}

function cropSummary(crops: FinalStandingRow["crops"] | undefined): string {
  const entries = Object.entries(crops ?? {}) as Array<[string, number | undefined]>;
  const nonZero = entries.filter(([, qty]) => (qty ?? 0) > 0);
  if (nonZero.length === 0) return "-";
  return nonZero.map(([k, qty]) => `${k.slice(0, 1)}:${qty}`).join(" ");
}

function deltaText(d: number): string {
  if (d === 0) return "-";
  return d > 0 ? `+${d}` : `${d}`;
}

function standingLine(row: FinalStandingRow, index: number, recap: RunRecap | null): string {
  const rank = String(index + 1).padEnd(3);
  if (recap !== null) {
    const s = recap.standings[index];
    if (s !== undefined) {
      const delta = deltaText(s.midRankDelta).padEnd(4);
      const name = s.name.padEnd(9);
      const personality = s.personality.padEnd(15);
      const gold = String(s.gold).padStart(5);
      const unsold = String(row.unsoldValue).padStart(5);
      const total = String(s.totalValue).padStart(5);
      return `${rank} ${delta} ${name} ${personality} ${gold}  ${unsold}  ${total}  ${cropSummary(row.crops)}`;
    }
  }
  const name = row.name.padEnd(9);
  const personality = row.personality.padEnd(15);
  const gold = String(row.gold).padStart(5);
  const unsold = String(row.unsoldValue).padStart(5);
  const total = String(row.totalValue).padStart(5);
  return `${rank} ${name} ${personality} ${gold}  ${unsold}  ${total}  ${cropSummary(row.crops)}`;
}

export function createGameOverPanel(actions: GameOverActions): GameOverPanel {
  const headlineLbl = label("", { color: EDG.gold, scale: 2, maxWidth: PANEL_WIDTH });
  const seedLbl = label("", { color: EDG.steel, maxWidth: PANEL_WIDTH });

  const rowLbls: LabelNode[] = [];
  for (let i = 0; i < MAX_ROWS; i++) {
    const lbl = label("", { color: EDG.cream, maxWidth: STANDINGS_WIDTH });
    rowLbls.push(lbl);
  }
  const standingsBox = box({ direction: "column", gap: 2, padding: 0 }, rowLbls);

  const winnerLbl = label("", { color: EDG.gold, maxWidth: STANDINGS_WIDTH });

  const arcsHeaderLbl = label("Season arcs", { color: EDG.tan });
  const arcLbls: LabelNode[] = [];
  const rivalryLbls: LabelNode[] = [];
  const MAX_ARCS = 12;
  const MAX_RIVALRIES = 12;
  for (let i = 0; i < MAX_ARCS; i++) arcLbls.push(label("", { color: EDG.cream, maxWidth: STORY_WIDTH }));
  for (let i = 0; i < MAX_RIVALRIES; i++) rivalryLbls.push(label("", { color: EDG.red, maxWidth: STORY_WIDTH }));
  const arcsBox = box({ direction: "column", gap: 2, padding: 0 }, []);

  const shareBtn = button("Share this run", { onActivate: () => actions.onShare() });
  const newRunBtn = button("New run", { onActivate: () => actions.onNewRun() });
  const shareStatusLbl = label("", { color: EDG.steel, maxWidth: STANDINGS_WIDTH });
  const shareRow = box({ direction: "row", gap: 12, align: "center", padding: 0 }, [
    shareBtn,
    newRunBtn,
    shareStatusLbl,
  ]);

  const columns = box({ direction: "row", gap: COLUMN_GAP, padding: 0 }, [
    box({ direction: "column", gap: 10, padding: 0, width: STANDINGS_WIDTH }, [standingsBox, winnerLbl]),
    box({ direction: "column", gap: 10, padding: 0, width: STORY_WIDTH }, [arcsHeaderLbl, arcsBox]),
  ]);
  const column = box({ direction: "column", gap: 10, padding: 0 }, [headlineLbl, seedLbl, shareRow, columns]);
  const root = panel({ direction: "column", padding: 20 }, [column]);

  /** Shows every line there is, then drops arcs from the last one until the panel fits the smallest window. */
  function fitLines(): void {
    const rivalries = rivalryLbls.filter((l) => l.text !== "");
    let shown = arcLbls.filter((l) => l.text !== "").length;
    do {
      arcsBox.children = [...arcLbls.slice(0, shown), ...rivalries];
      computeLayout(root, 0, 0);
    } while (root.rect.height > MIN_VIEWPORT.height && shown-- > 0);
  }

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }

  function refresh(state: GameOverState): boolean {
    changed = false;

    setText(headlineLbl, state.recap?.headline ?? "");
    setText(
      seedLbl,
      `Run #${(state.seed >>> 0).toString(16)}  (seed ${formatSeed(state.seed)}), final standings after ${state.finalDay} ${state.finalDay === 1 ? "day" : "days"}`,
    );

    for (let i = 0; i < MAX_ROWS; i++) {
      const row = state.rows[i];
      const lbl = rowLbls[i];
      if (lbl === undefined) continue;
      setText(lbl, row !== undefined ? standingLine(row, i, state.recap) : "");
    }

    const winner = state.rows[0];
    setText(winnerLbl, winner !== undefined ? `Winner: ${winner.name} (${winner.totalValue}g total value)` : "");

    const arcs = state.recap?.arcs ?? [];
    for (let i = 0; i < MAX_ARCS; i++) {
      const lbl = arcLbls[i];
      if (lbl === undefined) continue;
      setText(lbl, arcs[i] ?? "");
    }

    const rivalries = state.recap?.rivalries ?? [];
    for (let i = 0; i < MAX_RIVALRIES; i++) {
      const lbl = rivalryLbls[i];
      if (lbl === undefined) continue;
      setText(lbl, rivalries[i] ?? "");
    }

    setText(shareStatusLbl, state.shareStatus);

    const result = changed || firstRefresh;
    firstRefresh = false;
    if (result) fitLines();
    return result;
  }

  return { root, refresh };
}
