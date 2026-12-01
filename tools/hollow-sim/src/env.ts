import type { HollowSimOptions } from "@hollow/sim-core/sim-bootstrap";

function numEnv(name: string): number | undefined {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return undefined;
  return Number(raw);
}

function strEnv(name: string): string | undefined {
  const raw = process.env[name];
  return raw === undefined || raw === "" ? undefined : raw;
}

export const SEED = numEnv("SEED") ?? 0x1a1100;

export const TICKS_PER_YEAR = numEnv("TICKS_PER_YEAR") ?? 100;

const MAX_YEARS_RAW = numEnv("MAX_YEARS");

export const MAX_YEARS = MAX_YEARS_RAW ?? 15;

export const DETERMINISM_MAX_YEARS = MAX_YEARS_RAW ?? 3;

export const EXPORT = (strEnv("EXPORT") ?? "csv").toLowerCase();

export const EXPORT_DIR = strEnv("EXPORT_DIR") ?? "./hollow-out";

export const PERSONA_SEED = strEnv("PERSONA_SEED");

export const INTERVENTION_LOG = strEnv("INTERVENTION_LOG");

export const RATIONALIZER = (strEnv("RATIONALIZER") ?? "off").toLowerCase();

export const RATIONALIZER_MODEL = strEnv("RATIONALIZER_MODEL");

export const RATIONALIZER_CACHE = strEnv("RATIONALIZER_CACHE");

export const RATIONALIZER_CACHE_MODE = (strEnv("RATIONALIZER_CACHE_MODE") ?? "record").toLowerCase();

export const CHECK_DETERMINISM =
  process.env["CHECK_DETERMINISM"] === "1" || process.argv.includes("--check-determinism");

export const RESEARCH_PROFILE = {
  population: 24,
  ticksPerDay: 20,
  childAdultTicks: 15,
  adultElderTicks: 200,
  oldAgeHazardBase: 0.006,
  oldAgeHazardPerTick: 0.0012,
  oldAgeHazardMax: 0.2,
  starvationDeathTicks: 120,
  pairbondTrustThreshold: 0.55,
  pairbondCompatThreshold: 0.2,
  pairbondProximityTiles: 12,
  birthWindowTicks: 20,
  birthChance: 0.6,
  birthFoodSecurityFraction: 0.3,
  gestationTicks: 10,
  birthPerCapitaFoodTarget: 6,
  foodNodeCount: 10,
  foodNodeMaxStock: 200,
  foodNodeRegenPerTick: 12,
} as const;

export function buildSimOptions(seed: number = SEED): HollowSimOptions {
  return {
    seed,
    population: numEnv("POPULATION") ?? RESEARCH_PROFILE.population,
    ticksPerDay: numEnv("TICKS_PER_DAY") ?? RESEARCH_PROFILE.ticksPerDay,
    childAdultTicks: numEnv("CHILD_ADULT_TICKS") ?? RESEARCH_PROFILE.childAdultTicks,
    adultElderTicks: numEnv("ADULT_ELDER_TICKS") ?? RESEARCH_PROFILE.adultElderTicks,
    oldAgeHazardBase: numEnv("OLD_AGE_HAZARD_BASE") ?? RESEARCH_PROFILE.oldAgeHazardBase,
    oldAgeHazardPerTick: numEnv("OLD_AGE_HAZARD_PER_TICK") ?? RESEARCH_PROFILE.oldAgeHazardPerTick,
    oldAgeHazardMax: numEnv("OLD_AGE_HAZARD_MAX") ?? RESEARCH_PROFILE.oldAgeHazardMax,
    starvationDeathTicks: numEnv("STARVATION_DEATH_TICKS") ?? RESEARCH_PROFILE.starvationDeathTicks,
    pairbondTrustThreshold: numEnv("PAIRBOND_TRUST_THRESHOLD") ?? RESEARCH_PROFILE.pairbondTrustThreshold,
    pairbondCompatThreshold: numEnv("PAIRBOND_COMPAT_THRESHOLD") ?? RESEARCH_PROFILE.pairbondCompatThreshold,
    pairbondProximityTiles: numEnv("PAIRBOND_PROXIMITY_TILES") ?? RESEARCH_PROFILE.pairbondProximityTiles,
    birthWindowTicks: numEnv("BIRTH_WINDOW_TICKS") ?? RESEARCH_PROFILE.birthWindowTicks,
    birthChance: numEnv("BIRTH_CHANCE") ?? RESEARCH_PROFILE.birthChance,
    birthFoodSecurityFraction: numEnv("BIRTH_FOOD_SECURITY_FRACTION") ?? RESEARCH_PROFILE.birthFoodSecurityFraction,
    gestationTicks: numEnv("GESTATION_TICKS") ?? RESEARCH_PROFILE.gestationTicks,
    birthPerCapitaFoodTarget: numEnv("BIRTH_PERCAPITA_FOOD_TARGET") ?? RESEARCH_PROFILE.birthPerCapitaFoodTarget,
    foodNodeCount: numEnv("FOOD_NODE_COUNT") ?? RESEARCH_PROFILE.foodNodeCount,
    foodNodeMaxStock: numEnv("FOOD_NODE_MAX_STOCK") ?? RESEARCH_PROFILE.foodNodeMaxStock,
    foodNodeRegenPerTick: numEnv("FOOD_NODE_REGEN_PER_TICK") ?? RESEARCH_PROFILE.foodNodeRegenPerTick,
  };
}

export function determinismSeeds(): number[] {
  const raw = process.env["SEEDS"];
  if (raw !== undefined && raw !== "") {
    return raw.split(",").map((s) => Number(s.trim()));
  }
  return [SEED];
}
