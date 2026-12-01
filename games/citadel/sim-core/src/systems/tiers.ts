import type { System, SimContext } from "@engine/core";
import type { SimState } from "../sim-state";
import { pushEvent } from "../sim-state";
import { getProductionDef } from "../entities/building";

export type SettlementTier = "Hamlet" | "Village" | "Town" | "Citadel" | "Fortress-City";

export const TIER_ORDER: readonly SettlementTier[] = ["Hamlet", "Village", "Town", "Citadel", "Fortress-City"];

export const TIER_LOCK: Readonly<Record<string, SettlementTier>> = {
  keep: "Town",
  garrison: "Town",
  tower: "Village",
  wall: "Village",
  gate: "Village",
  sawmill: "Village",
  smith: "Village",
  quarry: "Village",
  mine: "Village",
};

export interface TierGateThreshold {
  readonly minPop: number;
  readonly minBuildings: number;
  readonly minDefenseForBuildings: number;
  readonly minPopForBuildings: number;
}

export const TIER_THRESHOLDS: Readonly<Partial<Record<SettlementTier, TierGateThreshold>>> = {
  Village: { minPop: 8, minBuildings: 8, minDefenseForBuildings: 0, minPopForBuildings: 5 },
  Town: { minPop: 20, minBuildings: 15, minDefenseForBuildings: 0, minPopForBuildings: 10 },
  Citadel: { minPop: 40, minBuildings: 25, minDefenseForBuildings: 20, minPopForBuildings: 20 },
  "Fortress-City": { minPop: 60, minBuildings: 40, minDefenseForBuildings: 50, minPopForBuildings: 35 },
};

export function computeTier(population: number, nonRoadBuildingCount: number, defenseStrength: number): SettlementTier {
  let tier: SettlementTier = "Hamlet";
  for (const candidate of TIER_ORDER) {
    const threshold = TIER_THRESHOLDS[candidate];
    if (threshold === undefined) continue;
    const popPath = population >= threshold.minPop;
    const buildingPath =
      nonRoadBuildingCount >= threshold.minBuildings &&
      defenseStrength >= threshold.minDefenseForBuildings &&
      population >= threshold.minPopForBuildings;
    if (popPath || buildingPath) tier = candidate;
  }
  return tier;
}

export function tierAtLeast(candidate: SettlementTier, minimum: SettlementTier): boolean {
  return TIER_ORDER.indexOf(candidate) >= TIER_ORDER.indexOf(minimum);
}

export function unlockTier(p: { tier: SettlementTier; peakTier: SettlementTier }): SettlementTier {
  return TIER_ORDER.indexOf(p.peakTier) >= TIER_ORDER.indexOf(p.tier) ? p.peakTier : p.tier;
}

export function countsTowardTier(buildingType: string): boolean {
  const prod = getProductionDef(buildingType);
  return prod?.isRoad !== true && prod?.isWall !== true && prod?.isGate !== true;
}

export function countNonRoadBuildings(state: SimState, playerId: number): number {
  let count = 0;
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.ownerId !== playerId) continue;
    if (countsTowardTier(entity.building.type)) count++;
  }
  return count;
}

export class TierSystem implements System {
  private readonly state: SimState;

  readonly name = "TierSystem";
  private lastCheckedDay = -1;

  constructor(state: SimState) {
    this.state = state;
  }

  run(ctx: SimContext): void {
    const dayTick = ctx.tick % this.state.ticksPerDay;
    if (dayTick !== 0) return;
    const day = this.state.day;
    if (day === this.lastCheckedDay) return;
    this.lastCheckedDay = day;

    for (const p of this.state.players) {
      const settlementBuildingCount = countNonRoadBuildings(this.state, p.id);
      const newTier = computeTier(p.population, settlementBuildingCount, p.defensiveStrength);

      if (newTier !== p.tier) {
        const old = p.tier;
        const rose = TIER_ORDER.indexOf(newTier) > TIER_ORDER.indexOf(old);
        p.tier = newTier;
        if (TIER_ORDER.indexOf(newTier) > TIER_ORDER.indexOf(p.peakTier)) p.peakTier = newTier;
        pushEvent(
          this.state,
          rose
            ? `Day ${day}: Your settlement has risen from ${old} to ${newTier}! Hail, ${newTier}!`
            : `Day ${day}: Your settlement has fallen from ${old} to ${newTier}.`,
        );
      }
    }
  }
}
