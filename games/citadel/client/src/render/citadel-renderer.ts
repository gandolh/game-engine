import { CITADEL_PAL as EDG } from "./citadel-palette";
import { Camera2D, createRenderer } from "@engine/core";
import type { RendererLike, LoadedAtlasImage, CloudOptions } from "@engine/core";
import type { Sprite } from "@engine/core/render";
import { TILE_SIZE, isTravellingFsm } from "@citadel/sim-core";
import type { BuildingSnapshot, VillagerSnapshot, RaiderSnapshot } from "@citadel/sim-core";

import {
  QUAD_ATLAS_ID,
  QUAD_FRAME,
  quadToSprite,
  packTint,
  spriteAlphaOf,
  buildingQuad,
  buildingShadowQuad,
  SHADOW_OFFSET,
  SHADOW_ALPHA,
  villagerQuad,
  raiderQuad,
  ghostQuad,
} from "./quads";
import { ISO_TILE_W, ISO_TILE_H, makeIso } from "./iso";
import type { IsoBox, IsoProjection } from "./iso";
import { isoNetworkTiles } from "./autotile";
import type { IsoNetworkTile } from "./autotile";
import { FRAME_DIAMOND, FRAME_ROAD, FRAME_BRIDGE, flameFrameAt } from "./sprites/recipes";
import { clusterBuildings } from "./clustering";
import type { Cluster } from "./clustering";
import { makeTerrainDecorate } from "./terrain-dither";
import type { TileWindow } from "./render-window";
import { createCitadelSpriteAtlas } from "./sprites/atlas";
import { disconnectedBuildings } from "./road-feedback";
import {
  glowAlphaForMood,
  houseAlphaForMood,
  villagerAlphaForMood,
  villagerSlumpOffset,
  fireGlowQuads,
  fireFlicker,
} from "./citadel-fx";

export * from "./iso";
export * from "./quads";
export * from "./wear";
export * from "./autotile";
export * from "./clustering";
export * from "./transform";
export * from "./terrain-dither";
export * from "./hillshade";
export * from "./render-window";

import type { TerrainGrid } from "@citadel/sim-core";

import { seasonToWeather } from "./weather";

const CLOUD_SHADOW_COLOR = EDG.slate;

const HAZE_COLOR = EDG.cream;

const CLOUD_DRIFT_SPEED = 3.5;

export function cloudOptionsFor(season: string, day: number, dayFraction: number, timeSec: number): CloudOptions {
  const w = seasonToWeather(season, day);
  let coverage: number;
  if (w.kind === "snow") coverage = 0.75;
  else if (w.kind === "rain") coverage = 0.85;
  else coverage = 0.28;

  const df = ((dayFraction % 1) + 1) % 1;
  const hazeAmt = df < 0.22 ? 1 - df / 0.22 : 0;
  if (hazeAmt > 0.02) {
    return {
      color: HAZE_COLOR,
      coverage: Math.max(coverage * 0.5, 0.6 * hazeAmt),
      driftSpeed: CLOUD_DRIFT_SPEED * 0.5,
      timeSec,
      mode: "haze",
    };
  }

  return {
    color: CLOUD_SHADOW_COLOR,
    coverage,
    driftSpeed: CLOUD_DRIFT_SPEED,
    timeSec,
    mode: "shadow",
  };
}

export const LAYER_ENTITY = 10;
export const LAYER_GHOST = 40;
const LAYER_LIGHT_POOL = 9;
const LAYER_AMBIENT_CROWD = 15;
export const LAYER_COVERAGE = 6;
export const LAYER_DISCONNECT = 39;

import { LAYER_NETWORK } from "./autotile";

import type { QuadSpec } from "./quads";

