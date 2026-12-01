import { checkPlacement, OccupancyGrid } from "@engine/core";
import type { Camera2D } from "@engine/core";
import { isWalkable, TerrainType } from "@citadel/sim-core";
import type { TerrainGrid, BuildingSnapshot } from "@citadel/sim-core";
import { eventToDevicePx, screenToTile, transformOf } from "../render/citadel-renderer";
import type { IsoProjection } from "../render/iso";

export interface WorldDims {
  readonly width: number;
  readonly height: number;
}

export type PlacementMode = "none" | "place" | "demolish" | "road" | "wall" | "upgrade";

export function shortestRoadPath(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  dims: WorldDims,
): Array<{ x: number; y: number }> {
  const tiles: Array<{ x: number; y: number }> = [];
  const push = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= dims.width || y >= dims.height) return;
    const last = tiles[tiles.length - 1];
    if (last && last.x === x && last.y === y) return;
    tiles.push({ x, y });
  };

  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x1 >= x0 ? 1 : -1;
  const sy = y1 >= y0 ? 1 : -1;

  if (dx >= dy) {
    for (let x = x0; x !== x1 + sx; x += sx) push(x, y0);
    for (let y = y0 + sy; y !== y1 + sy; y += sy) push(x1, y);
  } else {
    for (let y = y0; y !== y1 + sy; y += sy) push(x0, y);
    for (let x = x0 + sx; x !== x1 + sx; x += sx) push(x, y1);
  }
  return tiles;
}

export type TileBlockedFn = (x: number, y: number) => boolean;

export function extendTrail(
  trail: Array<{ x: number; y: number }>,
  tx: number,
  ty: number,
  dims: WorldDims,
  seen?: Set<number>,
): void {
  if (tx < 0 || ty < 0 || tx >= dims.width || ty >= dims.height) return;
  if (trail.length === 0) {
    trail.push({ x: tx, y: ty });
    seen?.add(ty * dims.width + tx);
    return;
  }
  const tail = trail[trail.length - 1]!;
  if (tail.x === tx && tail.y === ty) return;

  for (let i = trail.length - 2; i >= 0; i--) {
    if (trail[i]!.x === tx && trail[i]!.y === ty) {
      if (seen !== undefined) {
        for (let j = i + 1; j < trail.length; j++) {
          const t = trail[j]!;
          seen.delete(t.y * dims.width + t.x);
        }
      }
      trail.length = i + 1;
      return;
    }
  }

  const index = seen ?? new Set(trail.map((t) => t.y * dims.width + t.x));
  const connector = shortestRoadPath(tail.x, tail.y, tx, ty, dims);
  for (let i = 1; i < connector.length; i++) {
    const c = connector[i]!;
    const k = c.y * dims.width + c.x;
    if (index.has(k)) continue;
    index.add(k);
    trail.push({ x: c.x, y: c.y });
  }
}

export interface GhostState {
  tileX: number;
  tileY: number;
  w: number;
  h: number;
  valid: boolean;
}

export class PlacementStateManager {
  mode: PlacementMode = "none";
  selectedType = "house";
  private _ghostW = 2;
  private _ghostH = 2;
  private _requiresForest = false;
  private _requiresStone = false;

  private _cursorTileX = 0;
  private _cursorTileY = 0;
  private _ghostValid = false;

  private _dragging = false;
  private _dragStartX = 0;
  private _dragStartY = 0;
  private _dragTiles: Array<{ x: number; y: number }> = [];
  private _dragTilesSeen = new Set<number>();
  private _routeBlocked = false;

  private _terrain: TerrainGrid | null = null;
  private _buildings: readonly BuildingSnapshot[] = [];

  setFootprint(w: number, h: number): void {
    this._ghostW = w;
    this._ghostH = h;
  }

  setRequiresForest(req: boolean): void {
    this._requiresForest = req;
  }

  setRequiresStone(req: boolean): void {
    this._requiresStone = req;
  }

  startRoadDrag(): void {
    this._dragging = true;
    this._dragStartX = this._cursorTileX;
    this._dragStartY = this._cursorTileY;
    this._dragTiles = [];
    this._dragTilesSeen.clear();
    this._routeBlocked = false;
    if (this.mode === "road") {
      if (this._terrain !== null) {
        extendTrail(this._dragTiles, this._cursorTileX, this._cursorTileY, this._terrain, this._dragTilesSeen);
      }
    } else {
      this._recomputePath();
    }
  }

  continueRoadDrag(): void {
    if (!this._dragging) return;
    if (this.mode === "road") {
      if (this._terrain !== null) {
        extendTrail(this._dragTiles, this._cursorTileX, this._cursorTileY, this._terrain, this._dragTilesSeen);
      }
      this._routeBlocked = this._trailHasBlockedInterior();
      return;
    }
    this._recomputePath();
  }

  private _trailHasBlockedInterior(): boolean {
    if (this._dragTiles.length < 3 || this._terrain === null) return false;
    const isBlocked = this._blockedForRoad(this._terrain, this._buildings);
    for (let i = 1; i < this._dragTiles.length - 1; i++) {
      const t = this._dragTiles[i]!;
      if (isBlocked(t.x, t.y)) return true;
    }
    return false;
  }

