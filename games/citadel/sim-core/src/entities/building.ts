import type { EngineEntity } from "@engine/core";
import { scaleTicks } from "../pacing";

export type GoodType = "grain" | "flour" | "bread" | "wood" | "stone" | "planks" | "tools";

export type TerrainReq = "forest" | "stone";

export interface BuildingRuntimeState {
  outputBuffer: number;
  workerCount: number;
  connected: boolean;
  productionTick: number;
  level: number;
  lacksFaith?: boolean;
  lacksSafety?: boolean;
  lacksGoods?: boolean;
  mood?: number;
  suppressed?: boolean;
  serviceEma?: number;
  outputRemainder?: number;
}

export interface BuildingComponent {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly ownerId: number;
}

export interface BuildingEntity extends EngineEntity {
  building: BuildingComponent;
}

export interface BuildingDef {
  readonly w: number;
  readonly h: number;
}

const BUILDING_DEFS: Readonly<Record<string, BuildingDef>> = {
  house: { w: 2, h: 2 },
  farm: { w: 3, h: 3 },
  mill: { w: 2, h: 2 },
  bakery: { w: 2, h: 2 },
  woodcutter: { w: 2, h: 2 },
  storehouse: { w: 3, h: 2 },
  road: { w: 1, h: 1 },
  bridge: { w: 1, h: 1 },
  chapel: { w: 2, h: 2 },
  market: { w: 2, h: 2 },
  watchpost: { w: 2, h: 2 },
  tradingpost: { w: 3, h: 2 },
  quarry: { w: 2, h: 2 },
  sawmill: { w: 2, h: 2 },
  smith: { w: 2, h: 2 },
  mine: { w: 2, h: 2 },
  wall: { w: 1, h: 1 },
  gate: { w: 1, h: 1 },
  tower: { w: 2, h: 2 },
  garrison: { w: 3, h: 2 },
  keep: { w: 3, h: 3 },
  "town-hall": { w: 3, h: 3 },
  "public-square": { w: 2, h: 2 },
  well: { w: 1, h: 1 },
  healer: { w: 2, h: 2 },
};

export const SERVICE_RADII: Readonly<Record<string, number>> = {
  chapel: 8,
  watchpost: 8,
  market: 8,
  tower: 6,
  garrison: 8,
  keep: 10,
  "town-hall": 10,
  "public-square": 8,
  healer: 8,
};

export const SERVICE_RECTS: Readonly<Record<string, { w: number; h: number }>> = {
  well: { w: 8, h: 6 },
};

export function coversRect(type: string, cx: number, cy: number, px: number, py: number): boolean {
  const rect = SERVICE_RECTS[type];
  if (rect === undefined) return false;
  const x0 = cx - Math.floor(rect.w / 2);
  const x1 = cx + Math.ceil(rect.w / 2) - 1;
  const y0 = cy - Math.floor(rect.h / 2);
  const y1 = cy + Math.ceil(rect.h / 2) - 1;
  return px >= x0 && px <= x1 && py >= y0 && py <= y1;
}

export function getBuildingDef(type: string): BuildingDef | undefined {
  return BUILDING_DEFS[type];
}

export interface BuildingProductionDef {
  readonly workerSlots: number;
  readonly inputGood?: GoodType;
  readonly outputGood?: GoodType;
  readonly inputPerCycle: number;
  readonly outputPerCycle: number;
  readonly ticksPerCycle: number;
  readonly terrainReq?: TerrainReq;
  readonly isStorage?: boolean;
  readonly isRoad?: boolean;
  readonly isBridge?: boolean;
  readonly isHousing?: boolean;
  readonly housingCapacity?: number;
  readonly isWall?: boolean;
  readonly isGate?: boolean;
  readonly isGarrison?: boolean;
  readonly isKeep?: boolean;
  readonly defenseStrength?: number;
  readonly isWell?: boolean;
  readonly isHealer?: boolean;
}

