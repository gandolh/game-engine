import type { RegionId } from "../world/regions";

export type FruitKind = "apple" | "cherry";

export interface OrchardTree {
  kind: FruitKind;
  tileX: number;
  tileY: number;
  regionId: RegionId;
  ownerId: number;
  daysGrown: number;
  mature: boolean;
  lastHarvestDay: number;
  fruitReady: number;
}
