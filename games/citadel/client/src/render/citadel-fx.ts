import { CITADEL_PAL as EDG } from "./citadel-palette";
import type { ParticleSystem, Rng } from "@engine/core";
import { TILE_SIZE } from "@citadel/sim-core";
import type { BuildingSnapshot, VillagerSnapshot } from "@citadel/sim-core";
import { villagerQuad, packTint, type QuadSpec } from "./citadel-renderer";
import { tileKey } from "./autotile";

export const PLACEMENT_EASE_MS = 200;
export const PLACEMENT_MIN_SCALE = 0.6;

export interface PlacementFx {
  scale: number;
  alpha: number;
}

export function placementScale(ageMs: number): PlacementFx {
  if (ageMs >= PLACEMENT_EASE_MS) return { scale: 1, alpha: 1 };
  const t = Math.max(0, ageMs) / PLACEMENT_EASE_MS;
  const eased = 1 - Math.pow(1 - t, 3);
  return {
    scale: PLACEMENT_MIN_SCALE + (1 - PLACEMENT_MIN_SCALE) * eased,
    alpha: eased,
  };
}

export function buildingKey(b: Pick<BuildingSnapshot, "x" | "y" | "type">): string {
  return `${b.x},${b.y},${b.type}`;
}

export function appearTileKey(b: Pick<BuildingSnapshot, "x" | "y">): number {
  return tileKey(b.x, b.y);
}

export function syncAppearMap(
  appearAt: Map<number, number>,
  buildings: readonly BuildingSnapshot[],
  nowMs: number,
): void {
  const present = new Set<number>();
  for (const b of buildings) {
    const key = appearTileKey(b);
    present.add(key);
    if (!appearAt.has(key)) appearAt.set(key, nowMs);
  }
  for (const key of appearAt.keys()) {
    if (!present.has(key)) appearAt.delete(key);
  }
}

export function easeQuad(q: QuadSpec, fx: PlacementFx): QuadSpec {
  const cx = q.x + q.width / 2;
  const cy = q.y + q.height / 2;
  const w = q.width * fx.scale;
  const h = q.height * fx.scale;
  return {
    x: cx - w / 2,
    y: cy - h / 2,
    width: w,
    height: h,
    tintRgba: q.tintRgba,
    ...(q.frame !== undefined ? { frame: q.frame } : {}),
  };
}

export const BOB_AMPLITUDE_PX = 1.5;
export const BOB_OMEGA = 3.2;

export function bobPhase(id: number): number {
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = h >>> 0;
  return (h / 0xffffffff) * Math.PI * 2;
}

export function bobOffset(timeSec: number, id: number): number {
  return Math.sin(timeSec * BOB_OMEGA + bobPhase(id)) * BOB_AMPLITUDE_PX;
}

export const WALK_OMEGA = 8.5;
export const WALK_AMPLITUDE_PX = 2.4;

export function gaitOffset(timeSec: number, id: number, moving: boolean): number {
  if (!moving) return bobOffset(timeSec, id);
  return Math.abs(Math.sin(timeSec * WALK_OMEGA + bobPhase(id))) * WALK_AMPLITUDE_PX;
}

export function bobbedVillagerQuad(v: VillagerSnapshot, timeSec: number): QuadSpec {
  const q = villagerQuad(v);
  return { ...q, y: q.y + bobOffset(timeSec, v.id) };
}

export const FOLLOW_PICK_RADIUS_TILES = 1;

export function nearestVillager(
  villagers: readonly VillagerSnapshot[],
  tx: number,
  ty: number,
  radiusTiles = FOLLOW_PICK_RADIUS_TILES,
): number | null {
  let bestId: number | null = null;
  let bestD2 = radiusTiles * radiusTiles;
  for (const v of villagers) {
    const dx = v.x - tx;
    const dy = v.y - ty;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestD2) {
      bestD2 = d2;
      bestId = v.id;
    }
  }
  return bestId;
}

export function followReleaseId(followId: number | null, villagers: readonly VillagerSnapshot[]): number | null {
  if (followId === null) return null;
  for (const v of villagers) if (v.id === followId) return followId;
  return null;
}