export async function createQuadAtlas(): Promise<LoadedAtlasImage> {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("createQuadAtlas: failed to acquire 2d context");
  ctx.fillStyle = EDG.white;
  ctx.fillRect(0, 0, 1, 1);
  const bitmap = await createImageBitmap(canvas);

  const rect = { x: 0, y: 0, w: 1, h: 1 } as const;
  return {
    manifest: {
      id: QUAD_ATLAS_ID,
      imageUrl: "",
      width: 1,
      height: 1,
      frames: { [QUAD_FRAME]: { x: 0, y: 0, w: 1, h: 1 } },
    },
    bitmap,
    frameRect(frame: string) {
      if (frame !== QUAD_FRAME) throw new Error(`citadel quad atlas: unknown frame ${frame}`);
      return rect;
    },
  };
}

export interface CitadelRenderer {
  renderer: RendererLike;
  camera: Camera2D;
  iso: IsoProjection;
}

export interface CitadelRendererOptions {
  textureLimit?: number;
}

export async function createCitadelRenderer(
  canvas: HTMLCanvasElement,
  terrain: TerrainGrid,
  opts: CitadelRendererOptions = {},
): Promise<CitadelRenderer> {
  const iso = makeIso(terrain.width, terrain.height);
  const camera = new Camera2D({
    worldUnitsX: iso.worldPxW,
    worldUnitsY: iso.worldPxH,
    centerX: iso.worldPxW / 2,
    centerY: iso.worldPxH / 2,
  });

  const renderer = await createRenderer(canvas, camera, {
    // eslint-disable-next-line no-console -- one startup line naming the render backend
    onBackend: (b) => console.info("[citadel render] backend:", b),
    ...(opts.textureLimit !== undefined && opts.textureLimit > 0 ? { textureLimit: opts.textureLimit } : {}),
  });

  renderer.clearColor = EDG.black;
  renderer.pixelSnap = true;

  const atlas = await createCitadelSpriteAtlas();
  renderer.addAtlas(atlas);

  renderer.bakeStaticLayer([], iso.worldPxW, iso.worldPxH, makeTerrainDecorate(iso, terrain));

  return { renderer, camera, iso };
}

export interface SceneInput {
  buildings: readonly BuildingSnapshot[];
  villagers: readonly VillagerSnapshot[];
  raiders: readonly RaiderSnapshot[];
}

export interface SceneFx {
  building?: (b: BuildingSnapshot, quad: QuadSpec) => { quad: QuadSpec; alpha: number };
  villagerYOffset?: (v: VillagerSnapshot) => number;
  villagerPos?: (v: VillagerSnapshot) => { x: number; y: number };
  raiderPos?: (r: RaiderSnapshot) => { x: number; y: number };
}

let networkTileCache: { buildings: readonly BuildingSnapshot[]; tiles: IsoNetworkTile[] } | null = null;

function memoNetworkTiles(buildings: readonly BuildingSnapshot[]): IsoNetworkTile[] {
  if (networkTileCache === null || networkTileCache.buildings !== buildings) {
    networkTileCache = {
      buildings,
      tiles: isoNetworkTiles(buildings, { road: FRAME_ROAD, bridge: FRAME_BRIDGE }),
    };
  }
  return networkTileCache.tiles;
}

let clusterCache: { buildings: readonly BuildingSnapshot[]; clusters: Cluster[] } | null = null;

function memoHouseClusters(buildings: readonly BuildingSnapshot[]): Cluster[] {
  if (clusterCache === null || clusterCache.buildings !== buildings) {
    clusterCache = { buildings, clusters: clusterBuildings(buildings, "house") };
  }
  return clusterCache.clusters;
}

function buildingInWindow(b: BuildingSnapshot, w: TileWindow): boolean {
  return b.x <= w.maxTx && b.x + b.w - 1 >= w.minTx && b.y <= w.maxTy && b.y + b.h - 1 >= w.minTy;
}

const BUILDING_HEIGHT_TILES: Record<string, number> = {
  keep: 3,
  tower: 3,
  garrison: 2,
  chapel: 2,
  mill: 3,
  "town-hall": 2,
  healer: 2,
  mine: 2,
  watchpost: 2,
  wall: 1,
  gate: 1,
  road: 0,
};
function buildingHeightTiles(type: string): number {
  return BUILDING_HEIGHT_TILES[type] ?? 1;
}

