import type { System, SimContext, Rng } from "@engine/core";
import { createRng } from "@engine/core";
import type { SimState, RaiderState, PlayerState } from "../sim-state";
import { pushEvent } from "../sim-state";
import { countNonRoadBuildings } from "./tiers";
import { bfsPath } from "../world/pathfinder";
import { isWalkable } from "../world/terrain";
import type { TerrainGrid } from "../world/terrain";

const EDGE_NAMES = ["north", "east", "south", "west"] as const;

const SCOUT_LEAD_DAYS = 2;
const GARRISON_DETER_DAYS = 1;

export function raiderWalkable(state: SimState, p: PlayerState, terrain: TerrainGrid, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) return false;
  const idx = ty * state.width + tx;
  if (p.wallTiles.has(idx)) return false;
  return isWalkable(terrain, tx, ty);
}

export function pickEdgeSpawn(
  edge: number,
  width: number,
  height: number,
  terrain: TerrainGrid,
  rng: Rng,
): { x: number; y: number } {
  for (let attempt = 0; attempt < 32; attempt++) {
    let x: number;
    let y: number;
    if (edge === 0) {
      x = rng.int(0, width);
      y = 0;
    } else if (edge === 1) {
      x = width - 1;
      y = rng.int(0, height);
    } else if (edge === 2) {
      x = rng.int(0, width);
      y = height - 1;
    } else {
      x = 0;
      y = rng.int(0, height);
    }
    if (isWalkable(terrain, x, y)) return { x, y };
  }
  if (edge === 0) return { x: Math.floor(width / 2), y: 0 };
  if (edge === 1) return { x: width - 1, y: Math.floor(height / 2) };
  if (edge === 2) return { x: Math.floor(width / 2), y: height - 1 };
  return { x: 0, y: Math.floor(height / 2) };
}

export function findRaiderTarget(state: SimState, p: PlayerState): { x: number; y: number } {
  if (p.keepPosition !== null) return p.keepPosition;
  return { x: Math.floor(state.width / 2), y: Math.floor(state.height / 2) };
}

export function computeRaiderPath(
  sx: number,
  sy: number,
  gx: number,
  gy: number,
  state: SimState,
  p: PlayerState,
  terrain: TerrainGrid,
): Array<{ x: number; y: number }> | null {
  return bfsPath(sx, sy, gx, gy, (tx, ty) => raiderWalkable(state, p, terrain, tx, ty), state.width, state.height);
}

export class RaidSpawnSystem implements System {
  private readonly state: SimState;
  private readonly terrain: TerrainGrid;

  readonly name = "RaidSpawnSystem";
  private readonly baseRng: Rng;
  private readonly rivalBase: Rng;
  private readonly perPlayerRng = new Map<number, Rng>();

  private readonly deferUntilBuildings: number;

  constructor(state: SimState, terrain: TerrainGrid, opts: { deferUntilBuildings?: number } = {}) {
    this.state = state;
    this.terrain = terrain;

    this.deferUntilBuildings = opts.deferUntilBuildings ?? 0;
    this.baseRng = state.rng.fork("raids");
    this.rivalBase = createRng(state.rng.snapshot().seed).fork("raids-rivals");
  }

  private rngFor(p: PlayerState): Rng {
    let r = this.perPlayerRng.get(p.id);
    if (r === undefined) {
      r = p.id === 0 ? this.baseRng : this.rivalBase.fork(`p${p.id}`);
      this.perPlayerRng.set(p.id, r);
    }
    return r;
  }

  run(ctx: SimContext): void {
    const state = this.state;

    for (const p of state.players) {
      const rng = this.rngFor(p);
      if (p.keepPosition === null) {
        p.nextRaidTick = -1;
        continue;
      }

      if (this.deferUntilBuildings > 0 && countNonRoadBuildings(state, p.id) < this.deferUntilBuildings) {
        p.nextRaidTick = -1;
        continue;
      }

      if (p.nextRaidTick < 0) {
        p.nextRaidTick = 5 * state.ticksPerDay + rng.int(0, state.ticksPerDay);
      }

      const scoutLead = SCOUT_LEAD_DAYS * state.ticksPerDay;
      if (
        !p.scoutWarned &&
        p.nextRaidTick >= 0 &&
        ctx.tick >= p.nextRaidTick - scoutLead &&
        ctx.tick < p.nextRaidTick &&
        this.hasScout(p)
      ) {
        const incoming = 10 + p.raidCount * 5;
        pushEvent(
          state,
          `Day ${state.day + 1}: Scouts report raiders massing. Strength ~${incoming} in ~${SCOUT_LEAD_DAYS} days.`,
        );
        p.scoutWarned = true;
      }

      if (ctx.tick < p.nextRaidTick) continue;

      p.raidCount++;
      const raidNum = p.raidCount;

      const strength = 10 + (raidNum - 1) * 5;

      const edge = rng.int(0, 4);
      const { x: spawnX, y: spawnY } = pickEdgeSpawn(edge, state.width, state.height, this.terrain, rng);

      const target = findRaiderTarget(state, p);
      const path = computeRaiderPath(spawnX, spawnY, target.x, target.y, state, p, this.terrain);

      const raider: RaiderState = {
        id: raidNum,
        x: spawnX,
        y: spawnY,
        tileX: spawnX,
        tileY: spawnY,
        path: path ?? [],
        pathStep: 0,
        strength,
        resolved: false,
      };
      p.raiders.push(raider);

      p.threatLevel = Math.min(100, p.threatLevel + 15);

      let intervalDays = Math.max(3, 8 - (raidNum - 1) * 0.5);
      intervalDays -= (p.threatLevel / 100) * 3;
      intervalDays += this.garrisonCount(p) * GARRISON_DETER_DAYS;
      intervalDays = Math.max(2, intervalDays);
      const intervalTicks = Math.floor(intervalDays * state.ticksPerDay);
      p.nextRaidTick = ctx.tick + intervalTicks + rng.int(0, state.ticksPerDay);
      p.scoutWarned = false;

      pushEvent(
        state,
        `Day ${state.day + 1}: Raid ${raidNum} spotted! Strength ${strength}. Raiders approach from the ${EDGE_NAMES[edge] ?? "west"}.`,
      );
    }
  }

  private hasScout(p: PlayerState): boolean {
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const t = entity.building.type;
      if (t === "watchpost" || t === "garrison") return true;
    }
    return false;
  }

  private garrisonCount(p: PlayerState): number {
    let n = 0;
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      if (entity.building.type === "garrison") n++;
    }
    return n;
  }
}
