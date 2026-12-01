import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { custom } from "@engine/ui";
import type { CustomNode } from "@engine/ui";
import type { UISurface } from "@engine/ui/render";
import type { TerrainGrid, BuildingSnapshot, VillagerSnapshot, RaiderSnapshot } from "@citadel/sim-core";
import { TerrainType } from "@citadel/sim-core";
import { screenToWorld, type CameraTransform } from "../render/transform";
import { ISO_HW } from "../render/iso";
import type { IsoProjection } from "../render/iso";

export const MINIMAP_FACE = 168;

function terrainColor(t: number): string {
  switch (t) {
    case TerrainType.Water:
      return EDG.blue;
    case TerrainType.Forest:
      return EDG.greenDark;
    case TerrainType.Stone:
      return EDG.steel;
    case TerrainType.Rough:
      return EDG.woodDark;
    default:
      return EDG.greenMid;
  }
}

interface FaceQuad {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly color: string;
}

function rasterTerrainColors(
  iso: IsoProjection,
  terrain: TerrainGrid,
  gridSize: number,
  fitScale: number,
  fitOffX: number,
  fitOffY: number,
): (string | null)[][] {
  const gw = terrain.width;
  const gh = terrain.height;
  const rows: (string | null)[][] = [];
  for (let py = 0; py < gridSize; py++) {
    const row: (string | null)[] = new Array(gridSize);
    for (let px = 0; px < gridSize; px++) {
      const isoX = (px + 0.5 - fitOffX) / fitScale;
      const isoY = (py + 0.5 - fitOffY) / fitScale;
      const { tileX, tileY } = iso.isoToTileContinuous(isoX, isoY);
      const tx = Math.floor(tileX);
      const ty = Math.floor(tileY);
      row[px] = tx >= 0 && tx < gw && ty >= 0 && ty < gh ? terrainColor(terrain.cells[ty * gw + tx] ?? 0) : null;
    }
    rows.push(row);
  }
  return rows;
}

interface RowSegment {
  readonly x0: number;
  readonly x1: number;
  readonly color: string;
}

function rowSegments(row: readonly (string | null)[]): RowSegment[] {
  const segs: RowSegment[] = [];
  let i = 0;
  while (i < row.length) {
    const color = row[i];
    if (color === null || color === undefined) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < row.length && row[j] === color) j++;
    segs.push({ x0: i, x1: j, color });
    i = j;
  }
  return segs;
}

interface OpenRect {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  y1: number;
  readonly color: string;
}

function mergeRowsToRects(rows: readonly (readonly (string | null)[])[]): FaceQuad[] {
  let open: OpenRect[] = [];
  const done: OpenRect[] = [];
  for (let y = 0; y < rows.length; y++) {
    const segs = rowSegments(rows[y] ?? []);
    const stillOpen: OpenRect[] = [];
    const usedOpen = new Set<OpenRect>();
    for (const seg of segs) {
      const match = open.find(
        (o) => !usedOpen.has(o) && o.x0 === seg.x0 && o.x1 === seg.x1 && o.color === seg.color && o.y1 === y,
      );
      if (match !== undefined) {
        match.y1 = y + 1;
        usedOpen.add(match);
        stillOpen.push(match);
      } else {
        stillOpen.push({ x0: seg.x0, x1: seg.x1, y0: y, y1: y + 1, color: seg.color });
      }
    }
    for (const o of open) {
      if (!usedOpen.has(o)) done.push(o);
    }
    open = stillOpen;
  }
  done.push(...open);
  return done.map((r) => ({ x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0, color: r.color }));
}

export interface MinimapFrame {
  readonly buildings: readonly BuildingSnapshot[];
  readonly villagers: readonly VillagerSnapshot[];
  readonly raiders: readonly RaiderSnapshot[];
  readonly transform: CameraTransform;
}

export class CitadelMinimap {
  private readonly faceSize: number;
  private readonly onSeek: (tx: number, ty: number) => void;
  private readonly iso: IsoProjection;

  private readonly fitScale: number;
  private readonly fitOffX: number;
  private readonly fitOffY: number;

  private readonly terrainQuads: readonly FaceQuad[];

  private readonly customNode: CustomNode;
  private frame: MinimapFrame | null = null;