function isoBuildingPlacement(
  iso: IsoProjection,
  b: BuildingSnapshot,
  base: QuadSpec,
): { quad: QuadSpec; depth: number } {
  const box = iso.isoFootprintBox(b.x, b.y, b.w, b.h, buildingHeightTiles(b.type));
  return {
    quad: {
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      tintRgba: base.tintRgba,
      ...(base.frame !== undefined ? { frame: base.frame } : {}),
    },
    depth: box.depth,
  };
}

function isoDiamondSprite(
  x: number,
  y: number,
  width: number,
  height: number,
  tintRgba: number,
  layer: number,
  sortY: number,
): Sprite {
  return isoFlatSprite(x, y, width, height, FRAME_DIAMOND, tintRgba, layer, sortY);
}

function isoFlatSprite(
  x: number,
  y: number,
  width: number,
  height: number,
  frame: string,
  tintRgba: number,
  layer: number,
  sortY: number,
): Sprite {
  return {
    atlasId: QUAD_ATLAS_ID,
    frame,
    x: x + width / 2,
    y: y + height / 2,
    width,
    height,
    rotation: 0,
    layer,
    alpha: spriteAlphaOf(tintRgba),
    tintRgba,
    sortY,
  };
}

function pushBuilding(
  renderer: RendererLike,
  iso: IsoProjection,
  b: BuildingSnapshot,
  fx?: SceneFx,
  clockMs?: number,
  nightFactor = 0,
): void {
  const base = buildingQuad(b, clockMs, nightFactor);
  const { quad: isoBase, depth } = isoBuildingPlacement(iso, b, base);

  if (buildingShadowQuad(b) !== null) {
    const d = iso.isoFootprintDiamondBox(b.x, b.y, b.w, b.h, 0);
    renderer.push(
      isoDiamondSprite(
        d.x + SHADOW_OFFSET,
        d.y + SHADOW_OFFSET,
        d.width,
        d.height,
        packTint(EDG.ink, SHADOW_ALPHA),
        LAYER_ENTITY,
        depth - 0.0001,
      ),
    );
  }

  const moodAlpha = b.type === "house" ? houseAlphaForMood(b.mood) : 1;

  if (fx?.building !== undefined) {
    const { quad, alpha } = fx.building(b, isoBase);
    renderer.push(quadToSprite(quad, LAYER_ENTITY, alpha * moodAlpha, depth));
  } else {
    renderer.push(quadToSprite(isoBase, LAYER_ENTITY, moodAlpha, depth));
  }
}

const FACING_FLIP_DEADZONE = 0.3;

class VillagerHeadingTracker {
  private readonly last = new Map<
    number,
    { x: number; y: number; sx: number; sy: number; lean: number; facing: 1 | -1 }
  >();
  private seen = new Set<number>();

  sample(id: number, sx: number, sy: number): { sx: number; sy: number; lean: number; facing: 1 | -1 } {
    const prev = this.last.get(id);
    this.seen.add(id);
    let scaleX = 1;
    let scaleY = 1;
    let lean = 0;
    let facing: 1 | -1 = prev?.facing ?? 1;
    if (prev !== undefined) {
      const dx = sx - prev.x;
      const dy = sy - prev.y;
      const speed = Math.hypot(dx, dy);
      if (speed > 0.15) {
        const ux = dx / speed;
        const uy = dy / speed;
        lean = ux * 0.18;
        scaleX = 1 + Math.abs(ux) * 0.12;
        scaleY = 1 + Math.abs(uy) * 0.12;
        if (ux > FACING_FLIP_DEADZONE) facing = 1;
        else if (ux < -FACING_FLIP_DEADZONE) facing = -1;
      }
      scaleX = prev.sx + (scaleX - prev.sx) * 0.3;
      scaleY = prev.sy + (scaleY - prev.sy) * 0.3;
      lean = prev.lean + (lean - prev.lean) * 0.3;
    }
    this.last.set(id, { x: sx, y: sy, sx: scaleX, sy: scaleY, lean, facing });
    return { sx: scaleX, sy: scaleY, lean, facing };
  }

