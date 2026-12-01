import type { System, SimContext } from "@engine/core";
import type { SimState, PlayerState } from "../sim-state";
import { pushEvent, removeOneVillager } from "../sim-state";
import { getProductionDef, SERVICE_RADII, coversRect } from "../entities/building";
import { countNonRoadBuildings } from "./tiers";
import type { Rng } from "@engine/core";
import { createRng } from "@engine/core";

export class DiseaseSystem implements System {
  private readonly state: SimState;

  readonly name = "DiseaseSystem";

  private lastDay = -1;
  private readonly baseRng: Rng;
  private readonly rivalBase: Rng;
  private readonly perPlayerRng = new Map<number, Rng>();

  private readonly cozy: boolean;

  private readonly deferUntilBuildings: number;

  constructor(state: SimState, opts: { cozy?: boolean; deferUntilBuildings?: number } = {}) {
    this.state = state;

    this.cozy = opts.cozy ?? true;
    this.deferUntilBuildings = opts.deferUntilBuildings ?? 0;
    this.baseRng = state.rng.fork("disease");
    this.rivalBase = createRng(state.rng.snapshot().seed).fork("disease-rivals");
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
    if (this.state.day === this.lastDay) return;
    this.lastDay = this.state.day;
    for (const p of this.state.players) this._runDay(p);
    void ctx;
  }

  private _runDay(p: PlayerState): void {
    const state = this.state;
    if (p.population === 0) return;

    const houseCount = this._countHouses(p);
    const crowding = p.population / Math.max(1, houseCount);
    const healerNear = this._hasHealerNear(p);

    if (!p.outbreakActive) {
      if (this.deferUntilBuildings > 0 && countNonRoadBuildings(state, p.id) < this.deferUntilBuildings) {
        return;
      }
      let onsetChance = Math.max(0, (crowding - 1) * 0.12);
      if (p.happiness < 40) {
        const unhappyFactor = 1 + (40 - p.happiness) / 40;
        onsetChance *= unhappyFactor;
      }
      onsetChance = Math.min(0.5, onsetChance);
      if (healerNear) onsetChance *= 0.25;
      const coveredFraction = this._wellCoveredHomeFraction(p);
      onsetChance *= 1 - 0.5 * coveredFraction;

      if (this.rngFor(p).nextFloat() < onsetChance) {
        p.outbreakActive = true;
        p.sickVillagers = Math.max(1, Math.floor(p.population * 0.25));
        pushEvent(
          state,
          this.cozy
            ? `Day ${state.day}: ${p.sickVillagers} villager(s) are under the weather.` +
                (healerNear ? " The healer is tending the sick." : "")
            : `Day ${state.day}: disease outbreak! ${p.sickVillagers} villagers sick.` +
                (healerNear ? " A healer is nearby." : ""),
        );
      }
    } else {
      const spreadChance = Math.min(0.5, (crowding - 1) * 0.1);
      if (this.rngFor(p).nextFloat() < (healerNear ? spreadChance * 0.3 : spreadChance)) {
        const newSick = Math.ceil(p.population * 0.1);
        p.sickVillagers = Math.min(p.population, p.sickVillagers + newSick);
      }

      if (!this.cozy) {
        const deathRate = healerNear ? 0.05 : 0.2;
        const rawDeaths = Math.floor(p.sickVillagers * deathRate);
        const deaths = healerNear || crowding <= 2 ? rawDeaths : Math.max(1, rawDeaths);
        if (deaths > 0 && p.population > 0) {
          const actualDeaths = Math.min(deaths, p.population);
          for (let i = 0; i < actualDeaths; i++) {
            if (!removeOneVillager(this.state, p)) break;
          }
          p.sickVillagers = Math.max(0, p.sickVillagers - actualDeaths);
          pushEvent(state, `Day ${state.day}: ${actualDeaths} villager(s) died from disease (pop ${p.population}).`);
        }

        const recoveryChance = healerNear ? 0.3 : 0.1;
        if (this.rngFor(p).nextFloat() < recoveryChance) {
          p.sickVillagers = Math.max(0, p.sickVillagers - Math.ceil(p.sickVillagers * 0.4));
        }
      } else {
        p.happiness = Math.max(0, p.happiness - 1);

        const recoveryChance = healerNear ? 0.3 : 0.1;
        if (this.rngFor(p).nextFloat() < recoveryChance) {
          p.sickVillagers = Math.max(0, p.sickVillagers - Math.ceil(p.sickVillagers * 0.4));
        }
        const guaranteedFloor = Math.max(1, Math.ceil(p.sickVillagers * 0.05));
        p.sickVillagers = Math.max(0, p.sickVillagers - guaranteedFloor);
      }

      if (p.sickVillagers <= 0) {
        p.outbreakActive = false;
        p.sickVillagers = 0;
        pushEvent(
          state,
          this.cozy
            ? healerNear
              ? `Day ${state.day}: the town is back on its feet — thank the healer.`
              : `Day ${state.day}: the town is back on its feet.`
            : `Day ${state.day}: disease outbreak ended.` + (healerNear ? " The healer helped." : ""),
        );
      }
    }
  }

  private _countHouses(p: PlayerState): number {
    let count = 0;
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const def = getProductionDef(entity.building.type);
      if (def?.isHousing === true) count++;
    }
    return count;
  }

  private _wellCoveredHomeFraction(p: PlayerState): number {
    const wells: Array<{ x: number; y: number }> = [];
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      if (entity.building.type !== "well") continue;
      const b = entity.building;
      wells.push({ x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) });
    }
    if (wells.length === 0) return 0;

    let total = 0;
    let covered = 0;
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const def = getProductionDef(entity.building.type);
      if (def?.isHousing !== true) continue;
      total++;
      const b = entity.building;
      const cx = b.x + Math.floor(b.w / 2);
      const cy = b.y + Math.floor(b.h / 2);
      if (wells.some((w) => coversRect("well", w.x, w.y, cx, cy))) covered++;
    }
    return total === 0 ? 0 : covered / total;
  }

  private _hasHealerNear(p: PlayerState): boolean {
    const healerRadius = SERVICE_RADII["healer"] ?? 8;
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      if (entity.building.type !== "healer") continue;
      const b = entity.building;
      const hx = b.x + Math.floor(b.w / 2);
      const hy = b.y + Math.floor(b.h / 2);
      for (const he of this.state.buildingWorld.query("building")) {
        if (he.building.ownerId !== p.id) continue;
        const def = getProductionDef(he.building.type);
        if (def?.isHousing !== true) continue;
        const hb = he.building;
        const cx = hb.x + Math.floor(hb.w / 2);
        const cy = hb.y + Math.floor(hb.h / 2);
        if (Math.abs(cx - hx) + Math.abs(cy - hy) <= healerRadius) return true;
      }
    }
    return false;
  }
}