export function villagerById(villagers: readonly VillagerSnapshot[], id: number): VillagerSnapshot | null {
  for (const v of villagers) if (v.id === id) return v;
  return null;
}

export const MOOD_GLOW_FULL = 80;
export const MOOD_GLOW_NONE = 40;
export const MOOD_GLOW_MAX_ALPHA = 0.3;

export function glowAlphaForMood(mood: number): number {
  if (mood <= MOOD_GLOW_NONE) return 0;
  if (mood >= MOOD_GLOW_FULL) return MOOD_GLOW_MAX_ALPHA;
  const t = (mood - MOOD_GLOW_NONE) / (MOOD_GLOW_FULL - MOOD_GLOW_NONE);
  return t * MOOD_GLOW_MAX_ALPHA;
}

export const MOOD_DIM_FULL = 50;
export const MOOD_DIM_NONE = 10;
export const MOOD_DIM_MAX = 0.35;

export function houseAlphaForMood(mood: number): number {
  if (mood >= MOOD_DIM_FULL) return 1;
  if (mood <= MOOD_DIM_NONE) return 1 - MOOD_DIM_MAX;
  const t = (mood - MOOD_DIM_NONE) / (MOOD_DIM_FULL - MOOD_DIM_NONE);
  return 1 - MOOD_DIM_MAX * (1 - t);
}

export const MOOD_HEARTH_SMOKE = 65;

export const VILLAGER_MOOD_DIM_MAX = 0.25;

export function villagerAlphaForMood(mood: number): number {
  if (mood >= MOOD_DIM_FULL) return 1;
  if (mood <= MOOD_DIM_NONE) return 1 - VILLAGER_MOOD_DIM_MAX;
  const t = (mood - MOOD_DIM_NONE) / (MOOD_DIM_FULL - MOOD_DIM_NONE);
  return 1 - VILLAGER_MOOD_DIM_MAX * (1 - t);
}

export const VILLAGER_SLUMP_PX = 1.5;

export function villagerSlumpOffset(mood: number): number {
  if (mood >= MOOD_DIM_FULL) return 0;
  if (mood <= MOOD_DIM_NONE) return VILLAGER_SLUMP_PX;
  const t = (mood - MOOD_DIM_NONE) / (MOOD_DIM_FULL - MOOD_DIM_NONE);
  return VILLAGER_SLUMP_PX * (1 - t);
}

export function houseEmitsHearthSmoke(mood: number): boolean {
  return mood >= MOOD_HEARTH_SMOKE;
}

const WELL_SERVED_HEX = EDG.cream;

export const WELL_SERVED_MAX_ALPHA = 0.18;

const WELL_SERVED_RINGS: ReadonlyArray<{ radiusTiles: number; alphaScale: number }> = [
  { radiusTiles: 1.5, alphaScale: 0.55 },
  { radiusTiles: 0.6, alphaScale: 1.0 },
];

export function wellServedPulse(nowMs: number, phaseMs = 0): number {
  const t = (nowMs + phaseMs) / 1000;
  return (Math.sin(t * 1.4) + 1) / 2;
}

export function wellServedGlowQuads(buildings: readonly BuildingSnapshot[], pulse: number): QuadSpec[] {
  const quads: QuadSpec[] = [];
  const breathe = 0.75 + 0.25 * Math.max(0, Math.min(1, pulse));
  for (const b of buildings) {
    if (!b.wellServed) continue;
    if (b.burning || b.onFire) continue;
    const cx = (b.x + b.w / 2) * TILE_SIZE;
    const cy = (b.y + b.h / 2) * TILE_SIZE;
    const footHalf = (Math.max(b.w, b.h) / 2) * TILE_SIZE;
    for (const ring of WELL_SERVED_RINGS) {
      const half = footHalf + ring.radiusTiles * TILE_SIZE;
      const alphaByte = Math.round(WELL_SERVED_MAX_ALPHA * ring.alphaScale * breathe * 0xff);
      if (alphaByte <= 0) continue;
      quads.push({
        x: cx - half,
        y: cy - half,
        width: half * 2,
        height: half * 2,
        tintRgba: packTint(WELL_SERVED_HEX, alphaByte),
      });
    }
  }
  return quads;
}

