import type { System, SimContext } from "@engine/core";
import {
  getProductionDef,
  effectiveOutputPerCycle,
  effectiveTicksPerCycle,
  SERVICE_RADII,
  manhattanDist,
} from "../entities/building";
import type { SimState, PlayerState } from "../sim-state";
import { getSeason, grainMultiplier } from "../world/seasons";

const OUTPUT_BUFFER_CYCLES = 5;

export function outputBufferCap(perCycle: number): number {
  return Math.max(1, perCycle) * OUTPUT_BUFFER_CYCLES;
}

const BUFFER_THROTTLE_KNEE = 0.6;

export function bufferThrottleFactor(buffer: number, cap: number): number {
  if (cap <= 0) return 1;
  const fill = Math.max(0, Math.min(1, buffer / cap));
  if (fill <= BUFFER_THROTTLE_KNEE) return 1;
  const t = (fill - BUFFER_THROTTLE_KNEE) / (1 - BUFFER_THROTTLE_KNEE);
  return 1 - (1 - PRODUCTIVITY_FLOOR) * t;
}

const SERVICE_EMA_ALPHA = 0.15;

export const SERVICE_BONUS_BAND = 0.75;

export const PRODUCTIVITY_BONUS_CEIL = 1.25;

export function updateServiceEma(prevEma: number, fill: number): number {
  const observed = 1 - Math.max(0, Math.min(1, fill));
  return prevEma + SERVICE_EMA_ALPHA * (observed - prevEma);
}

export function bufferServiceFactor(buffer: number, cap: number, serviceEma: number): number {
  if (cap <= 0) return 1;
  const fill = Math.max(0, Math.min(1, buffer / cap));
  if (fill > BUFFER_THROTTLE_KNEE) return bufferThrottleFactor(buffer, cap);
  const ema = Math.max(0, Math.min(1, serviceEma));
  if (ema <= SERVICE_BONUS_BAND) return 1;
  const t = (ema - SERVICE_BONUS_BAND) / (1 - SERVICE_BONUS_BAND);
  return 1 + (PRODUCTIVITY_BONUS_CEIL - 1) * t;
}

const PRODUCTIVITY_FLOOR = 0.6;

export function productivityFactor(h: number): number {
  const t = Math.max(0, Math.min(100, h)) / 100;
  return PRODUCTIVITY_FLOOR + (1 - PRODUCTIVITY_FLOOR) * t;
}

const TOWN_HALL_OUTPUT_LIFT = 1.2;

export class ProductionSystem implements System {
  private readonly state: SimState;

  readonly name = "ProductionSystem";

  constructor(state: SimState) {
    this.state = state;
  }

  run(ctx: SimContext): void {
    const state = this.state;

    const tileToBuildingId = new Map<number, number>();
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.id === undefined) continue;
      const b = entity.building;
      for (let dy = 0; dy < b.h; dy++) {
        for (let dx = 0; dx < b.w; dx++) {
          const tx = b.x + dx;
          const ty = b.y + dy;
          if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) continue;
          tileToBuildingId.set(ty * state.width + tx, entity.id);
        }
      }
    }

    const workplaceHomeMood = new Map<number, number>();
    for (const v of state.villagerWorld.query("villager")) {
      const homeId = tileToBuildingId.get(v.villager.homeY * state.width + v.villager.homeX);
      const home = homeId !== undefined ? state.buildingState.get(homeId) : undefined;
      const mood = home?.mood;
      if (mood === undefined) continue;
      workplaceHomeMood.set(this.tileKey(v.villager.workX, v.villager.workY), mood);
    }

    for (const p of state.players) {
      const townHalls = this.townHallPoints(p);

      for (const entity of state.buildingWorld.query("building")) {
        if (entity.building.ownerId !== p.id) continue;
        const id = entity.id;
        if (id === undefined) continue;
        const rs = state.buildingState.get(id);
        if (rs === undefined) continue;
        const def = getProductionDef(entity.building.type);
        if (def === undefined) continue;
        if (def.workerSlots <= 0) continue;

        if (rs.workerCount <= 0) continue;

        if (rs.suppressed === true) continue;

        if (!rs.connected) continue;

        let outputFactor = 1;
        let bufferCap = Infinity;
        let bufferFill = 0;
        if (def.outputGood !== undefined && def.outputPerCycle > 0) {
          bufferCap = outputBufferCap(effectiveOutputPerCycle(def, rs.level));
          if (rs.outputBuffer >= bufferCap) continue;
          bufferFill = rs.outputBuffer / bufferCap;
          outputFactor = bufferServiceFactor(rs.outputBuffer, bufferCap, rs.serviceEma ?? 0);
        }

        if (ctx.tick - rs.productionTick < effectiveTicksPerCycle(def, state.ticksPerDay)) continue;
        rs.productionTick = ctx.tick;

        if (def.inputGood !== undefined && def.inputPerCycle > 0) {
          if (p.stockpiles[def.inputGood] < def.inputPerCycle) continue;
          p.stockpiles[def.inputGood] -= def.inputPerCycle;
        }

        if (def.outputGood === undefined || def.outputPerCycle <= 0) continue;

        const b = entity.building;
        const cx = b.x + Math.floor(b.w / 2);
        const cy = b.y + Math.floor(b.h / 2);

        let scaled = effectiveOutputPerCycle(def, rs.level);
        if (def.outputGood === "grain") {
          scaled = Math.floor(scaled * grainMultiplier(getSeason(state.day, state.daysPerYear)));
        }
        if (scaled <= 0) continue;

        if (townHalls.some((t) => manhattanDist(cx, cy, t.cx, t.cy) <= t.radius)) {
          scaled = Math.floor(scaled * TOWN_HALL_OUTPUT_LIFT);
        }

        const localHappiness = workplaceHomeMood.get(this.tileKey(cx, cy)) ?? p.happiness;
        scaled = Math.max(1, Math.floor(scaled * productivityFactor(localHappiness)));

        scaled *= outputFactor;

        const carried = scaled + (rs.outputRemainder ?? 0);
        let amount = Math.floor(carried);
        rs.outputRemainder = carried - amount;
        if (amount < 1) {
          amount = 1;
          rs.outputRemainder = 0;
        }
        if (amount > bufferCap - rs.outputBuffer) {
          amount = bufferCap - rs.outputBuffer;
          rs.outputRemainder = 0;
        }

        rs.serviceEma = updateServiceEma(rs.serviceEma ?? 0, bufferFill);

        rs.outputBuffer += amount;
      }
    }
  }

  private tileKey(tx: number, ty: number): number {
    return ty * this.state.width + tx;
  }

  private townHallPoints(p: PlayerState): Array<{ cx: number; cy: number; radius: number }> {
    const points: Array<{ cx: number; cy: number; radius: number }> = [];
    const radius = SERVICE_RADII["town-hall"] ?? 0;
    for (const entity of this.state.buildingWorld.query("building")) {
      const b = entity.building;
      if (b.ownerId !== p.id || b.type !== "town-hall") continue;
      points.push({
        cx: b.x + Math.floor(b.w / 2),
        cy: b.y + Math.floor(b.h / 2),
        radius,
      });
    }
    return points;
  }
}
