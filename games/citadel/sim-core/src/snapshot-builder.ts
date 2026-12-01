import type { DayClockSystem } from "./systems/day-clock";
import type { BuildingSnapshot, VillagerSnapshot, RenderSnapshot } from "./snapshot/index";
import { jobForBuildingType, JOB_IDLE } from "./entities/building";
import type { GoodType } from "./entities/building";
import { isTravellingFsm } from "./entities/villager";
import type { SimState } from "./sim-state";
import { localPlayer, playerById, totalGoods } from "./sim-state";
import { villagerPos } from "./systems/villager-system";
import { countActiveFires } from "./systems/fire-system";
import { SERVICE_BONUS_BAND } from "./systems/production";
import { getSeason } from "./world/seasons";
import { actsAsKeepAnchor } from "./systems/placement";

export function getBuildings(state: SimState): readonly BuildingSnapshot[] {
  const occByBuilding = new Map<number, number>();
  for (const entity of state.villagerWorld.query("villager")) {
    const v = entity.villager;
    if (isTravellingFsm(v.fsm)) continue;
    const at = v.fsm === "work" ? { x: v.workX, y: v.workY } : { x: v.homeX, y: v.homeY };
    const bid = state.buildingTiles.get(at.y * state.width + at.x);
    if (bid === undefined) continue;
    occByBuilding.set(bid, (occByBuilding.get(bid) ?? 0) + 1);
  }

  const result: BuildingSnapshot[] = [];
  for (const entity of state.buildingWorld.query("building")) {
    const b = entity.building;
    const rs = entity.id !== undefined ? state.buildingState.get(entity.id) : undefined;
    const owner = playerById(state, b.ownerId);
    const fs = entity.id !== undefined ? owner?.fireState.get(entity.id) : undefined;
    result.push({
      type: b.type,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      ownerId: b.ownerId,
      connected: rs?.connected ?? false,
      outputBuffer: rs?.outputBuffer ?? 0,
      workerCount: rs?.workerCount ?? 0,
      occupancy: entity.id !== undefined ? (occByBuilding.get(entity.id) ?? 0) : 0,
      onFire: fs?.burning ?? false,
      burning: fs?.burning ?? false,
      level: rs?.level ?? 1,
      lacksFaith: rs?.lacksFaith ?? true,
      lacksSafety: rs?.lacksSafety ?? true,
      lacksGoods: rs?.lacksGoods ?? true,
      mood: rs?.mood ?? 40,
      wellServed: (rs?.serviceEma ?? 0) > SERVICE_BONUS_BAND && (rs?.workerCount ?? 0) > 0,
    });
  }
  return result;
}

export function getVillagers(state: SimState): readonly VillagerSnapshot[] {
  const idToType = new Map<number, string>();
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.id === undefined) continue;
    idToType.set(entity.id, entity.building.type);
  }
  const result: VillagerSnapshot[] = [];
  for (const entity of state.villagerWorld.query("villager")) {
    const v = entity.villager;
    const pos = villagerPos(v);
    const workBid = v.fsm === "idle" ? undefined : state.buildingTiles.get(v.workY * state.width + v.workX);
    const workType = workBid === undefined ? undefined : idToType.get(workBid);
    const job = workType === undefined ? JOB_IDLE : jobForBuildingType(workType);
    const homeBid = state.buildingTiles.get(v.homeY * state.width + v.homeX);
    const mood = (homeBid !== undefined ? state.buildingState.get(homeBid)?.mood : undefined) ?? 40;
    result.push({ id: v.id, x: pos.x, y: pos.y, fsm: v.fsm, carryGood: v.carryGood, job, mood });
  }
  return result;
}

export function getSnapshot(state: SimState, dayClock: DayClockSystem, multiplayer: boolean, tick = 0): RenderSnapshot {
  const lp = localPlayer(state);
  const stock: Record<string, number> = {};
  for (const k of Object.keys(lp.stockpiles) as GoodType[]) stock[k] = lp.stockpiles[k];
  let keepPresent = false;
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.ownerId === lp.id && actsAsKeepAnchor(entity.building.type, multiplayer)) {
      keepPresent = true;
      break;
    }
  }
  const nextRaidDay = lp.nextRaidTick < 0 ? -1 : Math.floor(lp.nextRaidTick / state.ticksPerDay);
  const buildings = getBuildings(state);
  let ownedHouses = 0;
  let coveredHouses = 0;
  for (const b of buildings) {
    if (b.type !== "house" || b.ownerId !== lp.id) continue;
    ownedHouses++;
    if (!b.lacksFaith && !b.lacksSafety && !b.lacksGoods) coveredHouses++;
  }
  const allHomesCovered = ownedHouses > 0 && coveredHouses === ownedHouses;
  return {
    tick,
    localPlayerId: lp.id,
    isHost: true,
    day: dayClock.day,
    season: getSeason(dayClock.day, state.daysPerYear),
    speed: 1,
    paused: false,
    buildings,
    villagers: getVillagers(state),
    stockpiles: stock,
    population: lp.population,
    popCap: lp.popCap,
    foodSurplus: lp.foodSurplus,
    gameOver: lp.gameOver,
    recentEvents: [...state.events],
    eventsSeq: state.eventsSeq,
    happiness: lp.happiness,
    faithCoverage: lp.faithCoverage,
    safetyCoverage: lp.safetyCoverage,
    goodsCoverage: lp.goodsCoverage,
    activeDecrees: [...lp.activeDecrees],
    traderPresent: lp.traderPresent,
    traderOffers: [...lp.traderOffers],
    raiders: lp.raiders.map((r) => ({ id: r.id, x: r.x, y: r.y, strength: r.strength })),
    armies: state.armies.map((a) => ({
      id: a.id,
      x: a.x,
      y: a.y,
      strength: a.strength,
      attackerId: a.attackerId,
      targetPlayerId: a.targetPlayerId,
    })),
    threatLevel: lp.threatLevel,
    nextRaidDay,
    defensiveStrength: lp.defensiveStrength,
    keepPresent,
    keepSacked: lp.keepSacked,
    sickVillagers: lp.sickVillagers,
    outbreakActive: lp.outbreakActive,
    activeFires: countActiveFires(state),
    tier: lp.tier,
    peakTier: lp.peakTier,
    reliefReserve: totalGoods(lp.reliefReserve),
    allHomesCovered,
  };
}
