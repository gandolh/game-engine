export type Vec3 = readonly [number, number, number];

export type MaterialKey =
  | "plaster"
  | "timber"
  | "darkwood"
  | "tile"
  | "stone"
  | "oven"
  | "greenroof"
  | "signal"
  | "pit"
  | "window"
  | "lampGlow"
  | "hotEmber";

export interface Tri {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly material: MaterialKey;
}

export interface Mesh {
  readonly positions: readonly Vec3[];
  readonly tris: readonly Tri[];
}

export interface MeshModel {
  readonly name: string;
  readonly footprintW: number;
  readonly footprintD: number;
  readonly heightTiles: number;
  readonly mesh: Mesh;
}