  constructor(
    iso: IsoProjection,
    terrain: TerrainGrid,
    onSeek: (tx: number, ty: number) => void,
    faceSize: number = MINIMAP_FACE,
  ) {
    this.faceSize = faceSize;
    this.onSeek = onSeek;
    this.iso = iso;

    this.fitScale = faceSize / Math.max(iso.worldPxW, iso.worldPxH);
    this.fitOffX = (faceSize - iso.worldPxW * this.fitScale) / 2;
    this.fitOffY = (faceSize - iso.worldPxH * this.fitScale) / 2;

    const gridSize = Math.max(1, Math.round(faceSize));
    const rows = rasterTerrainColors(iso, terrain, gridSize, this.fitScale, this.fitOffX, this.fitOffY);
    this.terrainQuads = mergeRowsToRects(rows);

    this.customNode = custom(
      (surface, rect) => {
        if (this.frame !== null) this.draw(surface, rect.x, rect.y, this.frame);
      },
      { width: faceSize, height: faceSize },
    );
  }

  node(): CustomNode {
    return this.customNode;
  }

  setFrame(frame: MinimapFrame): void {
    this.frame = frame;
  }

  private fx(isoX: number): number {
    return this.fitOffX + isoX * this.fitScale;
  }
  private fy(isoY: number): number {
    return this.fitOffY + isoY * this.fitScale;
  }

  draw(surface: UISurface, originX: number, originY: number, frame: MinimapFrame): void {
    const ox = originX;
    const oy = originY;
    const s = this.faceSize;

    surface.rect(ox, oy, s, s, EDG.black, 0.7);

    for (const q of this.terrainQuads) {
      surface.rect(ox + q.x, oy + q.y, q.w, q.h, q.color);
    }

    for (const b of frame.buildings) {
      const color = b.onFire || b.burning ? EDG.red : b.type === "keep" ? EDG.yellow : EDG.cream;
      const c = this.iso.tileToIso(b.x + b.w / 2, b.y + b.h / 2);
      const side = Math.max(2, (b.w + b.h) * ISO_HW * this.fitScale * 0.5);
      surface.rect(ox + this.fx(c.x) - side / 2, oy + this.fy(c.y) - side / 2, side, side, color);
    }

    for (const v of frame.villagers) {
      const c = this.iso.tileToIso(v.x + 0.5, v.y + 0.5);
      surface.rect(ox + this.fx(c.x) - 0.75, oy + this.fy(c.y) - 0.75, 1.5, 1.5, EDG.cyan);
    }

    for (const r of frame.raiders) {
      const c = this.iso.tileToIso(r.x + 0.5, r.y + 0.5);
      surface.rect(ox + this.fx(c.x) - 1.5, oy + this.fy(c.y) - 1.5, 3, 3, EDG.hotPink);
    }

    const t = frame.transform;
    const c0 = screenToWorld(t, 0, 0);
    const c1 = screenToWorld(t, t.canvasW, t.canvasH);
    const x0 = this.fx(c0.worldX);
    const y0 = this.fy(c0.worldY);
    const x1 = this.fx(c1.worldX);
    const y1 = this.fy(c1.worldY);
    const left = Math.min(x0, x1);
    const top = Math.min(y0, y1);
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    const lw = 1.5;
    const col = EDG.yellow;
    surface.rect(ox + left, oy + top, w, lw, col);
    surface.rect(ox + left, oy + top + h - lw, w, lw, col);
    surface.rect(ox + left, oy + top, lw, h, col);
    surface.rect(ox + left + w - lw, oy + top, lw, h, col);
  }

  trySeek(screenX: number, screenY: number, originX: number, originY: number): boolean {
    const faceX = screenX - originX;
    const faceY = screenY - originY;
    if (faceX < 0 || faceY < 0 || faceX > this.faceSize || faceY > this.faceSize) {
      return false;
    }
    const isoX = (faceX - this.fitOffX) / this.fitScale;
    const isoY = (faceY - this.fitOffY) / this.fitScale;
    const { tileX, tileY } = this.iso.isoToTileContinuous(isoX, isoY);
    this.onSeek(tileX, tileY);
    return true;
  }
}
