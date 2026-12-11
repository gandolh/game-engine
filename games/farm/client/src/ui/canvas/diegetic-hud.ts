import { EDG } from "@engine/core";
import { label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import type { EventFeedRow } from "./event-feed";
import type { LeaderboardRow } from "./leaderboard";

const NOTICE_LINES = 4;
const STANDINGS_LINES = 3;

export interface NoticeBoardState {
  events: readonly EventFeedRow[];
}
export interface StandingsPostState {
  day: number;
  timeLabel: string;
  rows: readonly LeaderboardRow[];
}

interface DiegeticPanel<S> {
  readonly root: ContainerNode;
  refresh(state: S): boolean;
}

export type NoticeBoard = DiegeticPanel<NoticeBoardState>;
export type StandingsPost = DiegeticPanel<StandingsPostState>;

function setText(lbl: LabelNode, text: string): boolean {
  if (lbl.text === text) return false;
  lbl.text = text;
  return true;
}

export function createNoticeBoard(): NoticeBoard {
  const title = label("Notice board", { color: EDG.tan });
  const lines: LabelNode[] = [];
  for (let i = 0; i < NOTICE_LINES; i++) lines.push(label("", { color: EDG.cream }));
  const root = panel({ direction: "column", gap: 2, align: "start", padding: 6 }, [title, ...lines]);

  let changed = false;
  let firstRefresh = true;

  function refresh(state: NoticeBoardState): boolean {
    changed = false;
    const recent = state.events.slice(-NOTICE_LINES).reverse();
    for (const [i, line] of lines.entries()) {
      const row = recent[i];
      const text = row !== undefined ? `Day ${row.day}: ${row.text}` : "";
      const high = row !== undefined && (row.drama ?? 0) >= 0.7;
      if (setText(line, text)) changed = true;
      const wantColor = high ? EDG.gold : EDG.cream;
      if (line.color !== wantColor) line.color = wantColor;
    }
    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}

export function createStandingsPost(): StandingsPost {
  const header = label("", { color: EDG.silver });
  const rows: LabelNode[] = [];
  for (let i = 0; i < STANDINGS_LINES; i++) rows.push(label("", { color: EDG.cream }));
  const root = panel({ direction: "column", gap: 2, align: "start", padding: 6 }, [
    label("Standings", { color: EDG.tan }),
    header,
    ...rows,
  ]);

  const RANK_COLOR = [EDG.gold, EDG.silver, EDG.clay] as const;

  let changed = false;
  let firstRefresh = true;

  function refresh(state: StandingsPostState): boolean {
    changed = false;
    if (setText(header, `Day ${state.day}  ${state.timeLabel}`)) changed = true;
    for (const [i, line] of rows.entries()) {
      const row = state.rows[i];
      const text = row !== undefined ? `${i + 1}. ${row.name}  ${row.totalValue}g` : "";
      if (setText(line, text)) changed = true;
      const wantColor = RANK_COLOR[i] ?? EDG.cream;
      if (line.color !== wantColor) line.color = wantColor;
    }
    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