  sweep(): void {
    for (const id of this.last.keys()) if (!this.seen.has(id)) this.last.delete(id);
    this.seen.clear();
  }
}

const villagerHeading = new VillagerHeadingTracker();

export function villagerDrawBox(
  iso: IsoProjection,
  v: VillagerSnapshot,
  fx?: Pick<SceneFx, "villagerYOffset" | "villagerPos">,
  clockMs?: number,
): { box: IsoBox; lift: number } {
  const base = villagerQuad(v, clockMs);
  const dy = fx?.villagerYOffset !== undefined ? fx.villagerYOffset(v) : 0;
  const p = fx?.villagerPos !== undefined ? fx.villagerPos(v) : { x: v.x, y: v.y };
  const box = iso.isoPointBox(p.x + 0.5, p.y + 0.5, base.width);
  return { box, lift: dy + villagerSlumpOffset(v.mood) };
}

export function drawnVillagerAt(
  iso: IsoProjection,
  villagers: readonly VillagerSnapshot[],
  worldX: number,
  worldY: number,
  fx?: Pick<SceneFx, "villagerYOffset" | "villagerPos">,
  clockMs?: number,
): number | null {
  let hitId: number | null = null;
  let hitDepth = -Infinity;
  for (const v of villagers) {
    if (!isTravellingFsm(v.fsm)) continue;
    const { box, lift } = villagerDrawBox(iso, v, fx, clockMs);
    const top = box.y + lift;
    if (worldX < box.x || worldX > box.x + box.width || worldY < top || worldY > top + box.height) continue;
    if (box.depth >= hitDepth) {
      hitDepth = box.depth;
      hitId = v.id;
    }
  }
  return hitId;
}

export function pushScene(
  renderer: RendererLike,
  iso: IsoProjection,
  scene: SceneInput,
  fx?: SceneFx,
  clockMs?: number,
  nightFactor = 0,
  visible?: TileWindow,
): void {
  pushNetworks(renderer, iso, scene.buildings);

  for (const cluster of memoHouseClusters(scene.buildings)) {
    for (const m of cluster.members) {
      if (visible !== undefined && !buildingInWindow(m, visible)) continue;
      const d = iso.isoFootprintDiamondBox(m.x, m.y, m.w, m.h, 0);
      renderer.push(
        isoDiamondSprite(
          d.x,
          d.y,
          d.width,
          d.height,
          packTint(EDG.cream, Math.round(0xff * 0.18)),
          LAYER_ENTITY,
          d.depth - 0.0002,
        ),
      );
      const glow = glowAlphaForMood(m.mood);
      if (glow > 0) {
        renderer.push(
          isoDiamondSprite(
            d.x,
            d.y,
            d.width,
            d.height,
            packTint(EDG.gold, Math.round(0xff * glow)),
            LAYER_ENTITY,
            d.depth - 0.0001,
          ),
        );
      }
    }
    for (const b of cluster.members) {
      if (visible !== undefined && !buildingInWindow(b, visible)) continue;
      pushBuilding(renderer, iso, b, fx, clockMs, nightFactor);
    }
  }

  for (const b of scene.buildings) {
    if (b.type === "road" || b.type === "wall" || b.type === "bridge") continue;
    if (b.type === "house") continue;
    if (visible !== undefined && !buildingInWindow(b, visible)) continue;
    pushBuilding(renderer, iso, b, fx, clockMs, nightFactor);
  }
  for (const v of scene.villagers) {
    if (!isTravellingFsm(v.fsm)) continue;
    const { box, lift } = villagerDrawBox(iso, v, fx, clockMs);
    const o = villagerHeading.sample(v.id, box.x, box.y);
    const moodAlpha = villagerAlphaForMood(v.mood);
    const base = villagerQuad(v, clockMs);
    renderer.push({
      atlasId: QUAD_ATLAS_ID,
      frame: base.frame ?? QUAD_FRAME,
      x: box.x + box.width / 2,
      y: box.y + lift + box.height / 2,
      width: box.width * o.sx,
      height: box.height * o.sy,
      rotation: o.lean,
      layer: LAYER_ENTITY,
      alpha: moodAlpha,
      tintRgba: base.tintRgba,
      sortY: box.depth,
      flipX: o.facing < 0,
    });
  }
  villagerHeading.sweep();
  for (const r of scene.raiders) {
    const base = raiderQuad(r, clockMs);
    const rp = fx?.raiderPos !== undefined ? fx.raiderPos(r) : { x: r.x, y: r.y };
    const box = iso.isoPointBox(rp.x + 0.5, rp.y + 0.5, base.width);
    renderer.push(
      quadToSprite(
        {
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          tintRgba: base.tintRgba,
          ...(base.frame !== undefined ? { frame: base.frame } : {}),
        },
        LAYER_ENTITY,
        1,
        box.depth + 0.0001,
      ),
    );
  }
}

