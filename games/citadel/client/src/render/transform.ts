import { type Camera2D, MIN_ZOOM, MAX_ZOOM } from "@engine/core";
import { effectiveDpr } from "@engine/core/render";
import type { IsoProjection } from "./iso";

export interface CameraTransform {
  centerX: number;
  centerY: number;
  worldUnitsX: number;
  worldUnitsY: number;
  canvasW: number;
  canvasH: number;
}

export function transformOf(camera: Camera2D, canvasW: number, canvasH: number): CameraTransform {
  return {
    centerX: camera.centerX,
    centerY: camera.centerY,
    worldUnitsX: camera.worldUnitsX,
    worldUnitsY: camera.worldUnitsY,
    canvasW,
    canvasH,
  };
}

export function screenToWorld(
  t: CameraTransform,
  screenX: number,
  screenY: number,
): { worldX: number; worldY: number } {
  const sx = t.canvasW / t.worldUnitsX;
  const sy = t.canvasH / t.worldUnitsY;
  const left = t.centerX - t.worldUnitsX / 2;
  const top = t.centerY - t.worldUnitsY / 2;
  return {
    worldX: screenX / sx + left,
    worldY: screenY / sy + top,
  };
}

export function screenToTile(
  iso: IsoProjection,
  t: CameraTransform,
  screenX: number,
  screenY: number,
): { tx: number; ty: number } {
  const { worldX, worldY } = screenToWorld(t, screenX, screenY);
  return iso.isoToTile(worldX, worldY);
}

export function eventToDevicePx(
  e: { clientX: number; clientY: number },
  canvas: HTMLCanvasElement,
): { sx: number; sy: number } {
  const dpr = effectiveDpr();
  const rect = canvas.getBoundingClientRect();
  return {
    sx: (e.clientX - rect.left) * dpr,
    sy: (e.clientY - rect.top) * dpr,
  };
}

export function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
}

export function fitCameraToCanvas(camera: Camera2D, canvasW: number, canvasH: number, iso: IsoProjection): void {
  if (canvasW <= 0 || canvasH <= 0) return;
  const canvasAspect = canvasW / canvasH;
  const worldAspect = iso.worldPxW / iso.worldPxH;
  let baseX: number;
  let baseY: number;
  if (canvasAspect >= worldAspect) {
    baseY = iso.worldPxH;
    baseX = iso.worldPxH * canvasAspect;
  } else {
    baseX = iso.worldPxW;
    baseY = iso.worldPxW / canvasAspect;
  }
  const z = camera.zoom;
  camera.worldUnitsX = baseX / z;
  camera.worldUnitsY = baseY / z;
}
