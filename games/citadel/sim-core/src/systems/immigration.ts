import type { System, SimContext } from "@engine/core";
import { getProductionDef } from "../entities/building";
import type { VillagerComponent } from "../entities/villager";
import type { SimState, PlayerState } from "../sim-state";
import { pushEvent, removeOneVillager } from "../sim-state";
import type { Rng } from "@engine/core";

const TITHE_SIPHON_RATE = 0.1;

const SERVICE_ARRIVAL_WEIGHT = 0.1;

const IMMIGRATION_TRICKLE_DAYS = 8;

const TRICKLE_STARVE_GRACE_DAYS = 6;

export function shouldTrickleImmigrant(args: {
  hasCapacity: boolean;
  unstaffedBuildings: number;
  fed: boolean;
  surplusEligible: boolean;
  daysSinceStarveDepart: number;
  daysSinceLastTrickle: number;
}): boolean {
  return (
    args.hasCapacity &&
    args.unstaffedBuildings > 0 &&
    args.fed &&
    !args.surplusEligible &&
    args.daysSinceStarveDepart >= TRICKLE_STARVE_GRACE_DAYS &&
    args.daysSinceLastTrickle >= IMMIGRATION_TRICKLE_DAYS
  );
}

export function arrivalFactor(happiness: number, townService: number): number {
  const h = Math.max(0, Math.min(100, happiness)) / 100;
  const s = Math.max(0, Math.min(1, townService));
  return 0.7 + h * (0.3 - SERVICE_ARRIVAL_WEIGHT) + s * SERVICE_ARRIVAL_WEIGHT;
}

export class ImmigrationSystem implements System {
  private readonly state: SimState;

  readonly name = "ImmigrationSystem";

  private lastDay = -1;
  private readonly hadPopulation = new Set<number>();
  private readonly tithedOnce = new Set<number>();
  private readonly foundingAnchorDay = new Map<number, number>();
  private readonly lastTrickleDay = new Map<number, number>();
  private readonly lastStarveDepartDay = new Map<number, number>();
  private readonly rng: Rng;
  private readonly cozy: boolean;

  constructor(state: SimState, opts: { cozy?: boolean } = {}) {
    this.state = state;

    this.rng = state.rng.fork("immigration");
    this.cozy = opts.cozy ?? true;
  }

  run(ctx: SimContext): void {
    const state = this.state;
    if (state.day === this.lastDay) return;
    const firstDay = this.lastDay === -1;
    this.lastDay = state.day;

    for (const p of state.players) {
      if (!this.foundingAnchorDay.has(p.id) && this.hasFoundableBuilding(p)) {
        this.foundingAnchorDay.set(p.id, state.day);
      }
    }

    if (firstDay) {
      for (const p of state.players) p.lastDayBreadStart = p.stockpiles.bread;
      return;
    }

    for (const p of state.players) this._runDayFor(p);

    void ctx;
  }

