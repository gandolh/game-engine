import { DebugOverlay, downloadProfile, type FrameProfile, type GameEngineProfile } from "@engine/core";
import type { AnswerResponse, GameSnapshot, ProblemView } from "@mathquest/sim-core";
import type { WorkerInbound } from "./worker/sim-worker";

export const BENCH_WARMUP_MS = 3_000;
export const BENCH_RUN_MS = 30_000;

export interface BenchResult extends GameEngineProfile {
  scene: string;
  sceneReport?: Record<string, unknown>;
}

declare global {
  interface Window {
    __benchResult?: BenchResult;
  }
}

export function benchRequested(search: string = typeof location !== "undefined" ? location.search : ""): boolean {
  return new URLSearchParams(search).has("bench");
}

export interface BenchScene {
  readonly name: string;
  step(tMs: number, tick: number): void;
  warmUp?(): void;
  end?(): void;
  report?(): Record<string, unknown>;
  mayEndAt?(tick: number): boolean;
}

export function runBench(
  profile: FrameProfile,
  scene: BenchScene,
  requestFrame: (cb: (ts: number) => void) => void = (cb) => requestAnimationFrame(cb),
  onDone: (result: BenchResult) => void = offerDownload,
): void {
  let startTs: number | null = null;
  let sampling = false;
  let tick = 0;
  const frame = (ts: number): void => {
    startTs ??= ts;
    const elapsed = ts - startTs;
    if (elapsed < BENCH_WARMUP_MS) {
      if (scene.warmUp !== undefined) scene.warmUp();
      else scene.step(0, 0);
      requestFrame(frame);
      return;
    }
    if (!sampling) {
      sampling = true;
      profile.reset();
    }
    const t = elapsed - BENCH_WARMUP_MS;
    if (t < BENCH_RUN_MS || scene.mayEndAt?.(tick) === false) {
      scene.step(t, tick);
      tick += 1;
      requestFrame(frame);
      return;
    }
    scene.end?.();
    const result: BenchResult = { ...profile.exportProfile(), scene: scene.name };
    const report = scene.report?.();
    if (report !== undefined) result.sceneReport = report;
    window.__benchResult = result;
    onDone(result);
  };
  requestFrame(frame);
}

function offerDownload(result: BenchResult): void {
  const overlay = new DebugOverlay(document.body, { corner: "top-right" });
  overlay.addButton("⤓ Save bench result", () => downloadProfile(result, "bench"));
}

export const ACT_EVERY_TICKS = 30;

export const MATE_BENCH_SCENE = "mathquest-map-combat-loot-loop";

export function solveProblem(problem: ProblemView): AnswerResponse | null {
  if (problem.kind === "typed") {
    const m = /(\d+)\s*([+\-×])\s*(\d+)/.exec(problem.prompt);
    if (m === null) return null;
    const a = Number(m[1]);
    const b = Number(m[3]);
    const value = m[2] === "+" ? a + b : m[2] === "-" ? a - b : a * b;
    return { kind: "typed", value };
  }
  const m = /(\d+)\D+(\d+)/.exec(problem.prompt);
  if (m === null) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  const relation = a < b ? "<" : a > b ? ">" : "=";
  const index = problem.choices.indexOf(relation);
  return index < 0 ? null : { kind: "choice", index };
}

export function mateBenchMove(snapshot: GameSnapshot | null): WorkerInbound | null {
  if (snapshot === null) return null;
  switch (snapshot.mode) {
    case "choose_class":
      // The bench boots without a class record, so it plays the fixed ladder and never lands here.
      return { type: "choose-class", cls: 4 };
    case "map": {
      const id = snapshot.run.reachableIds[0];
      return id === undefined ? { type: "new-run" } : { type: "choose-node", id };
    }
    case "combat": {
      const combat = snapshot.combat;
      if (combat.phase === "await_action") return { type: "choose-action", action: "attack" };
      if (combat.phase === "teach") return { type: "acknowledge-teach" };
      if (combat.phase === "await_answer" && combat.problem !== null) {
        const response = solveProblem(combat.problem);
        return response === null ? null : { type: "submit-answer", response };
      }
      return null;
    }
    case "level_up":
      return { type: "choose-level-up", index: 0 };
    case "rest":
      return { type: "choose-rest", option: "heal" };
    case "loot":
      return { type: "choose-loot", index: 0 };
    case "run_won":
    case "run_lost":
      return { type: "new-run" };
  }
}

export function mateBenchScene(post: (msg: WorkerInbound) => void, latest: () => GameSnapshot | null): BenchScene {
  const screens: Record<string, number> = {};
  let moves = 0;
  return {
    name: MATE_BENCH_SCENE,
    warmUp: () => {},
    step: (_tMs, tick) => {
      const snapshot = latest();
      const screen = snapshot === null ? "none" : snapshot.mode;
      screens[screen] = (screens[screen] ?? 0) + 1;
      if ((tick + 1) % ACT_EVERY_TICKS !== 0) return;
      const move = mateBenchMove(snapshot);
      if (move === null) return;
      post(move);
      moves += 1;
    },
    report: () => ({ screens: { ...screens }, moves }),
    mayEndAt: (tick) => tick % ACT_EVERY_TICKS === 0,
  };
}
