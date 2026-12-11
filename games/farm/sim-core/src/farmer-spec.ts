import type { CropKind } from "./components/crops";
import type { RegionId } from "./world/region-types";

export interface FarmerSpec {
  name: string;
  personality: "conservative" | "aggressive" | "hoarder" | "opportunist" | "pip";

  homeRegion: RegionId;
  homeX: number;
  homeY: number;
  startGold: number;
  riskProfile: "low" | "medium" | "high";
  minGoldReserve: number;
  startSeeds: Partial<Record<CropKind, number>>;

  player?: boolean;
}
