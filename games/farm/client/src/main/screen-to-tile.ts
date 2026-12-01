import type { Camera2D } from "@engine/core";
import { TILE } from "./config";

function worldPerCssX(camera: Camera2D, canvas: HTMLCanvasElement): number {
  return camera.worldUnitsX / canvas.clientWidth;
}
function worldPerCssY(camera: Camera2D, canvas: HTMLCanvasElement): number {
  return camera.worldUnitsY / canvas.clientHeight;
}

export function screenToWorld(
  camera: Camera2D,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): { wx: number; wy: number } {
  const scaleX = worldPerCssX(camera, canvas);
  const scaleY = worldPerCssY(camera, canvas);
  const wx = clientX * scaleX + (camera.centerX - camera.worldUnitsX / 2);
  const wy = clientY * scaleY + (camera.centerY - camera.worldUnitsY / 2);
  return { wx, wy };
}

export function screenToTile(
  camera: Camera2D,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const { wx, wy } = screenToWorld(camera, canvas, clientX, clientY);
  return {
    x: Math.floor(wx / TILE),
    y: Math.floor(wy / TILE),
  };
}

export function worldToCanvasCss(
  camera: Camera2D,
  canvas: HTMLCanvasElement,
  wx: number,
  wy: number,
): { x: number; y: number } {
  const scaleX = worldPerCssX(camera, canvas);
  const scaleY = worldPerCssY(camera, canvas);
  const x = (wx - (camera.centerX - camera.worldUnitsX / 2)) / scaleX;
  const y = (wy - (camera.centerY - camera.worldUnitsY / 2)) / scaleY;
  return { x, y };
}