export const SMOKE_BUILDINGS: ReadonlySet<string> = new Set(["bakery", "smith", "woodcutter"]);

const SMOKE_COLOR = EDG.silver;
const SMOKE_COLOR2 = EDG.slate;
const HEARTH_COLOR = EDG.cream;

export class CitadelSmoke {
  private readonly particles: ParticleSystem;
  private readonly rng: Rng;
  private readonly nextEmitAt = new Map<string, number>();
  private readonly cadenceMs = 420;
  private readonly maxEmitters = 24;
  private readonly hearthCadenceMs = 1500;
  private readonly maxHearthEmitters = 16;

  constructor(particles: ParticleSystem, rng: Rng) {
    this.particles = particles;
    this.rng = rng;
  }

  update(buildings: readonly BuildingSnapshot[], nowMs: number): void {
    const present = new Set<string>();
    let considered = 0;
    let hearths = 0;
    for (const b of buildings) {
      const isChimney = SMOKE_BUILDINGS.has(b.type);
      const isHearth = b.type === "house" && houseEmitsHearthSmoke(b.mood);
      if (!isChimney && !isHearth) continue;
      if (isChimney && considered >= this.maxEmitters) continue;
      if (isHearth && hearths >= this.maxHearthEmitters) continue;
      if (isChimney) considered++;
      else hearths++;

      const cadence = isChimney ? this.cadenceMs : this.hearthCadenceMs;
      const key = buildingKey(b);
      present.add(key);
      const due = this.nextEmitAt.get(key);
      if (due === undefined) {
        this.nextEmitAt.set(key, nowMs + this.rng.nextFloat() * cadence);
        continue;
      }
      if (nowMs >= due) {
        if (isChimney) this.emitPuff(b);
        else this.emitHearthPuff(b);
        const jitter = (0.75 + this.rng.nextFloat() * 0.5) * cadence;
        this.nextEmitAt.set(key, nowMs + jitter);
      }
    }
    for (const key of this.nextEmitAt.keys()) {
      if (!present.has(key)) this.nextEmitAt.delete(key);
    }
  }

  private emitPuff(b: BuildingSnapshot): void {
    const cx = (b.x + b.w / 2) * TILE_SIZE;
    const top = b.y * TILE_SIZE + TILE_SIZE * 0.1;
    this.particles.emit({
      x: cx,
      y: top,
      count: 2,
      shape: "circle",
      color: SMOKE_COLOR,
      color2: SMOKE_COLOR2,
      speedMin: 4,
      speedMax: 10,
      angleMin: -Math.PI * 0.62,
      angleMax: -Math.PI * 0.38,
      lifetimeMin: 1.2,
      lifetimeMax: 2.2,
      sizeMin: 1,
      sizeMax: 2.2,
      gravity: -6,
    });
  }

  private emitHearthPuff(b: BuildingSnapshot): void {
    const cx = (b.x + b.w / 2) * TILE_SIZE;
    const top = b.y * TILE_SIZE + TILE_SIZE * 0.1;
    this.particles.emit({
      x: cx,
      y: top,
      count: 1,
      shape: "circle",
      color: HEARTH_COLOR,
      color2: SMOKE_COLOR,
      speedMin: 2,
      speedMax: 6,
      angleMin: -Math.PI * 0.58,
      angleMax: -Math.PI * 0.42,
      lifetimeMin: 1.4,
      lifetimeMax: 2.6,
      sizeMin: 0.8,
      sizeMax: 1.6,
      gravity: -5,
    });
  }
}

const FIRE_GLOW_HEX = EDG.orange;
const EMBER_COLOR = EDG.gold;
const EMBER_COLOR2 = EDG.yellow;
const FIRE_SMOKE_COLOR = EDG.ink;
const FIRE_SMOKE_COLOR2 = EDG.crimson;

