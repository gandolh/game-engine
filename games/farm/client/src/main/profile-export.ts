import type { Camera2D, DebugOverlay } from "@engine/core";

export interface FarmProfileDeps {
  overlay: DebugOverlay;
  camera: Camera2D;
  context: { seed: number; maxDays: number; ticksPerDay: number };
}

export function farmProfileExtra(deps: FarmProfileDeps): Record<string, unknown> {
  const { overlay, camera, context } = deps;
  const ov = overlay.exportReport();
  return {
    run: context,
    display: {
      fps: Number(ov.fps.toFixed(2)),
      frameMs: Number(ov.frameMs.toFixed(2)),
      tick: ov.tick,
      entityCount: ov.entityCount,
    },
    camera: {
      zoom: camera.zoom,
      worldUnitsX: camera.worldUnitsX,
      worldUnitsY: camera.worldUnitsY,
      centerX: Math.round(camera.centerX),
      centerY: Math.round(camera.centerY),
    },
    workerProfile: ov.worker,
  };
}
