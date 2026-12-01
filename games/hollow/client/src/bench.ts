import { DebugOverlay, downloadProfile, type FrameProfile, type GameEngineProfile } from "@engine/core";
import type { OrbitCamera } from "@engine/core/render3d";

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

export const HOLLOW_BENCH_SEED = 42;

export const HOLLOW_BENCH_SCENE = "hollow-town-orbit";

export function hollowBenchYaw(tMs: number, startYaw: number): number {
  return startYaw + (2 * Math.PI * Math.min(tMs, BENCH_RUN_MS)) / BENCH_RUN_MS;
}

export function hollowBenchScene(camera: OrbitCamera): BenchScene {
  const startYaw = camera.yaw;
  return {
    name: HOLLOW_BENCH_SCENE,
    step: (tMs) => {
      camera.yaw = hollowBenchYaw(tMs, startYaw);
    },
  };
}
