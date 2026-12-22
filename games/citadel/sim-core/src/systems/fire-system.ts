import type { System, SimContext } from "@engine/core";
import type { SimState, PlayerState } from "../sim-state";
import { pushEvent, releaseWorkersAt } from "../sim-state";
import { getProductionDef, coversRect, effectiveHousingCapacity } from "../entities/building";
import { countNonRoadBuildings } from "./tiers";
import type { Rng } from "@engine/core";
import { createRng } from "@engine/core";
import { scaleTicks } from "../pacing";

const WOODEN_TYPES = new Set([
  "house",
  "farm",
  "mill",
  "bakery",
  "woodcutter",
  "storehouse",
  "chapel",
  "market",
  "watchpost",
  "tradingpost",
  "garrison",
]);

const STONE_TYPES = new Set(["quarry", "sawmill", "smith", "mine", "wall", "gate", "tower", "keep"]);

interface FireDailyIndex {
  readonly woodenPositions: ReadonlyArray<{ id: number; type: string; cx: number; cy: number }>;
  readonly stoneTiles: ReadonlySet<number>;
  readonly wellCentres: ReadonlyArray<{ x: number; y: number }>;
  readonly byId: ReadonlyMap<number, { type: string; x: number; y: number; w: number; h: number }>;
}

const BURN_TICKS = 60;

const FIRE_SUPPRESS_RADIUS = 2;

const COZY_WELL_EXTINGUISH_BONUS = 2;

const COZY_FIRE_MOOD_DENT = 8;

export class FireSystem implements System {
  private readonly state: SimState;

  readonly name = "FireSystem";

  private lastDay = -1;
  private readonly baseRng: Rng;
  private readonly rivalBase: Rng;
  private readonly perPlayerRng = new Map<number, Rng>();
  private readonly firstBuildDay = new Map<number, number>();

  private readonly cozy: boolean;

  private readonly deferUntilBuildings: number;

  private readonly dailyIndex = new Map<number, FireDailyIndex>();

  private buildingVersion = -1;

  constructor(state: SimState, opts: { cozy?: boolean; deferUntilBuildings?: number } = {}) {
    this.state = state;

    this.cozy = opts.cozy ?? true;
    this.deferUntilBuildings = opts.deferUntilBuildings ?? 0;
    this.baseRng = state.rng.fork("fire");
    this.rivalBase = createRng(state.rng.snapshot().seed).fork("fire-rivals");
  }

  private rngFor(p: PlayerState): Rng {
    let r = this.perPlayerRng.get(p.id);
    if (r === undefined) {
      r = p.id === 0 ? this.baseRng : this.rivalBase.fork(`p${p.id}`);
      this.perPlayerRng.set(p.id, r);
    }
    return r;
  }

