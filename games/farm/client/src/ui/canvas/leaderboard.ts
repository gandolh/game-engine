import { EDG } from "@engine/core";
import { easeOutBack } from "@engine/core/animation";
import { box, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import { personalityColor } from "../colors";

export interface LeaderboardRow {
  rank: number;
  id: number;
  name: string;
  personality: string;
  gold: number;
  unsoldValue: number;
  totalValue: number;
}

const BUMP_DURATION_S = 0.35;
const BUMP_PEAK_SCALE = 1.3;

const RANK_COLORS: Record<number, string> = {
  1: EDG.gold,
  2: EDG.silver,
  3: EDG.clay,
};

function rankColor(rank: number): string {
  return RANK_COLORS[rank] ?? EDG.steel;
}

interface BumpState {
  active: boolean;
  elapsed: number;
}

interface RowNodes {
  readonly root: ContainerNode;
  readonly rankLbl: LabelNode;
  readonly nameLbl: LabelNode;
  readonly personalityLbl: LabelNode;
  readonly totalLbl: LabelNode;
  readonly bump: BumpState;
  prevTotal: number;
}

export interface Leaderboard {
  readonly root: ContainerNode;
  refresh(rows: readonly LeaderboardRow[], dtMs?: number): boolean;
}

function buildRow(): RowNodes {
  const rankLbl = label("#0", { color: EDG.steel });
  const nameLbl = label("", { color: EDG.white });
  const personalityLbl = label("", { color: EDG.mauve });
  const totalLbl = label("0g", { color: EDG.gold });

  const root = box({ direction: "row", gap: 6, align: "center" }, [rankLbl, nameLbl, personalityLbl, totalLbl]);

  return {
    root,
    rankLbl,
    nameLbl,
    personalityLbl,
    totalLbl,
    bump: { active: false, elapsed: 0 },
    prevTotal: -1,
  };
}

export function createLeaderboard(): Leaderboard {
  const title = label("Standings", { color: EDG.white });
  const rowsBox = box({ direction: "column", gap: 4, align: "stretch" }, []);
  const root = panel({ direction: "column", gap: 6, align: "stretch" }, [title, rowsBox]);

  const rowCache = new Map<number, RowNodes>();

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }
  function setColor(lbl: LabelNode, color: string): void {
    if (lbl.color !== color) lbl.color = color;
  }

  function refresh(rows: readonly LeaderboardRow[], dtMs = 0): boolean {
    changed = false;
    const dtSec = Math.min(Math.max(dtMs, 0) / 1000, 0.1);

    const currentIds = new Set(rows.map((r) => r.id));
    for (const [id] of rowCache) {
      if (!currentIds.has(id)) {
        rowCache.delete(id);
        changed = true;
      }
    }

    const nextChildren = rows.map((row, index) => {
      let nodes = rowCache.get(row.id);
      if (nodes === undefined) {
        nodes = buildRow();
        rowCache.set(row.id, nodes);
        changed = true;
      }

      if (nodes.prevTotal >= 0 && row.totalValue > nodes.prevTotal) {
        nodes.bump.active = true;
        nodes.bump.elapsed = 0;
      }
      nodes.prevTotal = row.totalValue;

      if (nodes.bump.active) {
        nodes.bump.elapsed += dtSec;
        if (nodes.bump.elapsed >= BUMP_DURATION_S) {
          nodes.bump.active = false;
          nodes.bump.elapsed = 0;
          nodes.totalLbl.scale = 1;
        } else {
          const t = nodes.bump.elapsed / BUMP_DURATION_S;
          const bump =
            t < 0.5 ? easeOutBack(t * 2) * (BUMP_PEAK_SCALE - 1) : (1 - (t - 0.5) * 2) * (BUMP_PEAK_SCALE - 1);
          nodes.totalLbl.scale = 1 + bump;
        }
      }

      setText(nodes.rankLbl, `#${row.rank}`);
      setColor(nodes.rankLbl, rankColor(row.rank));
      setText(nodes.nameLbl, row.name);
      setText(nodes.personalityLbl, row.personality);
      setColor(nodes.personalityLbl, personalityColor(row.personality));
      setText(nodes.totalLbl, `${row.totalValue}g`);

      if (rowsBox.children[index] !== nodes.root) {
        changed = true;
      }
      return nodes.root;
    });

    rowsBox.children = nextChildren;

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
