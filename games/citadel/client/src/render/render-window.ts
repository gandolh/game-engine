import type { IsoProjection } from "./iso";

export const WINDOW_PAD = 8;

export interface TileWindow {
  readonly minTx: number;
  readonly minTy: number;
  readonly maxTx: number;
  readonly maxTy: number;
}

export function visibleTileWindow(
  iso: IsoProjection,
  cx: number,
  cy: number,
  viewW: number,
  viewH: number,
  zoom: number,
  pad = 2,
): TileWindow {
  const z = zoom > 0 ? zoom : 1;
  const halfW = viewW / 2 / z;
  const halfH = viewH / 2 / z;
  const x0 = cx - halfW,
    x1 = cx + halfW;
  const y0 = cy - halfH,
    y1 = cy + halfH;

  const corners = [
    iso.isoToTileContinuous(x0, y0),
    iso.isoToTileContinuous(x1, y0),
    iso.isoToTileContinuous(x0, y1),
    iso.isoToTileContinuous(x1, y1),
  ];
  let loX = Infinity,
    hiX = -Infinity,
    loY = Infinity,
    hiY = -Infinity;
  for (const c of corners) {
    if (c.tileX < loX) loX = c.tileX;
    if (c.tileX > hiX) hiX = c.tileX;
    if (c.tileY < loY) loY = c.tileY;
    if (c.tileY > hiY) hiY = c.tileY;
  }

  const minTx = Math.max(0, Math.floor(loX) - pad);
  const minTy = Math.max(0, Math.floor(loY) - pad);
  const maxTx = Math.min(iso.worldTilesW - 1, Math.ceil(hiX) + pad);
  const maxTy = Math.min(iso.worldTilesH - 1, Math.ceil(hiY) + pad);
  return { minTx, minTy, maxTx, maxTy };
}

export function windowTileCount(w: TileWindow): number {
  if (w.maxTx < w.minTx || w.maxTy < w.minTy) return 0;
  return (w.maxTx - w.minTx + 1) * (w.maxTy - w.minTy + 1);
}

export function windowContains(w: TileWindow, tx: number, ty: number): boolean {
  return tx >= w.minTx && tx <= w.maxTx && ty >= w.minTy && ty <= w.maxTy;
}

export function getCellOr<T>(
  w: TileWindow,
  tx: number,
  ty: number,
  materialise: (tx: number, ty: number) => T,
  virtualDefault: T,
): T {
  return windowContains(w, tx, ty) ? materialise(tx, ty) : virtualDefault;
}