export const PRODUCTION_DEFS: Readonly<Record<string, BuildingProductionDef>> = {
  house: {
    workerSlots: 0,
    isHousing: true,
    housingCapacity: 6,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  farm: {
    workerSlots: 1,
    outputGood: "grain",
    outputPerCycle: 3,
    ticksPerCycle: 10,
    inputPerCycle: 0,
  },
  mill: {
    workerSlots: 1,
    inputGood: "grain",
    outputGood: "flour",
    inputPerCycle: 1,
    outputPerCycle: 2,
    ticksPerCycle: 10,
  },
  bakery: {
    workerSlots: 1,
    inputGood: "flour",
    outputGood: "bread",
    inputPerCycle: 1,
    outputPerCycle: 3,
    ticksPerCycle: 10,
  },
  woodcutter: {
    workerSlots: 1,
    outputGood: "wood",
    outputPerCycle: 2,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    terrainReq: "forest",
  },
  storehouse: {
    workerSlots: 0,
    isStorage: true,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  road: {
    workerSlots: 0,
    isRoad: true,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  bridge: {
    workerSlots: 0,
    isRoad: true,
    isBridge: true,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  chapel: {
    workerSlots: 1,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  market: {
    workerSlots: 1,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  watchpost: {
    workerSlots: 1,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  tradingpost: {
    workerSlots: 1,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  quarry: {
    workerSlots: 1,
    outputGood: "stone",
    outputPerCycle: 2,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    terrainReq: "stone",
  },
  sawmill: {
    workerSlots: 1,
    inputGood: "wood",
    outputGood: "planks",
    inputPerCycle: 1,
    outputPerCycle: 2,
    ticksPerCycle: 10,
  },
  smith: {
    workerSlots: 1,
    inputGood: "stone",
    outputGood: "tools",
    inputPerCycle: 1,
    outputPerCycle: 1,
    ticksPerCycle: 20,
  },
  mine: {
    workerSlots: 1,
    outputGood: "stone",
    outputPerCycle: 1,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    terrainReq: "stone",
  },
  wall: {
    workerSlots: 0,
    isWall: true,
    isRoad: false,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  gate: {
    workerSlots: 0,
    isGate: true,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  tower: {
    workerSlots: 1,
    ticksPerCycle: 20,
    defenseStrength: 5,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  garrison: {
    workerSlots: 4,
    isGarrison: true,
    ticksPerCycle: 20,
    defenseStrength: 10,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  keep: {
    workerSlots: 2,
    isKeep: true,
    ticksPerCycle: 20,
    defenseStrength: 8,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  "town-hall": {
    workerSlots: 0,
    isKeep: true,
    ticksPerCycle: 20,
    defenseStrength: 8,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  "public-square": {
    workerSlots: 0,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  well: {
    workerSlots: 0,
    isWell: true,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
  healer: {
    workerSlots: 1,
    isHealer: true,
    ticksPerCycle: 20,
    inputPerCycle: 0,
    outputPerCycle: 0,
  },
};

export function getProductionDef(type: string): BuildingProductionDef | undefined {
  return PRODUCTION_DEFS[type];
}

export type VillagerJob =
  | "farmer"
  | "miller"
  | "baker"
  | "woodcutter"
  | "quarryman"
  | "miner"
  | "sawyer"
  | "smith"
  | "priest"
  | "trader"
  | "watchman"
  | "soldier"
  | "healer"
  | "idle";

export const JOB_IDLE: VillagerJob = "idle";

const BUILDING_TYPE_TO_JOB: Readonly<Record<string, VillagerJob>> = {
  farm: "farmer",
  mill: "miller",
  bakery: "baker",
  woodcutter: "woodcutter",
  quarry: "quarryman",
  mine: "miner",
  sawmill: "sawyer",
  smith: "smith",
  chapel: "priest",
  market: "trader",
  tradingpost: "trader",
  watchpost: "watchman",
  tower: "watchman",
  garrison: "soldier",
  keep: "soldier",
  "town-hall": "soldier",
  healer: "healer",
};

export function jobForBuildingType(type: string): VillagerJob {
  return BUILDING_TYPE_TO_JOB[type] ?? JOB_IDLE;
}

export const BUILDING_MAX_LEVEL = 3;

export function tierNameRequiredForLevel(level: 2 | 3): "Village" | "Town" {
  return level === 2 ? "Village" : "Town";
}

export function upgradeCost(_type: string, toLevel: number): Partial<Record<GoodType, number>> {
  if (toLevel === 2) return { planks: 4, stone: 4 };
  if (toLevel === 3) return { planks: 8, stone: 6, tools: 2 };
  return {};
}

export const BUILD_COST: Readonly<Record<string, Partial<Record<GoodType, number>>>> = {
  woodcutter: { wood: 2 },
  farm: { wood: 3 },
  house: { wood: 4 },
  well: { wood: 4 },
  storehouse: { wood: 5 },
  mill: { wood: 6 },
  bakery: { wood: 6 },
  market: { wood: 6 },
  watchpost: { wood: 6 },
  sawmill: { wood: 6 },
  quarry: { wood: 6 },
  chapel: { wood: 8 },
  tradingpost: { wood: 8 },
  healer: { wood: 8 },
  mine: { wood: 8 },
  "public-square": { wood: 8 },
  smith: { wood: 8, stone: 2 },
  "town-hall": { wood: 12 },
  tower: { wood: 8, stone: 4 },
  garrison: { wood: 10, stone: 6 },
  keep: { wood: 12, stone: 8 },
};

export function buildCost(type: string): Partial<Record<GoodType, number>> {
  return BUILD_COST[type] ?? {};
}

function outputMultiplierForLevel(level: number): number {
  if (level >= 3) return 2;
  if (level === 2) return 1.5;
  return 1;
}

export function effectiveOutputPerCycle(def: BuildingProductionDef, level: number): number {
  return Math.floor(def.outputPerCycle * outputMultiplierForLevel(level));
}

export function effectiveTicksPerCycle(def: BuildingProductionDef, ticksPerDay: number): number {
  return scaleTicks(def.ticksPerCycle, ticksPerDay);
}

export function effectiveHousingCapacity(def: BuildingProductionDef, level: number): number {
  if (def.isHousing !== true || def.housingCapacity === undefined) return 0;
  return def.housingCapacity + (level - 1) * 3;
}

export function effectiveDefenseStrength(def: BuildingProductionDef, level: number): number {
  if (def.defenseStrength === undefined) return 0;
  return def.defenseStrength + (level - 1) * 2;
}

export function manhattanDist(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}