export function pushNetworks(renderer: RendererLike, iso: IsoProjection, buildings: readonly BuildingSnapshot[]): void {
  for (const t of memoNetworkTiles(buildings)) {
    const d = iso.isoFootprintDiamondBox(t.tx, t.ty, 1, 1, 0);
    const insetX = (d.width * (1 - t.band)) / 2;
    const insetY = (d.height * (1 - t.band)) / 2;
    const depth = t.type === "bridge" ? d.depth - 0.6 : d.depth - 0.5;
    renderer.push(
      isoFlatSprite(
        d.x + insetX,
        d.y + insetY,
        d.width * t.band,
        d.height * t.band,
        t.frame ?? FRAME_DIAMOND,
        t.frame !== undefined ? packTint(EDG.white) : packTint(t.hex),
        LAYER_NETWORK,
        depth,
      ),
    );
  }
}

export interface GhostPreview {
  tileX: number;
  tileY: number;
  w: number;
  h: number;
  valid: boolean;
}

export function pushGhost(
  renderer: RendererLike,
  iso: IsoProjection,
  ghost: GhostPreview | null,
  dragTiles: ReadonlyArray<{ x: number; y: number; valid?: boolean }>,
): void {
  const pushIso = (tileX: number, tileY: number, w: number, h: number, valid: boolean): void => {
    const d = iso.isoFootprintDiamondBox(tileX, tileY, w, h, 0);
    const base = ghostQuad(tileX, tileY, w, h, valid);
    renderer.push(isoDiamondSprite(d.x, d.y, d.width, d.height, base.tintRgba, LAYER_GHOST, d.depth));
  };
  if (ghost !== null) pushIso(ghost.tileX, ghost.tileY, ghost.w, ghost.h, ghost.valid);
  for (const t of dragTiles) pushIso(t.x, t.y, 1, 1, t.valid ?? true);
}

export function pushCatchment(
  renderer: RendererLike,
  iso: IsoProjection,
  tiles: ReadonlyArray<{ tx: number; ty: number; edge: boolean }>,
  hex: string,
): void {
  for (const t of tiles) {
    const d = iso.isoFootprintDiamondBox(t.tx, t.ty, 1, 1, 0);
    const alpha = Math.round(0xff * (t.edge ? 0.34 : 0.16));
    renderer.push(isoDiamondSprite(d.x, d.y, d.width, d.height, packTint(hex, alpha), LAYER_COVERAGE, d.depth));
  }
}

