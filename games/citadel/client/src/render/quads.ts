import { CITADEL_PAL as EDG } from "./citadel-palette";
import { rgbOf } from "@engine/core";
import type { Sprite } from "@engine/core/render";
import { TerrainType, TILE_SIZE } from "@citadel/sim-core";
import type { BuildingSnapshot, VillagerSnapshot, RaiderSnapshot, VillagerJob } from "@citadel/sim-core";
import {
  BUILDING_SPRITE_TYPES,
  buildingFrameName,
  buildingLitFrameName,
  LIT_BUILDING_TYPES,
  millFrameAt,
  unitFrameAt,
  villagerNameForJob,
  raiderFrameName,
  RAIDER_FRAME,
} from "./sprites/recipes";

const LIT_BUILDING_SET: ReadonlySet<string> = new Set(LIT_BUILDING_TYPES);

export const TERRAIN_COLORS: Record<TerrainType, string> = {
  [TerrainType.Grass]: EDG.greenMid,
  [TerrainType.Water]: EDG.skyBlue,
  [TerrainType.Forest]: EDG.greenDark,
  [TerrainType.Stone]: EDG.slate,
  [TerrainType.Rough]: EDG.tan,
};

export const BUILDING_COLORS: Record<string, string> = {
  house: EDG.clay,
  farm: EDG.greenMid,
  mill: EDG.cream,
  bakery: EDG.tan,
  woodcutter: EDG.wood,
  storehouse: EDG.steel,
  road: EDG.navy,
  bridge: EDG.wood,
  chapel: EDG.white,
  market: EDG.gold,
  watchpost: EDG.silver,
  tradingpost: EDG.mauve,
  quarry: EDG.slate,
  sawmill: EDG.greenDark,
  smith: EDG.crimson,
  mine: EDG.ink,
  wall: EDG.steel,
  gate: EDG.gold,
  tower: EDG.navy,
  garrison: EDG.blue,
  keep: EDG.plum,
  well: EDG.skyBlue,
  healer: EDG.green,
};

export const VILLAGER_COLORS: Record<string, string> = {
  idle: EDG.silver,
  walkToWork: EDG.yellow,
  work: EDG.orange,
  haulToStore: EDG.cyan,
  walkHome: EDG.salmon,
};

export const ALL_VILLAGER_JOBS: readonly VillagerJob[] = [
  "farmer",
  "miller",
  "baker",
  "woodcutter",
  "quarryman",
  "miner",
  "sawyer",
  "smith",
  "priest",
  "trader",
  "watchman",
  "soldier",
  "healer",
  "idle",
] as const;

export const VILLAGER_JOB_COLORS: Record<VillagerJob, string> = {
  farmer: EDG.greenMid,
  miller: EDG.cream,
  baker: EDG.tan,
  woodcutter: EDG.wood,
  quarryman: EDG.slate,
  miner: EDG.ink,
  sawyer: EDG.greenDark,
  smith: EDG.crimson,
  priest: EDG.white,
  trader: EDG.gold,
  watchman: EDG.blue,
  soldier: EDG.navy,
  healer: EDG.cyan,
  idle: EDG.silver,
};

export const FALLBACK_BUILDING_COLOR = EDG.steel;
export const FALLBACK_VILLAGER_COLOR = EDG.white;

export function spriteAlphaOf(tintRgba: number | undefined, baseAlpha = 1): number {
  if (tintRgba === undefined) return baseAlpha;
  return baseAlpha * (((tintRgba >>> 0) & 0xff) / 255);
}

export function packTint(hex: string, alpha = 0xff): number {
  const [r, g, b] = rgbOf(hex);
  return ((r << 24) | (g << 16) | (b << 8) | (alpha & 0xff)) >>> 0;
}

export interface QuadSpec {
  x: number;
  y: number;
  width: number;
  height: number;
  tintRgba: number;
  frame?: string;
  lean?: number;
}

export const QUAD_ATLAS_ID = "citadel-quads";
export const QUAD_FRAME = "px";

export function quadToSprite(q: QuadSpec, layer: number, alpha = 1, sortY?: number): Sprite {
  return {
    atlasId: QUAD_ATLAS_ID,
    frame: q.frame ?? QUAD_FRAME,
    x: q.x + q.width / 2,
    y: q.y + q.height / 2,
    width: q.width,
    height: q.height,
    rotation: 0,
    layer,
    alpha: spriteAlphaOf(q.tintRgba, alpha),
    tintRgba: q.tintRgba,
    ...(sortY !== undefined ? { sortY } : {}),
  };
}

