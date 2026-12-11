import type { GameEntity, CropKind } from "../components";
import { CORAL_WEIGHTS, FISH_VALUE, FISH_KINDS, type FishKind } from "../components";
import { CROP_SELL_PRICE, SEED_COST, GROWTH_DAYS } from "../economy";
import { seasonForDay } from "../protocols/weather";
import { farmingQualityBonus, fishingRarityBonus, foragingGoldMultiplier, miningRarityBonus } from "../systems/skills";
import { applyCoralRarityBonus } from "../systems/act/helpers";
import { AP_COST } from "../systems/economy/ap";
import { FORAGE_ZONES } from "../systems/act/constants";

export type NonFarmLine = "fishing" | "foraging" | "mining";

export const NON_FARM_LINES: readonly [NonFarmLine, ...NonFarmLine[]] = ["fishing", "foraging", "mining"];

const CROP_KINDS = Object.keys(CROP_SELL_PRICE) as CropKind[];
export const FARM_BASELINE_GPA: number =
  CROP_KINDS.reduce((sum, c) => sum + (2 * CROP_SELL_PRICE[c] - SEED_COST[c]) / (GROWTH_DAYS[c] + 2), 0) /
  CROP_KINDS.length;

function fishXp(f: GameEntity): number {
  return f.skills?.fishing ?? 0;
}

function expectedValue(weights: Record<FishKind, number>): number {
  let total = 0;
  let ev = 0;
  for (const k of FISH_KINDS) {
    total += weights[k];
    ev += weights[k] * FISH_VALUE[k];
  }
  return total > 0 ? ev / total : 0;
}

export function fishingMarginalValue(f: GameEntity): number {
  const weights = applyCoralRarityBonus(CORAL_WEIGHTS, fishingRarityBonus(fishXp(f)));
  return expectedValue(weights) / AP_COST["fish-coral"];
}

const FORAGE_REWARD_MEAN =
  Object.values(FORAGE_ZONES).reduce((s, z) => s + z.reward, 0) / Math.max(1, Object.values(FORAGE_ZONES).length);

const FORAGE_SEASONS = new Set(Object.values(FORAGE_ZONES).map((z) => z.season));

export const FORAGE_SUPPORT_FLOOR = 0.85;
export function foragingMarginalValue(f: GameEntity): number {
  const bonus = foragingGoldMultiplier(f.skills?.foraging ?? 0) - 1;
  const localBase = FARM_BASELINE_GPA * (FORAGE_SUPPORT_FLOOR + bonus);
  const day = (f.beliefs?.data.currentDay as number | undefined) ?? 0;
  if (!FORAGE_SEASONS.has(seasonForDay(day))) return localBase;
  const zoneGold = (FORAGE_REWARD_MEAN * foragingGoldMultiplier(f.skills?.foraging ?? 0)) / AP_COST.forage;
  return Math.max(localBase, zoneGold);
}

export const MINING_SUPPORT_FLOOR = 0.85;
export function miningMarginalValue(f: GameEntity): number {
  return FARM_BASELINE_GPA * (MINING_SUPPORT_FLOOR + miningRarityBonus(f.skills?.mining ?? 0));
}

export function nonFarmMarginalValue(f: GameEntity, line: NonFarmLine): number {
  switch (line) {
    case "fishing":
      return fishingMarginalValue(f);
    case "foraging":
      return foragingMarginalValue(f);
    case "mining":
      return miningMarginalValue(f);
  }
}

export function farmingMarginalValue(f: GameEntity): number {
  return FARM_BASELINE_GPA * (1 + farmingQualityBonus(f.skills?.farming ?? 0));
}

interface OwnedEndowment {
  stone: number;
  bush: number;
}

function ownedEndowment(f: GameEntity): OwnedEndowment {
  const feats = (f.beliefs?.data.tileFeatures as Array<{ kind: string }> | undefined) ?? [];
  let stone = 0;
  let bush = 0;
  for (const ft of feats) {
    if (ft.kind === "stone") stone++;
    else if (ft.kind === "bush") bush++;
  }
  return { stone, bush };
}

function nameBucket(f: GameEntity): NonFarmLine {
  const name = f.farmer?.name ?? "";
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return NON_FARM_LINES[(h >>> 0) % NON_FARM_LINES.length] ?? NON_FARM_LINES[0];
}

export const ENDOWMENT_THRESHOLD = 3;

export function nonFarmAffinity(f: GameEntity): NonFarmLine {
  const { stone, bush } = ownedEndowment(f);
  if (stone >= ENDOWMENT_THRESHOLD && stone >= bush) return "mining";
  if (bush >= ENDOWMENT_THRESHOLD) return "foraging";
  return nameBucket(f);
}

export interface NonFarmTemperament {
  diversify: number;
  chaseBest?: boolean;
}

export const TEMPERAMENT: Record<"conservative" | "hoarder" | "aggressive" | "opportunist", NonFarmTemperament> = {
  conservative: { diversify: 0.25 },
  hoarder: { diversify: 0.5 },
  aggressive: { diversify: 0.6 },
  opportunist: { diversify: 1.0, chaseBest: true },
};

export interface NonFarmFocus {
  line: NonFarmLine;
  commit: number;
  marginal: number;
  ratio: number;
}

export const LEAN_THRESHOLD = 0.55;
export const AFFINITY_BOOST = 1.4;

function commitFor(f: GameEntity, line: NonFarmLine, t: NonFarmTemperament): NonFarmFocus | null {
  const marginal = nonFarmMarginalValue(f, line);
  if (marginal <= 0) return null;
  const baseline = farmingMarginalValue(f);
  const ratio = marginal / baseline;
  const affinity = nonFarmAffinity(f) === line ? AFFINITY_BOOST : 1;
  const raw = (ratio * affinity - LEAN_THRESHOLD) * t.diversify;
  const commit = Math.max(0, Math.min(1, raw));
  if (commit <= 0) return null;
  return { line, commit, marginal, ratio };
}

export function nonFarmFocus(f: GameEntity, t: NonFarmTemperament): NonFarmFocus | null {
  if (t.chaseBest) {
    let best: NonFarmFocus | null = null;
    for (const line of NON_FARM_LINES) {
      const c = commitFor(f, line, t);
      if (c && (!best || c.commit > best.commit)) best = c;
    }
    return best;
  }
  return commitFor(f, nonFarmAffinity(f), t);
}

export interface GatherBias {
  maxActions: number;
  priority: number;
  preferKind?: "stone" | "bush";
}

export function gatherBias(focus: NonFarmFocus | null, baseMax: number, basePriority: number): GatherBias {
  if (focus && (focus.line === "mining" || focus.line === "foraging")) {
    const boost = Math.max(2, Math.round(focus.commit * 6));
    return {
      maxActions: baseMax + boost,
      priority: Math.round(basePriority - Math.max(2, focus.commit * 6)),
      preferKind: focus.line === "mining" ? "stone" : "bush",
    };
  }
  return { maxActions: baseMax, priority: basePriority };
}
