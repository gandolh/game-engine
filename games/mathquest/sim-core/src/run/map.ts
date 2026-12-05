import type { Rng } from "@engine/core";
import type { Grade } from "../combat/types";
import { BOSS_GRADE } from "./enemies";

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

const ROW_COUNT = 6;

const ROW_BASE_GRADE: readonly Grade[] = [1, 2, 2, 3, 3, 4];

function clampGrade(g: number): Grade {
  return Math.max(1, Math.min(4, g)) as Grade;
}

function shuffledRange(length: number, rng: Rng): number[] {
  const idx = Array.from({ length }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    const tmp = idx[i]!;
    idx[i] = idx[j]!;
    idx[j] = tmp;
  }
  return idx;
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
  const bumpedRows = new Set(shuffledRange(ROW_COUNT, sizeRng.fork("bumped")).slice(0, extraRowCount));
  const rowSizes: number[] = Array.from({ length: ROW_COUNT }, (_, r) => (bumpedRows.has(r) ? 3 : 2));

  const branchRow = rng.fork("branch-row").int(0, ROW_COUNT);

  const restRowCandidates = [1, 2, 3, 4].filter((r) => r !== branchRow);
  const restRowOrder = shuffledRange(restRowCandidates.length, rng.fork("rest-rows"));
  const restRowCount = Math.min(2, restRowCandidates.length);
  const restRows = new Set(restRowOrder.slice(0, restRowCount).map((i) => restRowCandidates[i]!));

  const nodes: MapNode[] = [];
  const rowIds: number[][] = [];
  let nextId = 0;

  for (let row = 0; row < ROW_COUNT; row++) {
    const size = rowSizes[row]!;
    const base = clampGrade(Math.min(ROW_BASE_GRADE[row] ?? BOSS_GRADE, topClass));
    const eliteCol = row === branchRow ? rng.fork(`elite-col:${row}`).int(0, size) : -1;
    const restCol = restRows.has(row) ? rng.fork(`rest-col:${row}`).int(0, size) : -1;
    const ids: number[] = [];
    for (let col = 0; col < size; col++) {
      const id = nextId++;
      ids.push(id);
      let type: NodeType = "combat";
      let grade: Grade = base;
      if (col === restCol) {
        type = "rest";
      } else if (col === eliteCol && eliteUnlocked) {
        type = "elite";
        grade = clampGrade(base + 1);
      }
      nodes.push({ id, type, row, col, grade, zone: zoneForRow(row), next: [] });
    }
    rowIds.push(ids);
  }

  const bossId = nextId;
  nodes.push({
    id: bossId,
    type: "boss",
    row: ROW_COUNT,
    col: 0,
    grade: topClass,
    zone: zoneForRow(ROW_COUNT),
    next: [],
  });

  const nextOf = new Map<number, number[]>();
  for (const n of nodes) nextOf.set(n.id, []);

  for (let row = 0; row < ROW_COUNT - 1; row++) {
    const sources = rowIds[row]!;
    const targets = rowIds[row + 1]!;
    const covered = new Set<number>();
    for (const sourceId of sources) {
      const edgeRng = rng.fork(`edge:${sourceId}`);
      const k = Math.min(targets.length, edgeRng.int(1, 3));
      const chosen = shuffledRange(targets.length, edgeRng.fork("targets")).slice(0, k);
      for (const ci of chosen) {
        const targetId = targets[ci]!;
        nextOf.get(sourceId)!.push(targetId);
        covered.add(targetId);
      }
    }
    for (const targetId of targets) {
      if (covered.has(targetId)) continue;
      const sourceId = sources[rng.fork(`cover:${targetId}`).int(0, sources.length)]!;
      nextOf.get(sourceId)!.push(targetId);
    }
  }
  for (const sourceId of rowIds[ROW_COUNT - 1]!) {
    nextOf.get(sourceId)!.push(bossId);
  }

  const finished: MapNode[] = nodes.map((n) => ({ ...n, next: nextOf.get(n.id)! }));

  return { nodes: finished, startIds: rowIds[0]!, bossId };
}
