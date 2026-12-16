import type { Camera2D } from "@engine/core";
import { TILE } from "./config";
import type { CanvasCssSize } from "./frame-view";

function worldPerCssX(camera: Camera2D, view: CanvasCssSize): number {
  return camera.worldUnitsX / view.clientWidth;
}
function worldPerCssY(camera: Camera2D, view: CanvasCssSize): number {
  return camera.worldUnitsY / view.clientHeight;
}

export function screenToWorld(
  camera: Camera2D,
  view: CanvasCssSize,
  clientX: number,
  clientY: number,
): { wx: number; wy: number } {
  const scaleX = worldPerCssX(camera, view);
  const scaleY = worldPerCssY(camera, view);
  const wx = clientX * scaleX + (camera.centerX - camera.worldUnitsX / 2);
  const wy = clientY * scaleY + (camera.centerY - camera.worldUnitsY / 2);
  return { wx, wy };
}

export function screenToTile(
  camera: Camera2D,
  view: CanvasCssSize,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const { wx, wy } = screenToWorld(camera, view, clientX, clientY);
  return {
    x: Math.floor(wx / TILE),
    y: Math.floor(wy / TILE),
  };
}

export function worldToCanvasCss(
  camera: Camera2D,
  view: CanvasCssSize,
  wx: number,
  wy: number,
): { x: number; y: number } {
  const scaleX = worldPerCssX(camera, view);
  const scaleY = worldPerCssY(camera, view);
  const x = (wx - (camera.centerX - camera.worldUnitsX / 2)) / scaleX;
  const y = (wy - (camera.centerY - camera.worldUnitsY / 2)) / scaleY;
  return { x, y };
}
