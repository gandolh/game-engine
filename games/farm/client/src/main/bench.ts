import { DebugOverlay, MIN_ZOOM, downloadProfile, type FrameProfile, type GameEngineProfile } from "@engine/core";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@farm/sim-core/world/regions";
import { _camera, setFocusedFarmerId, setPanOffset, setRecenteringOnPip, setZoom, zoom } from "./camera";
import { DEFAULT_ZOOM, TILE } from "./config";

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

const SWEEP_X = 0.35 * WORLD_WIDTH * TILE;
const SWEEP_Y = 0.35 * WORLD_HEIGHT * TILE;
const DEFAULT_LEG_END = 12_000;
const WIDE_LEG_END = 24_000;

export interface FarmBenchPose {
  zoom: number;
  x: number;
  y: number;
}

export function farmBenchPose(tMs: number): FarmBenchPose {
  if (tMs < DEFAULT_LEG_END) {
    const turn = Math.sin((2 * Math.PI * tMs) / DEFAULT_LEG_END);
    return { zoom: DEFAULT_ZOOM, x: SWEEP_X * turn, y: 0 };
  }
  if (tMs < WIDE_LEG_END) {
    const turn = Math.sin((2 * Math.PI * (tMs - DEFAULT_LEG_END)) / (WIDE_LEG_END - DEFAULT_LEG_END));
    return { zoom: MIN_ZOOM, x: SWEEP_X * turn, y: SWEEP_Y * turn };
  }
  return { zoom: DEFAULT_ZOOM, x: 0, y: 0 };
}

export const FARM_BENCH_SCENE = "farm-pan-default-wide-return";

export function farmBenchScene(): BenchScene {
  return {
    name: FARM_BENCH_SCENE,
    step: (tMs) => {
      const p = farmBenchPose(tMs);
      setFocusedFarmerId(null);
      setRecenteringOnPip(false);
      setPanOffset({ x: p.x, y: p.y });
      if (zoom !== p.zoom) {
        setZoom(p.zoom);
        _camera?.setZoom(p.zoom);
      }
    },
  };
}
