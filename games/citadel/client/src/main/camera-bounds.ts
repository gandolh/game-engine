import type { IsoProjection } from "../render/iso";

export function clampCenterToMap(iso: IsoProjection, x: number, y: number): { x: number; y: number } {
  const { tileX, tileY } = iso.isoToTileContinuous(x, y);
  const cx = Math.max(0, Math.min(iso.worldTilesW, tileX));
  const cy = Math.max(0, Math.min(iso.worldTilesH, tileY));
  if (cx === tileX && cy === tileY) return { x, y };
  return iso.tileToIso(cx, cy);
}
