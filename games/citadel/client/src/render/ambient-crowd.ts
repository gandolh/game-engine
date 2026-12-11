import { CITADEL_PAL as EDG } from "./citadel-palette";
import { createRng } from "@engine/core";
import type { Rng } from "@engine/core";
import { TILE_SIZE } from "@citadel/sim-core";
import type { BuildingSnapshot, RenderSnapshot } from "@citadel/sim-core";
import { packTint, type QuadSpec } from "./citadel-renderer";
import { gaitOffset } from "./citadel-fx";
import { FRAME_PEDESTRIAN } from "./sprites/recipes";

const CROWD_RENDER_SEED = 0x0c1ade17 >>> 0;

export const CROWD_CAP = 96;

const PED_SIZE = TILE_SIZE * 0.6;

const SPEED_MIN = 8;
const SPEED_MAX = 18;

const PED_COLORS: readonly [string, ...string[]] = [
  EDG.tan,
  EDG.cream,
  EDG.salmon,
  EDG.steel,
  EDG.clay,
  EDG.wood,
  EDG.green,
  EDG.blue,
  EDG.mauve,
  EDG.gold,
  EDG.crimson,
  EDG.teal,
];

export function densityForTier(tier: string): number {
  switch (tier) {
    case "Hamlet":
      return 6;
    case "Village":
      return 18;
    case "Town":
      return 40;
    case "Citadel":
      return 70;
    case "Fortress-City":
      return CROWD_CAP;
    default:
      return 6;
  }
}

interface Pedestrian {
  active: boolean;
  x: number;
  y: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  dcx: number;
  dcy: number;
  speed: number;
  tint: number;
  moving: boolean;
}

interface RoadTile {
  col: number;
  row: number;
  x: number;
  y: number;
}

function tileKey(col: number, row: number): number {
  return row * 4096 + col;
}

interface RoadNetwork {
  tiles: RoadTile[];
  byKey: Map<number, RoadTile>;
}

function roadNetworkOf(buildings: readonly BuildingSnapshot[]): RoadNetwork {
  const tiles: RoadTile[] = [];
  const byKey = new Map<number, RoadTile>();
  for (const b of buildings) {
    if (b.type !== "road" && b.type !== "gate") continue;
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const col = b.x + dx;
        const row = b.y + dy;
        const t: RoadTile = {
          col,
          row,
          x: (col + 0.5) * TILE_SIZE,
          y: (row + 0.5) * TILE_SIZE,
        };
        tiles.push(t);
        byKey.set(tileKey(col, row), t);
      }
    }
  }
  return { tiles, byKey };
}

const NEIGHBOURS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export class CitadelAmbientCrowd {
  private readonly rng: Rng;
  private readonly pool: Pedestrian[] = [];
  private roads: RoadNetwork = { tiles: [], byKey: new Map() };
  private walkTime = 0;

  constructor(seed: number = CROWD_RENDER_SEED) {
    this.rng = createRng(seed >>> 0);
    for (let i = 0; i < CROWD_CAP; i++) {
      this.pool.push({
        active: false,
        x: 0,
        y: 0,
        cx: 0,
        cy: 0,
        tx: 0,
        ty: 0,
        dcx: 0,
        dcy: 0,
        speed: SPEED_MIN,
        tint: packTint(PED_COLORS[i % PED_COLORS.length] ?? PED_COLORS[0]),
        moving: false,
      });
    }
  }

  get activeCount(): number {
    let n = 0;
    for (const p of this.pool) if (p.active) n++;
    return n;
  }

  update(dt: number, snapshot: RenderSnapshot): void {
    this.roads = roadNetworkOf(snapshot.buildings);
    this.walkTime += dt;

    if (this.roads.tiles.length === 0) {
      for (const p of this.pool) p.active = false;
      return;
    }

    const underSiege = snapshot.raiders.length > 0;
    const target = underSiege ? 0 : Math.min(CROWD_CAP, densityForTier(snapshot.tier));

    let active = this.activeCount;

    if (active > target) {
      for (const p of this.pool) {
        if (active <= target) break;
        if (p.active) {
          p.active = false;
          active--;
        }
      }
    }

    if (active < target) {
      for (const p of this.pool) {
        if (active >= target) break;
        if (!p.active) {
          this.spawn(p);
          active++;
        }
      }
    }

    for (const p of this.pool) {
      if (!p.active) continue;
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (dist <= step || dist < 0.5) {
        p.x = p.tx;
        p.y = p.ty;
        p.cx = p.dcx;
        p.cy = p.dcy;
        this.retarget(p);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  private spawn(p: Pedestrian): void {
    const start = this.roads.tiles[this.rng.int(0, this.roads.tiles.length)];
    if (start === undefined) return;
    p.active = true;
    p.x = start.x;
    p.y = start.y;
    p.cx = start.col;
    p.cy = start.row;
    p.speed = this.rng.range(SPEED_MIN, SPEED_MAX);
    this.retarget(p);
  }

  private retarget(p: Pedestrian): void {
    let chosen: RoadTile | undefined;
    let seen = 0;
    for (const [ox, oy] of NEIGHBOURS) {
      const n = this.roads.byKey.get(tileKey(p.cx + ox, p.cy + oy));
      if (n === undefined) continue;
      seen++;
      if (this.rng.int(0, seen) === 0) chosen = n;
    }
    p.moving = chosen !== undefined;
    chosen ??= this.roads.tiles[this.rng.int(0, this.roads.tiles.length)];
    if (chosen === undefined) return;
    p.tx = chosen.x;
    p.ty = chosen.y;
    p.dcx = chosen.col;
    p.dcy = chosen.row;
  }

  quads(): QuadSpec[] {
    const out: QuadSpec[] = [];
    for (const [i, p] of this.pool.entries()) {
      if (!p.active) continue;
      const bob = gaitOffset(this.walkTime, i, p.moving);
      let lean = 0;
      if (p.moving) {
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.5) lean = (dx / d) * 0.16;
      }
      out.push({
        x: p.x,
        y: p.y - bob,
        width: PED_SIZE,
        height: PED_SIZE,
        tintRgba: p.tint,
        frame: FRAME_PEDESTRIAN,
        lean,
      });
    }
    return out;
  }
}
