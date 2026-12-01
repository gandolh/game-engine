import { dayFraction, nightFactor } from "@engine/core/sim";
import { CITADEL_PAL as EDG } from "./citadel-palette";
import { TILE_SIZE } from "@citadel/sim-core";
import type { BuildingSnapshot } from "@citadel/sim-core";
import { packTint, type QuadSpec } from "./citadel-renderer";

export function dayFractionOf(tick: number, ticksPerDay: number): number {
  return dayFraction(tick, ticksPerDay);
}

export function nightFactorOf(dayFraction_: number): number {
  return nightFactor(dayFraction_);
}

export interface WashSpec {
  color: string;
  alpha: number;
}

interface SeasonWash {
  dayColor: string;
  dayAlpha: number;
}

const SEASON_WASH: Record<string, SeasonWash> = {
  spring: { dayColor: EDG.green, dayAlpha: 0.04 },
  summer: { dayColor: EDG.gold, dayAlpha: 0.03 },
  autumn: { dayColor: EDG.clay, dayAlpha: 0.06 },
  winter: { dayColor: EDG.skyBlue, dayAlpha: 0.12 },
};

const FALLBACK_SEASON_WASH: SeasonWash = { dayColor: EDG.skyBlue, dayAlpha: 0.05 };

const NIGHT_COLOR = EDG.navy;
const NIGHT_MAX_ALPHA = 0.42;

const DUSK_COLOR = EDG.gold;
const DUSK_MAX_ALPHA = 0.28;

function duskWeight(dayFraction: number): number {
  const band = (center: number): number => {
    const d = Math.abs(dayFraction - center);
    return Math.max(0, 1 - d / 0.1);
  };
  return Math.min(1, band(0.22) + band(0.78));
}

export function computeWash(season: string, dayFraction: number): WashSpec {
  const night = nightFactorOf(dayFraction);
  const dusk = duskWeight(dayFraction);
  const sw = SEASON_WASH[season] ?? FALLBACK_SEASON_WASH;

  if (night > 0.001 && night >= dusk) {
    return { color: NIGHT_COLOR, alpha: NIGHT_MAX_ALPHA * night };
  }
  if (dusk > 0.001) {
    return { color: DUSK_COLOR, alpha: DUSK_MAX_ALPHA * dusk };
  }
  return { color: sw.dayColor, alpha: sw.dayAlpha };
}

export const LIGHT_EMITTERS: Record<string, number> = {
  bakery: 1.0,
  smith: 0.95,
  market: 0.7,
  chapel: 0.6,
};

const GLOW_CORE = EDG.yellow;
const GLOW_RING = EDG.gold;

const GLOW_RINGS: ReadonlyArray<{ radiusTiles: number; alpha: number; hex: string }> = [
  { radiusTiles: 2.6, alpha: 0.035, hex: GLOW_RING },
  { radiusTiles: 1.5, alpha: 0.045, hex: GLOW_RING },
  { radiusTiles: 0.7, alpha: 0.065, hex: GLOW_CORE },
];

export interface EmitterFootprint {
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function emittersOf(buildings: readonly BuildingSnapshot[]): EmitterFootprint[] {
  const out: EmitterFootprint[] = [];
  for (const b of buildings) {
    if (LIGHT_EMITTERS[b.type] !== undefined) {
      out.push({ type: b.type, x: b.x, y: b.y, w: b.w, h: b.h });
    }
  }
  return out;
}

export function lightPoolQuads(emitters: readonly EmitterFootprint[], nightFactor: number): QuadSpec[] {
  const quads: QuadSpec[] = [];
  if (nightFactor <= 0.001) return quads;
  for (const e of emitters) {
    const intensity = LIGHT_EMITTERS[e.type];
    if (intensity === undefined) continue;
    const cx = (e.x + e.w / 2) * TILE_SIZE;
    const cy = (e.y + e.h / 2) * TILE_SIZE;
    const footHalf = (Math.max(e.w, e.h) / 2) * TILE_SIZE;
    for (const ring of GLOW_RINGS) {
      const half = footHalf + ring.radiusTiles * TILE_SIZE;
      const a = ring.alpha * intensity * nightFactor;
      const alphaByte = Math.round(Math.max(0, Math.min(1, a)) * 0xff);
      if (alphaByte <= 0) continue;
      quads.push({
        x: cx - half,
        y: cy - half,
        width: half * 2,
        height: half * 2,
        tintRgba: packTint(ring.hex, alphaByte),
      });
    }
  }
  return quads;
}