  private ownsAnyBuilding(p: PlayerState): boolean {
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId === p.id) return true;
    }
    return false;
  }

  private inFoundingGrace(p: PlayerState): boolean {
    const start = this.firstBuildDay.get(p.id);
    if (start === undefined) return true;
    const graceDays = Math.floor(this.state.daysPerYear / 4) + 2;
    return this.state.day - start <= graceDays;
  }

  private ignitionDeferred(p: PlayerState): boolean {
    if (this.deferUntilBuildings <= 0) return false;
    return countNonRoadBuildings(this.state, p.id) < this.deferUntilBuildings;
  }

  run(ctx: SimContext): void {
    for (const p of this.state.players) this._tickBurning(p, ctx.tick);
    if (this.state.day === this.lastDay) return;
    this.lastDay = this.state.day;
    for (const p of this.state.players) {
      if (!this.firstBuildDay.has(p.id) && this.ownsAnyBuilding(p)) {
        this.firstBuildDay.set(p.id, this.state.day);
      }
      const index = this._buildDailyIndex(p);
      this.dailyIndex.set(p.id, index);
      this._spreadFire(p, index);
      if (!this.inFoundingGrace(p) && !this.ignitionDeferred(p)) this._checkIgnition(p, index);
      if (this.cozy) this._dentNearbyMood(p);
    }
    this.buildingVersion = this._buildingVersion();
  }

  private _buildingVersion(): number {
    return this.state.buildingWorld.query("building").version;
  }

  private _getIndex(p: PlayerState): FireDailyIndex {
    const version = this._buildingVersion();
    if (version !== this.buildingVersion) {
      this.buildingVersion = version;
      this.dailyIndex.clear();
    }
    let index = this.dailyIndex.get(p.id);
    if (index === undefined) {
      index = this._buildDailyIndex(p);
      this.dailyIndex.set(p.id, index);
    }
    return index;
  }

  private _buildDailyIndex(p: PlayerState): FireDailyIndex {
    const state = this.state;
    const woodenPositions: Array<{ id: number; type: string; cx: number; cy: number }> = [];
    const stoneTiles = new Set<number>();
    const wellCentres: Array<{ x: number; y: number }> = [];
    const byId = new Map<number, { type: string; x: number; y: number; w: number; h: number }>();
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const id = entity.id;
      if (id === undefined) continue;
      const b = entity.building;
      byId.set(id, b);
      if (WOODEN_TYPES.has(b.type)) {
        woodenPositions.push({
          id,
          type: b.type,
          cx: b.x + Math.floor(b.w / 2),
          cy: b.y + Math.floor(b.h / 2),
        });
      } else if (STONE_TYPES.has(b.type)) {
        for (let dy = 0; dy < b.h; dy++) {
          for (let dx = 0; dx < b.w; dx++) {
            stoneTiles.add((b.y + dy) * state.width + (b.x + dx));
          }
        }
      } else if (b.type === "well") {
        wellCentres.push({ x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) });
      }
    }
    return { woodenPositions, stoneTiles, wellCentres, byId };
  }

  private _dentNearbyMood(p: PlayerState): void {
    const state = this.state;
    const burningCentres: Array<{ x: number; y: number }> = [];
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const id = entity.id;
      if (id === undefined) continue;
      const fs = p.fireState.get(id);
      if (fs?.burning !== true) continue;
      const b = entity.building;
      burningCentres.push({ x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) });
    }
    if (burningCentres.length === 0) return;

    for (const entity of state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      if (entity.building.type !== "house") continue;
      const id = entity.id;
      if (id === undefined) continue;
      const b = entity.building;
      const hcx = b.x + Math.floor(b.w / 2);
      const hcy = b.y + Math.floor(b.h / 2);
      const nearFire = burningCentres.some((c) => coversRect("well", c.x, c.y, hcx, hcy));
      if (!nearFire) continue;
      const rs = state.buildingState.get(id);
      if (rs === undefined) continue;
      rs.mood = Math.max(0, (rs.mood ?? 40) - COZY_FIRE_MOOD_DENT);
    }
  }

  private _tickBurning(p: PlayerState, tick: number): void {
    const state = this.state;
    const toDestroy: number[] = [];
    const toExtinguish: number[] = [];
    const burningCentres: Array<{ x: number; y: number }> = [];
    const index = this._getIndex(p);
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const id = entity.id;
      if (id === undefined) continue;
      const rs = state.buildingState.get(id);
      if (rs !== undefined) rs.suppressed = false;
      const fs = p.fireState.get(id);
      if (fs === undefined || !fs.burning) continue;
      if (rs !== undefined) rs.suppressed = true;
      const b = entity.building;
      const bcx = b.x + Math.floor(b.w / 2);
      const bcy = b.y + Math.floor(b.h / 2);
      burningCentres.push({ x: bcx, y: bcy });
      let decay = 1;
      if (this.cozy && this._hasWellNear(index.wellCentres, bcx, bcy)) decay += COZY_WELL_EXTINGUISH_BONUS;
      fs.burnTicksLeft = Math.max(0, fs.burnTicksLeft - decay);
      if (fs.burnTicksLeft === 0) {
        if (this.cozy) {
          toExtinguish.push(id);
        } else {
          fs.destroyed = true;
          toDestroy.push(id);
        }
      }
    }
    if (burningCentres.length > 0) {
      for (const entity of state.buildingWorld.query("building")) {
        if (entity.building.ownerId !== p.id) continue;
        const id = entity.id;
        if (id === undefined) continue;
        const fs = p.fireState.get(id);
        if (fs?.burning === true) continue;
        const b = entity.building;
        const cx = b.x + Math.floor(b.w / 2);
        const cy = b.y + Math.floor(b.h / 2);
        for (const c of burningCentres) {
          if (Math.abs(cx - c.x) + Math.abs(cy - c.y) <= FIRE_SUPPRESS_RADIUS) {
            const rs = state.buildingState.get(id);
            if (rs !== undefined) rs.suppressed = true;
            break;
          }
        }
      }
    }
    for (const id of toDestroy) {
      this._destroyBuilding(p, id, tick);
    }
    for (const id of toExtinguish) {
      this._extinguishBuilding(p, id, index);
    }
  }

  private _extinguishBuilding(p: PlayerState, id: number, index: FireDailyIndex): void {
    const state = this.state;
    const fs = p.fireState.get(id);
    if (fs === undefined) return;
    fs.burning = false;
    fs.burnTicksLeft = 0;
    const b = index.byId.get(id);
    if (b !== undefined) pushEvent(state, `Day ${state.day}: the fire in a ${b.type} was put out.`);
  }

  private _spreadFire(p: PlayerState, index: FireDailyIndex): void {
    const state = this.state;
    const burningIds: number[] = [];
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const id = entity.id;
      if (id === undefined) continue;
      const fs = p.fireState.get(id);
      if (fs?.burning === true) burningIds.push(id);
    }
    if (burningIds.length === 0) return;

    for (const srcId of burningIds) {
      const srcEntity = index.byId.get(srcId);
      if (srcEntity === undefined) continue;
      const sb = srcEntity;
      const scx = sb.x + Math.floor(sb.w / 2);
      const scy = sb.y + Math.floor(sb.h / 2);

      for (const w of index.woodenPositions) {
        if (w.id === srcId) continue;
        const fs = p.fireState.get(w.id);
        if (fs?.burning === true || fs?.destroyed === true) continue;

        const dist = Math.abs(scx - w.cx) + Math.abs(scy - w.cy);

        if (dist > 3) continue;
        if (this._hasFirebreak(scx, scy, w.cx, w.cy, index.stoneTiles)) continue;

        let spreadChance = 0.6;
        const wellNear = this._hasWellNear(index.wellCentres, w.cx, w.cy);
        if (wellNear) spreadChance *= 0.3;

        if (this.rngFor(p).nextFloat() < spreadChance) {
          this._igniteBuilding(p, w.id, w.type, "spread");
        }
      }
    }
  }

  private _checkIgnition(p: PlayerState, index: FireDailyIndex): void {
    for (const w of index.woodenPositions) {
      const fs = p.fireState.get(w.id);
      if (fs?.burning === true || fs?.destroyed === true) continue;

      const nearbyWooden = this._nearbyWoodenCount(w.cx, w.cy, w.id, 4, index.woodenPositions);

      if (nearbyWooden < 3) continue;
      let chance = (nearbyWooden - 2) * 0.2;
      chance = Math.min(0.7, chance);

      if (this._hasWellNear(index.wellCentres, w.cx, w.cy)) chance *= 0.2;

      if (this.rngFor(p).nextFloat() < chance) {
        this._igniteBuilding(p, w.id, w.type, "ignition");
      }
    }
  }

  private _igniteBuilding(p: PlayerState, id: number, type: string, cause: "ignition" | "spread"): void {
    const state = this.state;
    let fs = p.fireState.get(id);
    if (fs === undefined) {
      fs = { burning: false, burnTicksLeft: 0, destroyed: false };
      p.fireState.set(id, fs);
    }
    if (fs.burning || fs.destroyed) return;
    fs.burning = true;
    fs.burnTicksLeft = scaleTicks(BURN_TICKS, state.ticksPerDay);
    const msg = this.cozy
      ? cause === "ignition"
        ? `Day ${state.day}: a ${type} hearth is smouldering. A well nearby would settle it.`
        : `Day ${state.day}: the smoulder drifted to a ${type}. Keep a well close.`
      : cause === "ignition"
        ? `Day ${state.day}: a ${type} caught fire!`
        : `Day ${state.day}: fire spread to a ${type}!`;
    pushEvent(state, msg);
  }

  private _destroyBuilding(p: PlayerState, id: number, _tick: number): void {
    const state = this.state;
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.id !== id) continue;
      const b = entity.building;
      pushEvent(state, `Day ${state.day}: a ${b.type} burned down.`);
      const prod = getProductionDef(b.type);
      if (prod?.isGate !== true) {
        state.occupancy.remove({ x: b.x, y: b.y, w: b.w, h: b.h });
      }
      for (let dy = 0; dy < b.h; dy++) {
        for (let dx = 0; dx < b.w; dx++) {
          state.buildingTiles.delete((b.y + dy) * state.width + (b.x + dx));
        }
      }
      if (prod?.isRoad === true) state.roadGrid[b.y * state.width + b.x] = 0;
      if (prod?.isHousing === true && prod.housingCapacity !== undefined) {
        const rs = entity.id !== undefined ? state.buildingState.get(entity.id) : undefined;
        p.popCap = Math.max(0, p.popCap - effectiveHousingCapacity(prod, rs?.level ?? 1));
      }
      if (prod?.isGate === true) p.gateTiles.delete(b.y * state.width + b.x);
      if (prod?.isWall === true) p.wallTiles.delete(b.y * state.width + b.x);
      if (prod?.isKeep === true) p.keepPosition = null;
      releaseWorkersAt(state, b.x, b.y, b.w, b.h);
      if (entity.id !== undefined) dropBuildingState(state, entity.id);
      state.buildingWorld.despawn(entity);
      state.connectivityDirty = true;
      break;
    }
  }

  private _hasFirebreak(ax: number, ay: number, bx: number, by: number, stoneTiles: ReadonlySet<number>): boolean {
    const state = this.state;
    const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    if (steps <= 1) return false;
    for (let i = 1; i < steps; i++) {
      const tx = Math.round(ax + ((bx - ax) * i) / steps);
      const ty = Math.round(ay + ((by - ay) * i) / steps);
      const idx = ty * state.width + tx;
      if (state.roadGrid[idx] === 1) return true;
      if (stoneTiles.has(idx)) return true;
    }
    return false;
  }

  private _nearbyWoodenCount(
    cx: number,
    cy: number,
    selfId: number,
    range: number,
    woodenPositions: ReadonlyArray<{ id: number; cx: number; cy: number }>,
  ): number {
    let count = 0;
    for (const w of woodenPositions) {
      if (w.id === selfId) continue;
      if (Math.abs(cx - w.cx) + Math.abs(cy - w.cy) <= range) count++;
    }
    return count;
  }

  private _hasWellNear(wellCentres: ReadonlyArray<{ x: number; y: number }>, cx: number, cy: number): boolean {
    for (const w of wellCentres) {
      if (coversRect("well", w.x, w.y, cx, cy)) return true;
    }
    return false;
  }
}

export function dropBuildingState(state: SimState, id: number): void {
  state.buildingState.delete(id);
  for (const p of state.players) p.fireState.delete(id);
}

export const FIRE_WOODEN_TYPES: ReadonlySet<string> = WOODEN_TYPES;
export const FIRE_BURN_TICKS = BURN_TICKS;

export function igniteBuildingById(state: SimState, p: PlayerState, id: number, type: string): boolean {
  let fs = p.fireState.get(id);
  if (fs === undefined) {
    fs = { burning: false, burnTicksLeft: 0, destroyed: false };
    p.fireState.set(id, fs);
  }
  if (fs.burning || fs.destroyed) return false;
  fs.burning = true;
  fs.burnTicksLeft = scaleTicks(BURN_TICKS, state.ticksPerDay);
  pushEvent(state, `Day ${state.day + 1}: raiders set a ${type} ablaze!`);
  return true;
}

export function countActiveFires(state: SimState): number {
  let count = 0;
  for (const p of state.players) {
    for (const [, fs] of p.fireState) {
      if (fs.burning) count++;
    }
  }
  return count;
}
