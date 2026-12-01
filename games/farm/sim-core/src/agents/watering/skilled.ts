import type { GameEntity, TileFeature } from "../../components";
import { recordReason } from "../../components";
import type { NonFarmFocus } from "../skill-valuation";
import { deliberateFishing } from "./fishing";
import { deliberateCoralFishing } from "./coral";
import { deliberateSeasonalForage } from "./gather";

const BASE_FISH_PERIOD = 9;
const MIN_FISH_PERIOD = 2;
const BASE_FORAGE_PERIOD = 6;
const MIN_FORAGE_PERIOD = 2;

const FRONT = -2;

function clampInt(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

export function deliberateSkilledNonFarm(
  farmer: GameEntity,
  focus: NonFarmFocus | null,
  _features: readonly TileFeature[],
  _basePriority: number,
): void {
  if (!farmer.intentions || !focus) return;
  const { line, commit } = focus;
  const day = (farmer.beliefs?.data.currentDay as number | undefined) ?? 0;

  if (line === "fishing") {
    const period = clampInt(
      BASE_FISH_PERIOD - commit * (BASE_FISH_PERIOD - MIN_FISH_PERIOD),
      MIN_FISH_PERIOD,
      BASE_FISH_PERIOD,
    );
    const casts = 1 + Math.round(commit * 2);
    const apFloor = Math.round(50 - commit * 50);
    deliberateCoralFishing(farmer, period, casts, FRONT, apFloor);
    deliberateFishing(farmer, period, casts, FRONT + 1);
    recordReason(farmer, `skill-lean fishing (commit ${commit.toFixed(2)}, period ${period})`);
  } else if (line === "foraging") {
    const period = clampInt(
      BASE_FORAGE_PERIOD - commit * (BASE_FORAGE_PERIOD - MIN_FORAGE_PERIOD),
      MIN_FORAGE_PERIOD,
      BASE_FORAGE_PERIOD,
    );
    if (day % period === 0) {
      deliberateSeasonalForage(farmer, FRONT);
      recordReason(farmer, `skill-lean foraging (commit ${commit.toFixed(2)}, period ${period})`);
    }
  }
}