export function fireGlowQuads(
  buildings: readonly BuildingSnapshot[],
  flicker: number,
  nightFactor: number,
): QuadSpec[] {
  const quads: QuadSpec[] = [];
  const dayNight = 0.5 + 0.5 * Math.max(0, Math.min(1, nightFactor));
  const breathe = 0.8 + 0.2 * Math.max(0, Math.min(1, flicker));
  for (const b of buildings) {
    if (!b.burning && !b.onFire) continue;
    const cx = (b.x + b.w / 2) * TILE_SIZE;
    const cy = (b.y + b.h / 2) * TILE_SIZE;
    const footHalf = (Math.max(b.w, b.h) / 2) * TILE_SIZE;
    for (const ring of [
      { r: 1.6, a: 0.14 },
      { r: 0.7, a: 0.26 },
    ]) {
      const half = footHalf + ring.r * TILE_SIZE;
      const alphaByte = Math.round(Math.max(0, Math.min(1, ring.a * dayNight * breathe)) * 0xff);
      if (alphaByte <= 0) continue;
      quads.push({
        x: cx - half,
        y: cy - half,
        width: half * 2,
        height: half * 2,
        tintRgba: packTint(FIRE_GLOW_HEX, alphaByte),
      });
    }
  }
  return quads;
}

export function fireFlicker(nowMs: number, phaseMs = 0): number {
  const t = (nowMs + phaseMs) / 1000;
  const s = Math.sin(t * 11) * 0.6 + Math.sin(t * 6.3) * 0.4;
  return (s + 1) / 2;
}

export class CitadelFire {
  private readonly particles: ParticleSystem;
  private readonly rng: Rng;
  private readonly nextEmitAt = new Map<string, number>();
  private readonly cadenceMs = 180;
  private readonly maxFires = 24;

  constructor(particles: ParticleSystem, rng: Rng) {
    this.particles = particles;
    this.rng = rng;
  }

  update(buildings: readonly BuildingSnapshot[], nowMs: number): void {
    const present = new Set<string>();
    let fires = 0;
    for (const b of buildings) {
      if (!b.burning && !b.onFire) continue;
      if (fires >= this.maxFires) break;
      fires++;
      const key = buildingKey(b);
      present.add(key);
      const due = this.nextEmitAt.get(key);
      if (due === undefined) {
        this.nextEmitAt.set(key, nowMs + this.rng.nextFloat() * this.cadenceMs);
        continue;
      }
      if (nowMs >= due) {
        this.emitEmbers(b);
        this.emitFireSmoke(b);
        const jitter = (0.7 + this.rng.nextFloat() * 0.6) * this.cadenceMs;
        this.nextEmitAt.set(key, nowMs + jitter);
      }
    }
    for (const key of this.nextEmitAt.keys()) if (!present.has(key)) this.nextEmitAt.delete(key);
  }

  private emitEmbers(b: BuildingSnapshot): void {
    const cx = (b.x + b.w / 2) * TILE_SIZE;
    const cy = (b.y + b.h * 0.4) * TILE_SIZE;
    this.particles.emit({
      x: cx,
      y: cy,
      count: 3,
      shape: "circle",
      color: EMBER_COLOR,
      color2: EMBER_COLOR2,
      speedMin: 8,
      speedMax: 20,
      angleMin: -Math.PI * 0.72,
      angleMax: -Math.PI * 0.28,
      lifetimeMin: 0.5,
      lifetimeMax: 1.3,
      sizeMin: 0.8,
      sizeMax: 1.8,
      gravity: -14,
    });
  }

  private emitFireSmoke(b: BuildingSnapshot): void {
    const cx = (b.x + b.w / 2) * TILE_SIZE;
    const top = b.y * TILE_SIZE + TILE_SIZE * 0.05;
    this.particles.emit({
      x: cx,
      y: top,
      count: 2,
      shape: "circle",
      color: FIRE_SMOKE_COLOR,
      color2: FIRE_SMOKE_COLOR2,
      speedMin: 6,
      speedMax: 14,
      angleMin: -Math.PI * 0.66,
      angleMax: -Math.PI * 0.34,
      lifetimeMin: 1.0,
      lifetimeMax: 2.0,
      sizeMin: 1.4,
      sizeMax: 3.0,
      gravity: -8,
    });
  }
}