  private hasFoundableBuilding(p: PlayerState): boolean {
    const state = this.state;
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const id = entity.id;
      if (id === undefined) continue;
      const rs = state.buildingState.get(id);
      if (rs === undefined || !rs.connected) continue;
      const def = getProductionDef(entity.building.type);
      if (def === undefined || def.workerSlots <= 0) continue;
      if (rs.workerCount === 0) return true;
    }
    return false;
  }

  private _runDayFor(p: PlayerState): void {
    const state = this.state;

    if (!this.cozy) {
      let siphonedAny = false;
      const take = Math.floor(p.stockpiles.bread * TITHE_SIPHON_RATE);
      if (take > 0) {
        p.stockpiles.bread -= take;
        p.reliefReserve.bread += take;
        siphonedAny = true;
      }
      if (siphonedAny && !this.tithedOnce.has(p.id)) {
        this.tithedOnce.add(p.id);
        pushEvent(state, `Day ${state.day}: the tithe fills the relief reserve.`);
      }
    }

    const breadNow = p.stockpiles.bread;

    const consumption = p.population;
    const actualConsumption = !this.cozy && breadNow < consumption ? Math.floor(consumption * 0.75) : consumption;
    let afterConsumption = breadNow - actualConsumption;

    let cushioned = 0;
    if (afterConsumption < 0 && p.reliefReserve.bread > 0) {
      const shortfall = -afterConsumption;
      cushioned = Math.min(shortfall, p.reliefReserve.bread);
      p.reliefReserve.bread -= cushioned;
      afterConsumption += cushioned;
      if (cushioned > 0) {
        pushEvent(state, `Day ${state.day}: relief reserve fed ${cushioned} bread to the hungry.`);
      }
    }

    if (afterConsumption >= 0) {
      p.stockpiles.bread = afterConsumption;
    } else {
      p.stockpiles.bread = 0;
    }
    const rawSurplus = breadNow - p.lastDayBreadStart - actualConsumption;
    p.foodSurplus = cushioned > 0 && afterConsumption >= 0 ? Math.max(0, rawSurplus + cushioned) : rawSurplus;

    let unstaffedBuildings = 0;
    let serviceSum = 0;
    let serviceCount = 0;
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const id = entity.id;
      if (id === undefined) continue;
      const rs = state.buildingState.get(id);
      if (rs === undefined || !rs.connected) continue;
      const def = getProductionDef(entity.building.type);
      if (def === undefined || def.workerSlots <= 0) continue;
      if (rs.workerCount === 0) unstaffedBuildings++;
      if (rs.workerCount > 0 && def.outputPerCycle > 0) {
        serviceSum += rs.serviceEma ?? 0;
        serviceCount++;
      }
    }
    const townService = serviceCount > 0 ? serviceSum / serviceCount : 1;

    const anchorDay = this.foundingAnchorDay.get(p.id) ?? state.day;
    const daysSinceStart = state.day - anchorDay;
    const foundingWindow = daysSinceStart <= Math.floor(state.daysPerYear / 4) + 2;
    const bootstrapping = p.population === 0;
    const needsFounder =
      foundingWindow && unstaffedBuildings > 0 && p.population < p.popCap && (bootstrapping || p.stockpiles.bread > 0);

    const fed = p.foodSurplus >= 0;
    const healthyBuffer = p.stockpiles.bread >= p.population;
    const surplusEligible = p.population < p.popCap && fed && (p.foodSurplus > 0 || healthyBuffer);

    if (needsFounder) {
      this.spawnVillager(p);
      p.stockpiles.bread += 5;
      p.hungerDays = 0;
    } else if (surplusEligible) {
      const happinessFactor = arrivalFactor(p.happiness, townService);
      const immigrationRoll = this.rng.nextFloat();
      if (immigrationRoll < happinessFactor) {
        this.spawnVillager(p);
      }
      p.hungerDays = 0;
    } else if (p.foodSurplus < 0) {
      p.hungerDays++;
      if (p.hungerDays >= 3) {
        if (removeOneVillager(state, p, { preferRedundant: true })) {
          this.lastStarveDepartDay.set(p.id, state.day);
          pushEvent(
            state,
            this.cozy
              ? `Day ${state.day}: a villager left to find food (pop ${p.population}) — the larder is bare.`
              : `Day ${state.day}: a villager starved (pop ${p.population}).`,
          );
        }
        p.hungerDays = 0;
      }
    } else if (p.stockpiles.bread === 0 && p.foodSurplus === 0) {
      // Persistent empty bread is still hunger — don't reset the counter.
    } else {
      p.hungerDays = 0;
    }

    if (!foundingWindow) {
      const daysSinceStarveDepart = state.day - (this.lastStarveDepartDay.get(p.id) ?? -Infinity);
      const daysSinceLastTrickle = state.day - (this.lastTrickleDay.get(p.id) ?? -Infinity);
      if (
        shouldTrickleImmigrant({
          hasCapacity: p.population < p.popCap,
          unstaffedBuildings,
          fed,
          surplusEligible,
          daysSinceStarveDepart,
          daysSinceLastTrickle,
        })
      ) {
        this.spawnVillager(p);
        this.lastTrickleDay.set(p.id, state.day);
        p.stockpiles.bread += 5;
        p.hungerDays = 0;
      }
    }

    if (p.happiness < 30 && p.population > 0) {
      const departRoll = this.rng.nextFloat();
      if (departRoll < 0.2) {
        if (removeOneVillager(state, p)) {
          pushEvent(state, `Day ${state.day}: a villager left (low morale, pop ${p.population}).`);
        }
      }
    }

    p.lastDayBreadStart = p.stockpiles.bread;

    if (p.population > 0) this.hadPopulation.add(p.id);

    if (this.hadPopulation.has(p.id) && p.population === 0 && !p.gameOver) {
      p.gameOver = true;
      pushEvent(state, `Day ${state.day}: the town has died out.`);
    }
  }

  private spawnVillager(p: PlayerState): void {
    const state = this.state;
    this.rng.nextU32();
    const home = this.firstHousing(p);
    const id = state.nextVillagerId++;
    const v: VillagerComponent = {
      id,
      ownerId: p.id,
      homeX: home.x,
      homeY: home.y,
      workX: home.x,
      workY: home.y,
      storeX: home.x,
      storeY: home.y,
      fsm: "idle",
      pathX: [],
      pathY: [],
      pathStep: 0,
      carryGood: null,
      carryAmount: 0,
      ticksAtWork: 0,
    };
    state.villagerWorld.spawn({ villager: v });
    p.population++;
    pushEvent(state, `Day ${state.day}: an immigrant arrived (pop ${p.population}).`);
  }

  private firstHousing(p: PlayerState): { x: number; y: number } {
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      const def = getProductionDef(entity.building.type);
      if (def?.isHousing === true) {
        const b = entity.building;
        return { x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) };
      }
    }
    return { x: Math.floor(this.state.width / 2), y: Math.floor(this.state.height / 2) };
  }
}