  endRoadDrag(): Array<{ x: number; y: number }> {
    this._dragging = false;
    const tiles = this._dragTiles;
    this._dragTiles = [];
    this._dragTilesSeen.clear();
    return tiles;
  }

  get isDraggingRoad(): boolean {
    return this._dragging;
  }

  get roadTiles(): ReadonlyArray<{ x: number; y: number }> {
    return this._dragTiles;
  }

  roadTilesWithValidity(): Array<{ x: number; y: number; valid: boolean }> {
    const tiles = this._dragTiles;
    if (tiles.length === 0 || this._terrain === null) {
      return tiles.map((t) => ({ x: t.x, y: t.y, valid: true }));
    }
    const isBlocked = this._blockedForRoad(this._terrain, this._buildings);
    const lastIdx = tiles.length - 1;
    return tiles.map((t, i) => {
      const isEndpoint = i === 0 || i === lastIdx;
      return { x: t.x, y: t.y, valid: isEndpoint ? true : !isBlocked(t.x, t.y) };
    });
  }

  get lastRouteBlocked(): boolean {
    return this._routeBlocked;
  }

  private _recomputePath(): void {
    this._routeBlocked = false;
    if (this._terrain === null) return;
    this._dragTiles = shortestRoadPath(
      this._dragStartX,
      this._dragStartY,
      this._cursorTileX,
      this._cursorTileY,
      this._terrain,
    );
  }

  private _blockedForRoad(terrain: TerrainGrid, buildings: readonly BuildingSnapshot[]): TileBlockedFn {
    const occupied = new Set<number>();
    for (const b of buildings) {
      if (b.type === "road" || b.type === "bridge" || b.type === "gate") continue;
      for (let dy = 0; dy < b.h; dy++) {
        for (let dx = 0; dx < b.w; dx++) {
          const tx = b.x + dx;
          const ty = b.y + dy;
          if (tx < 0 || ty < 0 || tx >= terrain.width || ty >= terrain.height) continue;
          occupied.add(ty * terrain.width + tx);
        }
      }
    }
    return (x: number, y: number): boolean => {
      if (x < 0 || y < 0 || x >= terrain.width || y >= terrain.height) return true;
      if (occupied.has(y * terrain.width + x)) return true;
      if (terrain.cells[y * terrain.width + x] === TerrainType.Water) return false;
      return !isWalkable(terrain, x, y);
    };
  }

  updateCursor(
    e: MouseEvent,
    canvas: HTMLCanvasElement,
    camera: Camera2D,
    iso: IsoProjection,
    terrain: TerrainGrid,
    buildings: readonly BuildingSnapshot[],
  ): void {
    const { sx, sy } = eventToDevicePx(e, canvas);
    const t = transformOf(camera, canvas.width, canvas.height);
    const { tx, ty } = screenToTile(iso, t, sx, sy);
    this._cursorTileX = tx;
    this._cursorTileY = ty;
    this._terrain = terrain;
    this._buildings = buildings;

    if (this.mode === "place") {
      this._ghostValid = this._checkValid(terrain, buildings);
    } else if ((this.mode === "road" || this.mode === "wall") && this._dragging) {
      this.continueRoadDrag();
    }
  }

  private _checkValid(terrain: TerrainGrid, buildings: readonly BuildingSnapshot[]): boolean {
    const occ = new OccupancyGrid(terrain.width, terrain.height);
    for (const b of buildings) {
      if (b.type === "gate") continue;
      occ.apply({ x: b.x, y: b.y, w: b.w, h: b.h });
    }
    const buildable = (tx: number, ty: number): boolean => isWalkable(terrain, tx, ty);
    const fp = {
      x: this._cursorTileX,
      y: this._cursorTileY,
      w: this._ghostW,
      h: this._ghostH,
    };
    if (!checkPlacement(fp, occ, buildable).valid) return false;

    if (this._requiresForest && !this._footprintHasTerrain(terrain, TerrainType.Forest)) return false;
    if (this._requiresStone && !this._footprintHasTerrain(terrain, TerrainType.Stone)) return false;
    return true;
  }

  private _footprintHasTerrain(terrain: TerrainGrid, want: TerrainType): boolean {
    for (let dy = 0; dy < this._ghostH; dy++) {
      for (let dx = 0; dx < this._ghostW; dx++) {
        const tx = this._cursorTileX + dx;
        const ty = this._cursorTileY + dy;
        if (tx < 0 || ty < 0 || tx >= terrain.width || ty >= terrain.height) continue;
        if (terrain.cells[ty * terrain.width + tx] === want) return true;
      }
    }
    return false;
  }

  ghost(): GhostState | null {
    if (this.mode !== "place") return null;
    return {
      tileX: this._cursorTileX,
      tileY: this._cursorTileY,
      w: this._ghostW,
      h: this._ghostH,
      valid: this._ghostValid,
    };
  }

  cursorTile(): { tx: number; ty: number } {
    return { tx: this._cursorTileX, ty: this._cursorTileY };
  }
}
