export const ISO_TILE_W = 32;
export const ISO_TILE_H = 16;
export const ISO_HW = ISO_TILE_W / 2;
export const ISO_HH = ISO_TILE_H / 2;

export const ISO_HEIGHT_STEP = 8;

export const ISO_ORIGIN_Y = ISO_TILE_H;

export interface IsoPoint {
  x: number;
  y: number;
}

export interface IsoBox {
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
}

export function isoDepth(tileX: number, tileY: number, elevation = 0): number {
  return tileX + tileY + elevation * 0.001;
}

export function isoSpriteDims(
  w: number,
  h: number,
  heightTiles: number,
): { width: number; height: number; roofH: number; wallH: number; diaH: number } {
  const width = (w + h) * ISO_HW;
  const diaH = (w + h) * ISO_HH;
  const wallH = Math.max(ISO_TILE_H, Math.round(heightTiles * ISO_TILE_H));
  const roofH = Math.round(width * 0.22);
  return { width, height: roofH + wallH + Math.round(diaH / 2), roofH, wallH, diaH };
}

export const ISO_ART_SCALE = 2;

export function isoArtDims(
  w: number,
  h: number,
  heightTiles: number,
): { width: number; height: number; roofH: number; wallH: number; diaH: number } {
  const d = isoSpriteDims(w, h, heightTiles);
  const s = ISO_ART_SCALE;
  return {
    width: d.width * s,
    height: d.height * s,
    roofH: d.roofH * s,
    wallH: d.wallH * s,
    diaH: d.diaH * s,
  };
}

export interface IsoProjection {
  readonly worldTilesW: number;
  readonly worldTilesH: number;
  readonly originX: number;
  readonly worldPxW: number;
  readonly worldPxH: number;

  tileToIso(tileX: number, tileY: number, elevation?: number): IsoPoint;

  tileCenterToIso(tileX: number, tileY: number, elevation?: number): IsoPoint;

  isoToTileContinuous(isoX: number, isoY: number): { tileX: number; tileY: number };

  isoToTile(isoX: number, isoY: number): { tx: number; ty: number };

  tileDiamond(tileX: number, tileY: number, elevation?: number): readonly IsoPoint[];

  isoFootprintBox(tx: number, ty: number, w: number, h: number, heightTiles?: number, elevation?: number): IsoBox;

  isoFootprintDiamondBox(tx: number, ty: number, w: number, h: number, elevation?: number): IsoBox;

  isoProjectTilePxBox(x: number, y: number, w: number, h: number, tileSize: number): IsoBox;

  isoPointBox(tileX: number, tileY: number, sizePx: number, elevation?: number): IsoBox;
}

export function makeIso(worldTilesW: number, worldTilesH: number): IsoProjection {
  const originX = (worldTilesH - 1) * ISO_HW;
  const worldPxW = (worldTilesW + worldTilesH) * ISO_HW;
  const worldPxH = (worldTilesW + worldTilesH) * ISO_HH + ISO_TILE_H;

  function tileToIso(tileX: number, tileY: number, elevation = 0): IsoPoint {
    return {
      x: (tileX - tileY) * ISO_HW + originX,
      y: (tileX + tileY) * ISO_HH + ISO_ORIGIN_Y - elevation * ISO_HEIGHT_STEP,
    };
  }

  function tileCenterToIso(tileX: number, tileY: number, elevation = 0): IsoPoint {
    return tileToIso(tileX + 0.5, tileY + 0.5, elevation);
  }

  function isoToTileContinuous(isoX: number, isoY: number): { tileX: number; tileY: number } {
    const a = (isoX - originX) / ISO_HW;
    const b = (isoY - ISO_ORIGIN_Y) / ISO_HH;
    return { tileX: (a + b) / 2, tileY: (b - a) / 2 };
  }

  return {
    worldTilesW,
    worldTilesH,
    originX,
    worldPxW,
    worldPxH,

    tileToIso,
    tileCenterToIso,
    isoToTileContinuous,

    isoToTile(isoX: number, isoY: number): { tx: number; ty: number } {
      const { tileX, tileY } = isoToTileContinuous(isoX, isoY);
      return { tx: Math.floor(tileX), ty: Math.floor(tileY) };
    },

    tileDiamond(tileX: number, tileY: number, elevation = 0): readonly IsoPoint[] {
      const c = tileCenterToIso(tileX, tileY, elevation);
      return [
        { x: c.x, y: c.y - ISO_HH },
        { x: c.x + ISO_HW, y: c.y },
        { x: c.x, y: c.y + ISO_HH },
        { x: c.x - ISO_HW, y: c.y },
      ];
    },

    isoFootprintBox(tx: number, ty: number, w: number, h: number, heightTiles = 1, elevation = 0): IsoBox {
      const top = tileToIso(tx, ty, elevation);
      const leftX = top.x - h * ISO_HW;
      const dims = isoSpriteDims(w, h, heightTiles);
      const bottomY = top.y + (w + h) * ISO_HH;
      return {
        x: leftX,
        y: bottomY - dims.height,
        width: dims.width,
        height: dims.height,
        depth: isoDepth(tx + w - 1, ty + h - 1, elevation),
      };
    },

    isoFootprintDiamondBox(tx: number, ty: number, w: number, h: number, elevation = 0): IsoBox {
      const top = tileToIso(tx, ty, elevation);
      const bottom = tileToIso(tx + w, ty + h, elevation);
      const spanW = (w + h) * ISO_HW;
      return {
        x: top.x - h * ISO_HW,
        y: top.y,
        width: spanW,
        height: bottom.y - top.y,
        depth: isoDepth(tx + w - 1, ty + h - 1, elevation),
      };
    },

    isoProjectTilePxBox(x: number, y: number, w: number, h: number, tileSize: number): IsoBox {
      const cxTile = (x + w / 2) / tileSize;
      const cyTile = (y + h / 2) / tileSize;
      const c = tileToIso(cxTile, cyTile);
      return {
        x: c.x - w / 2,
        y: c.y - h / 2,
        width: w,
        height: h,
        depth: isoDepth(cxTile, cyTile),
      };
    },

    isoPointBox(tileX: number, tileY: number, sizePx: number, elevation = 0): IsoBox {
      const c = tileCenterToIso(tileX, tileY, elevation);
      return {
        x: c.x - sizePx / 2,
        y: c.y - sizePx,
        width: sizePx,
        height: sizePx,
        depth: isoDepth(tileX, tileY, elevation),
      };
    },
  };
}
