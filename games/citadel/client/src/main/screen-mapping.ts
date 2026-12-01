import { effectiveDpr } from "@engine/core/render";
import { fitCameraToCanvas } from "../render/citadel-renderer";
import { camera, iso } from "./renderer-state";
import { canvas } from "./dom";

export function tileToScreenCss(tileX: number, tileY: number): { x: number; y: number } {
  const c = iso.tileToIso(tileX, tileY);
  fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
  const sx = canvas.width / camera.worldUnitsX;
  const sy = canvas.height / camera.worldUnitsY;
  const left = camera.centerX - camera.worldUnitsX / 2;
  const top = camera.centerY - camera.worldUnitsY / 2;
  const dpr = effectiveDpr();
  const rect = canvas.getBoundingClientRect();
  return { x: rect.left + ((c.x - left) * sx) / dpr, y: rect.top + ((c.y - top) * sy) / dpr };
}

export function tileToCanvasCss(tileX: number, tileY: number): { x: number; y: number } {
  const c = iso.tileToIso(tileX, tileY);
  fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
  const sx = canvas.width / camera.worldUnitsX;
  const sy = canvas.height / camera.worldUnitsY;
  const left = camera.centerX - camera.worldUnitsX / 2;
  const top = camera.centerY - camera.worldUnitsY / 2;
  const dpr = effectiveDpr();
  return { x: ((c.x - left) * sx) / dpr, y: ((c.y - top) * sy) / dpr };
}
