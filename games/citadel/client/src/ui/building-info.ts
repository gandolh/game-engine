import {
  PRODUCTION_DEFS,
  SERVICE_RADII,
  SERVICE_RECTS,
  effectiveOutputPerCycle,
  outputBufferCap,
  BASELINE_TICKS_PER_DAY,
  type BuildingProductionDef,
} from "@citadel/sim-core";
import { grainMultiplier, type Season } from "@citadel/sim-core";

export const TICKS_PER_DAY = BASELINE_TICKS_PER_DAY;

export const BUILDING_DESCRIPTIONS: Readonly<Record<string, string>> = {
  house: "Houses up to 6 villagers. Upgrade to hold more people.",
  farm: "Grows grain each cycle. Yield varies by season. Winter reduces it, but never to zero.",
  mill: "Grinds grain into flour. Needs a worker and a road.",
  bakery: "Bakes flour into bread. Needs a worker and a road.",
  woodcutter: "Chops wood from forest terrain. Needs 2 workers and a road.",
  storehouse: "Stores all goods. Extend your supply limit here.",
  road: "Connects buildings so workers and haulers can move goods.",
  bridge: "Road segment spanning water. Auto-placed when a road crosses a river.",
  chapel: "Raises villager happiness nearby. Needs a worker to run services.",
  market: "Improves commerce and happiness in its coverage area. Needs a worker.",
  watchpost: "Extends visibility and improves safety in the surrounding area.",
  tradingpost: "Enables trade with passing caravans. Needs a worker.",
  quarry: "Extracts stone from stone terrain. Needs 2 workers and a road.",
  sawmill: "Converts wood into planks. Needs a worker and a road.",
  smith: "Forges stone into tools. Needs a worker and a road.",
  mine: "Mines raw stone from stone terrain. Needs 2 workers and a road.",
  wall: "Impassable barrier. Drag-paint a perimeter to keep raiders out.",
  gate: "Gap in a wall that villagers can pass through. Raiders can breach it.",
  tower: "Adds 5 defense strength to your settlement. Upgrades add +2 each.",
  garrison: "Houses soldiers and adds 10 defense strength. Needs 4 workers.",
  keep: "Your citadel's heart. If sacked the game ends. Adds 8 defense strength.",
  "town-hall": "Each player's match anchor in multiplayer. Sacking it ends that player's run.",
  "public-square": "Civic gathering place. Raises happiness for nearby homes with no worker or upkeep.",
  well: "Reduces fire ignition in a nearby rectangle. Covered homes also fall sick less often. No worker needed.",
  healer: "Homes in reach see fewer outbreaks, and the sick recover sooner. Needs a worker.",
};

export interface ProductionDetails {
  readonly inputGood: string | undefined;
  readonly inputPerDay: number;
  readonly outputGood: string | undefined;
  readonly outputPerDay: number;
  readonly cyclesPerDay: number;
  readonly level: number;
  readonly season: Season | undefined;
}

export function getProductionDetails(type: string, level: number, season?: Season): ProductionDetails | undefined {
  const def: BuildingProductionDef | undefined = PRODUCTION_DEFS[type];
  if (def === undefined) return undefined;
  if (def.outputGood === undefined) return undefined;

  const cyclesPerDay = TICKS_PER_DAY / def.ticksPerCycle;
  const baseOutputPerCycle = effectiveOutputPerCycle(def, level);

  const seasonMult = type === "farm" && season !== undefined ? grainMultiplier(season) : 1.0;
  const effectiveOutputPerDay = Math.floor(baseOutputPerCycle * seasonMult) * cyclesPerDay;

  const effectiveInputPerDay = def.inputPerCycle * cyclesPerDay;

  return {
    inputGood: def.inputGood,
    inputPerDay: effectiveInputPerDay,
    outputGood: def.outputGood,
    outputPerDay: effectiveOutputPerDay,
    cyclesPerDay,
    level,
    season,
  };
}

export function productionRatePerDay(type: string, level: number, season?: Season): string | undefined {
  const details = getProductionDetails(type, level, season);
  if (details === undefined) return undefined;

  const { inputGood, inputPerDay, outputGood, outputPerDay } = details;
  const outputPart = `${outputPerDay} ${outputGood}/day`;
  const inputPart = inputGood !== undefined && inputPerDay > 0 ? `${inputPerDay} ${inputGood} → ` : "";

  const suffix = type === "farm" && season === "winter" ? " (winter)" : "";

  return `${inputPart}${outputPart}${suffix}`;
}

export function isServiceBuilding(type: string): boolean {
  return type in SERVICE_RADII || type in SERVICE_RECTS;
}

export function getServiceRadius(type: string): number | undefined {
  return SERVICE_RADII[type];
}

export function getServiceRect(type: string): { readonly w: number; readonly h: number } | undefined {
  return SERVICE_RECTS[type];
}

export function getGoodsFlow(
  type: string,
): { readonly inputGood: string | undefined; readonly outputGood: string | undefined } | undefined {
  const def = PRODUCTION_DEFS[type];
  if (def === undefined) return undefined;
  return { inputGood: def.inputGood, outputGood: def.outputGood };
}

export function getWorkerSlots(type: string): number {
  return PRODUCTION_DEFS[type]?.workerSlots ?? 0;
}

export function maxWorkerSlots(): number {
  return Math.max(0, ...Object.values(PRODUCTION_DEFS).map((def) => def.workerSlots));
}

export function isProductionThrottled(
  type: string,
  level: number,
  live: { workerCount: number; connected: boolean; outputBuffer: number },
): boolean {
  const def = PRODUCTION_DEFS[type];
  if (def === undefined || def.outputGood === undefined) return false;
  if (def.workerSlots > 0 && live.workerCount === 0) return true;
  if (!live.connected) return true;
  const cap = outputBufferCap(effectiveOutputPerCycle(def, level));
  if (live.outputBuffer >= cap) return true;
  return false;
}
