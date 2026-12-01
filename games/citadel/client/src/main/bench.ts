import {
  DebugOverlay,
  MAX_ZOOM,
  downloadProfile,
  type Camera2D,
  type FrameProfile,
  type GameEngineProfile,
} from "@engine/core";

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

const CLOSE_LEG_END = 10_000;
const ZOOM_OUT_END = 14_000;
const WIDE_LEG_END = 24_000;
const ZOOM_IN_END = 28_000;
const WIDE_ZOOM = 1;
const CLOSE_RADIUS = 0.3;
const WIDE_RADIUS = 0.15;

export interface CitadelBenchPose {
  zoom: number;
  x: number;
  y: number;
}

function zoomBetween(a: number, b: number, f: number): number {
  return a * Math.pow(b / a, Math.min(1, Math.max(0, f)));
}

export function citadelBenchPose(tMs: number, mapUnitsX: number): CitadelBenchPose {
  const circle = (zoom: number, radiusShare: number, f: number): CitadelBenchPose => {
    const r = (radiusShare * mapUnitsX) / zoom;
    const a = 2 * Math.PI * f;
    return { zoom, x: r * (1 - Math.cos(a)), y: r * Math.sin(a) * 0.5 };
  };
  if (tMs < CLOSE_LEG_END) return circle(MAX_ZOOM, CLOSE_RADIUS, tMs / CLOSE_LEG_END);
  if (tMs < ZOOM_OUT_END) {
    return {
      zoom: zoomBetween(MAX_ZOOM, WIDE_ZOOM, (tMs - CLOSE_LEG_END) / (ZOOM_OUT_END - CLOSE_LEG_END)),
      x: 0,
      y: 0,
    };
  }
  if (tMs < WIDE_LEG_END) return circle(WIDE_ZOOM, WIDE_RADIUS, (tMs - ZOOM_OUT_END) / (WIDE_LEG_END - ZOOM_OUT_END));
  if (tMs < ZOOM_IN_END) {
    return { zoom: zoomBetween(WIDE_ZOOM, MAX_ZOOM, (tMs - WIDE_LEG_END) / (ZOOM_IN_END - WIDE_LEG_END)), x: 0, y: 0 };
  }
  return { zoom: MAX_ZOOM, x: 0, y: 0 };
}

export const CITADEL_BENCH_SCENE = "citadel-cozy-town-close-wide";

export function citadelBenchScene(camera: Camera2D, mapUnitsX: number): BenchScene {
  const cx = camera.centerX;
  const cy = camera.centerY;
  return {
    name: CITADEL_BENCH_SCENE,
    step: (tMs) => {
      const p = citadelBenchPose(tMs, mapUnitsX);
      camera.setZoom(p.zoom);
      camera.setCenter(cx + p.x, cy + p.y);
    },
  };
}

export function startCitadelBench(
  profile: FrameProfile,
  camera: () => Camera2D,
  mapUnitsX: number,
  framed: () => boolean,
): void {
  const wait = (): void => {
    if (!framed()) {
      requestAnimationFrame(wait);
      return;
    }
    runBench(profile, citadelBenchScene(camera(), mapUnitsX));
  };
  requestAnimationFrame(wait);
}
