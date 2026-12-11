import type { Rng } from "@engine/core";
import type { Grade } from "../combat/types";
import { shuffled } from "../shuffle";
import { BOSS_GRADE } from "./constants";

export type NodeType = "combat" | "elite" | "rest" | "boss";

export type Zone = 0 | 1 | 2 | 3;

export function zoneForRow(row: number): Zone {
  return row < 2 ? 0 : row < 4 ? 1 : row < 6 ? 2 : 3;
}

export interface MapNode {
  readonly id: number;
  readonly type: NodeType;
  readonly row: number;
  readonly col: number;
  readonly grade: Grade;
  readonly zone: Zone;
  readonly next: readonly number[];
}

export interface RunMap {
  readonly nodes: readonly MapNode[];
  readonly startIds: readonly number[];
  readonly bossId: number;
}

interface DraftNode extends MapNode {
  readonly next: number[];
}

const ROW_COUNT = 6;

const ROW_BASE_GRADE: readonly Grade[] = [1, 2, 2, 3, 3, 4];

function clampGrade(g: number): Grade {
  return Math.max(1, Math.min(4, g)) as Grade;
}

/** A run before its class is picked has no map yet. */
export const EMPTY_MAP: RunMap = { nodes: [], startIds: [], bossId: -1 };

/**
 * The run's map. `topClass` is the class the player picked: a row's class is the lower of the fixed ladder's and
 * `topClass`, an elite is one above its row (clamped to IV), and the boss is at `topClass`. The default, IV, is the
 * fixed ladder, draw for draw: `topClass` moves no draw.
 */
export function generateMap(rng: Rng, opts?: { readonly eliteUnlocked?: boolean; readonly topClass?: Grade }): RunMap {
  const eliteUnlocked = opts?.eliteUnlocked ?? true;
  const topClass = opts?.topClass ?? BOSS_GRADE;
  const sizeRng = rng.fork("sizes");
  const extraRowCount = sizeRng.int(0, 3);
  const rowNumbers = Array.from({ length: ROW_COUNT }, (_, r) => r);
  const bumpedRows = new Set(shuffled(rowNumbers, sizeRng.fork("bumped")).slice(0, extraRowCount));

  const branchRow = rng.fork("branch-row").int(0, ROW_COUNT);

  const restRowCandidates = [1, 2, 3, 4].filter((r) => r !== branchRow);
  const restRows = new Set(shuffled(restRowCandidates, rng.fork("rest-rows")).slice(0, 2));

  const rows: DraftNode[][] = [];
  let nextId = 0;

  for (const row of rowNumbers) {
    const size = bumpedRows.has(row) ? 3 : 2;
    const base = clampGrade(Math.min(ROW_BASE_GRADE[row] ?? BOSS_GRADE, topClass));
    const eliteCol = row === branchRow ? rng.fork(`elite-col:${row}`).int(0, size) : -1;
    const restCol = restRows.has(row) ? rng.fork(`rest-col:${row}`).int(0, size) : -1;
    const inRow: DraftNode[] = [];
    for (let col = 0; col < size; col++) {
      let type: NodeType = "combat";
      let grade: Grade = base;
      if (col === restCol) {
        type = "rest";
      } else if (col === eliteCol && eliteUnlocked) {
        type = "elite";
        grade = clampGrade(base + 1);
      }
      inRow.push({ id: nextId++, type, row, col, grade, zone: zoneForRow(row), next: [] });
    }
    rows.push(inRow);
  }

  const bossId = nextId;
  const boss: MapNode = {
    id: bossId,
    type: "boss",
    row: ROW_COUNT,
    col: 0,
    grade: topClass,
    zone: zoneForRow(ROW_COUNT),
    next: [],
  };

  for (const [row, sources] of rows.entries()) {
    const targets = rows[row + 1];
    if (targets === undefined) {
      for (const source of sources) source.next.push(bossId);
      break;
    }
    const covered = new Set<DraftNode>();
    for (const source of sources) {
      const edgeRng = rng.fork(`edge:${source.id}`);
      const exits = edgeRng.int(1, 3);
      for (const target of shuffled(targets, edgeRng.fork("targets")).slice(0, exits)) {
        source.next.push(target.id);
        covered.add(target);
      }
    }
    for (const target of targets) {
      if (covered.has(target)) continue;
      rng.fork(`cover:${target.id}`).pick(sources).next.push(target.id);
    }
  }

  const nodes = [...rows.flat(), boss];
  return { nodes, startIds: nodes.filter((n) => n.row === 0).map((n) => n.id), bossId };
}