export function buildingQuad(b: BuildingSnapshot, clockMs?: number, nightFactor = 0): QuadSpec {
  const px = b.x * TILE_SIZE;
  const py = b.y * TILE_SIZE;
  const pw = b.w * TILE_SIZE;
  const ph = b.h * TILE_SIZE;

  if (b.type === "road") {
    const inset = TILE_SIZE * 0.25;
    return {
      x: px + inset,
      y: py + inset,
      width: pw - inset * 2,
      height: ph - inset * 2,
      tintRgba: packTint(BUILDING_COLORS.road ?? FALLBACK_BUILDING_COLOR),
    };
  }

  if (b.type === "gate") {
    const inset = TILE_SIZE * 0.15;
    return {
      x: px + inset,
      y: py + inset,
      width: pw - inset * 2,
      height: ph - inset * 2,
      tintRgba: packTint(BUILDING_COLORS.gate ?? FALLBACK_BUILDING_COLOR),
    };
  }

  if (BUILDING_SPRITE_TYPES.has(b.type)) {
    const lit = !b.burning && nightFactor > 0.45 && LIT_BUILDING_SET.has(b.type);
    const frame =
      b.type === "mill" && clockMs !== undefined
        ? millFrameAt(clockMs)
        : lit
          ? buildingLitFrameName(b.type)
          : buildingFrameName(b.type);
    return {
      x: px,
      y: py,
      width: pw,
      height: ph,
      tintRgba: packTint(b.burning ? EDG.orange : EDG.white),
      frame,
    };
  }

  const hex = b.burning ? EDG.orange : (BUILDING_COLORS[b.type] ?? FALLBACK_BUILDING_COLOR);
  return { x: px, y: py, width: pw, height: ph, tintRgba: packTint(hex) };
}

export const SHADOW_ALPHA = Math.round(0xff * 0.22);
export const SHADOW_OFFSET = TILE_SIZE * 0.18;

const FLAT_TYPES = new Set(["road", "wall", "gate", "bridge"]);

export function buildingShadowQuad(b: BuildingSnapshot): QuadSpec | null {
  if (FLAT_TYPES.has(b.type)) return null;
  const px = b.x * TILE_SIZE;
  const py = b.y * TILE_SIZE;
  const pw = b.w * TILE_SIZE;
  const ph = b.h * TILE_SIZE;
  return {
    x: px + SHADOW_OFFSET,
    y: py + SHADOW_OFFSET,
    width: pw,
    height: ph,
    tintRgba: packTint(EDG.ink, SHADOW_ALPHA),
  };
}

export function villagerQuad(v: VillagerSnapshot, clockMs?: number): QuadSpec {
  const size = TILE_SIZE * 1.1;
  const cx = v.x * TILE_SIZE + TILE_SIZE / 2;
  const cy = v.y * TILE_SIZE + TILE_SIZE / 2;
  const hex = VILLAGER_JOB_COLORS[v.job as VillagerJob] ?? FALLBACK_VILLAGER_COLOR;
  const nameFor = villagerNameForJob(v.job);
  const frame = clockMs !== undefined ? unitFrameAt(clockMs, nameFor, 900, (v.id % 5) * 180) : nameFor(0);
  return { x: cx - size / 2, y: cy - size / 2, width: size, height: size, tintRgba: packTint(hex), frame };
}

export type RaiderTier = "weak" | "normal" | "strong" | "elite";

export function raiderTier(strength: number): RaiderTier {
  if (strength < 15) return "weak";
  if (strength < 30) return "normal";
  if (strength < 50) return "strong";
  return "elite";
}

export function raiderQuad(r: RaiderSnapshot, clockMs?: number): QuadSpec {
  const tier = raiderTier(r.strength);
  const base = TILE_SIZE * (0.4 + Math.min(0.6, r.strength / 60));
  const aspect: Record<RaiderTier, { wx: number; hy: number; hex: string }> = {
    weak: { wx: 0.7, hy: 0.85, hex: EDG.red },
    normal: { wx: 1.0, hy: 1.0, hex: EDG.red },
    strong: { wx: 1.3, hy: 1.0, hex: EDG.red },
    elite: { wx: 1.15, hy: 1.3, hex: EDG.crimson },
  };
  const a = aspect[tier];
  const w = base * a.wx;
  const h = base * a.hy;
  const cx = r.x * TILE_SIZE + TILE_SIZE / 2;
  const cy = r.y * TILE_SIZE + TILE_SIZE / 2;
  const frame = clockMs !== undefined ? unitFrameAt(clockMs, raiderFrameName, 820, (r.id % 5) * 160) : RAIDER_FRAME;
  return { x: cx - w / 2, y: cy - h / 2, width: w, height: h, tintRgba: packTint(a.hex), frame };
}

export const GHOST_ALPHA = Math.round(0xff * 0.45);

export function ghostQuad(tileX: number, tileY: number, w: number, h: number, valid: boolean): QuadSpec {
  return {
    x: tileX * TILE_SIZE,
    y: tileY * TILE_SIZE,
    width: w * TILE_SIZE,
    height: h * TILE_SIZE,
    tintRgba: packTint(valid ? EDG.green : EDG.red, GHOST_ALPHA),
  };
}