export function pushDisconnectedMarkers(
  renderer: RendererLike,
  iso: IsoProjection,
  buildings: readonly BuildingSnapshot[],
  clockMs = 0,
): void {
  const pulse = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin((clockMs / 1000) * ((Math.PI * 2) / 1.4)));
  const alpha = Math.round(0xff * pulse);
  const tint = packTint(EDG.gold, alpha);
  const chip = ISO_TILE_H * 0.55;
  for (const b of disconnectedBuildings(buildings)) {
    const box = iso.isoFootprintBox(b.x, b.y, b.w, b.h, buildingHeightTiles(b.type));
    const cx = box.x + box.width / 2;
    const top = box.y - chip * 0.9;
    renderer.push({
      atlasId: QUAD_ATLAS_ID,
      frame: QUAD_FRAME,
      x: cx,
      y: top,
      width: chip,
      height: chip,
      rotation: Math.PI / 4,
      layer: LAYER_DISCONNECT,
      alpha: 1,
      tintRgba: tint,
      sortY: box.depth + 0.0005,
    });
  }
}

export function pushLightPool(renderer: RendererLike, iso: IsoProjection, quads: readonly QuadSpec[]): void {
  for (const q of quads) {
    const cxTile = (q.x + q.width / 2) / TILE_SIZE;
    const cyTile = (q.y + q.height / 2) / TILE_SIZE;
    const radiusTiles = Math.max(q.width, q.height) / TILE_SIZE / 2;
    const c = iso.tileCenterToIso(cxTile - 0.5, cyTile - 0.5);
    const halfW = radiusTiles * (ISO_TILE_W / 2);
    const halfH = radiusTiles * (ISO_TILE_H / 2);
    renderer.push(
      isoFlatSprite(c.x - halfW, c.y - halfH, halfW * 2, halfH * 2, FRAME_DIAMOND, q.tintRgba, LAYER_LIGHT_POOL, c.y),
    );
  }
}

export function pushFire(
  renderer: RendererLike,
  iso: IsoProjection,
  buildings: readonly BuildingSnapshot[],
  clockMs: number,
  nightFactor = 0,
): void {
  const glow = fireGlowQuads(buildings, fireFlicker(clockMs), nightFactor);
  for (const q of glow) {
    const cxTile = (q.x + q.width / 2) / TILE_SIZE;
    const cyTile = (q.y + q.height / 2) / TILE_SIZE;
    const radiusTiles = Math.max(q.width, q.height) / TILE_SIZE / 2;
    const c = iso.tileCenterToIso(cxTile - 0.5, cyTile - 0.5);
    const halfW = radiusTiles * (ISO_TILE_W / 2);
    const halfH = radiusTiles * (ISO_TILE_H / 2);
    renderer.push(
      isoFlatSprite(c.x - halfW, c.y - halfH, halfW * 2, halfH * 2, FRAME_DIAMOND, q.tintRgba, LAYER_LIGHT_POOL, c.y),
    );
  }
  for (const b of buildings) {
    if (!b.burning && !b.onFire) continue;
    const box = iso.isoFootprintBox(b.x, b.y, b.w, b.h, buildingHeightTiles(b.type));
    const fh = box.height * 0.6;
    const fw = fh * (16 / 24);
    const fx = box.x + box.width / 2 - fw / 2;
    const fy = box.y + box.height - fh;
    const phaseMs = (b.x * 53 + b.y * 97) % 360;
    const frame = flameFrameAt(clockMs, 360, phaseMs);
    renderer.push(
      quadToSprite(
        { x: fx, y: fy, width: fw, height: fh, tintRgba: packTint(EDG.white), frame },
        LAYER_ENTITY,
        1,
        box.depth + 0.5,
      ),
    );
  }
}

export const AMBIENT_CROWD_ALPHA = 0.55;

export function pushAmbientCrowd(renderer: RendererLike, iso: IsoProjection, quads: readonly QuadSpec[]): void {
  for (const q of quads) {
    const box = iso.isoPointBox(q.x / TILE_SIZE, q.y / TILE_SIZE, q.width);
    renderer.push({
      atlasId: QUAD_ATLAS_ID,
      frame: q.frame ?? QUAD_FRAME,
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      width: box.width,
      height: box.height,
      rotation: q.lean ?? 0,
      layer: LAYER_AMBIENT_CROWD,
      alpha: AMBIENT_CROWD_ALPHA,
      tintRgba: q.tintRgba,
      sortY: box.depth,
    });
  }
}
