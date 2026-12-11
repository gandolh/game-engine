export type FixedRegionId =
  | "village"
  | "farm-cora"
  | "farm-atticus"
  | "farm-hannah"
  | "farm-otto"
  | "farm-pip"
  | "blacksmith"
  | "carpentry"
  | "forest-north"
  | "quarry-north"
  | "forest-south"
  | "quarry-south"
  | "mill"
  | "well-north"
  | "well-south"
  | "mushroom-grove"
  | "ice-pond"
  | "fishing-isle"
  | "fishing-isle-2"
  | "harbor"
  | "shrine"
  | "heritage-stones"
  | "heritage-ruin"
  | "heritage-statue"
  | "waterfall"
  | "camp"
  | "weather-station"
  | "volcano"
  | "casino"
  | "big-tree"
  | "ring";

export type ExtraFarmRegionId = `farm-${number}`;

export type RanchRegionId = `ranch-${number}`;

export type RegionId = FixedRegionId | ExtraFarmRegionId | RanchRegionId;

export type RegionKind = "village" | "farm" | "landmark" | "ranch";

export type RegionTheme =
  | "ranch"
  | "casino"
  | "shrine"
  | "heritage"
  | "forest"
  | "quarry"
  | "big-tree"
  | "ring"
  | "camp"
  | "pond"
  | "volcano"
  | "boxing";

export interface RegionDef {
  id: RegionId;
  kind: RegionKind;
  ownerId?: number | undefined;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  center: { x: number; y: number };

  theme?: RegionTheme;
  mask?: Uint8Array;
}

export interface RegionSpec {
  id: RegionId;
  kind: RegionKind;
  area: number;
  minSide: number;
  maxAspect?: number;
}
