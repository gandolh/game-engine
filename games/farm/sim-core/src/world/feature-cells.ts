import type { World, Query, With } from "@engine/core";
import type { GameEntity } from "../components";

type FeatureEntity = With<GameEntity, "tileFeature">;

const OFFSET = 1 << 15;
const STRIDE = 1 << 16;

function keyOf(tx: number, ty: number): number {
  return (ty + OFFSET) * STRIDE + (tx + OFFSET);
}

export class FeatureCells {
  private readonly features: Query<GameEntity, "tileFeature">;
  private readonly solids: Query<GameEntity, "solid">;
  private featureVersion = -1;
  private solidVersion = -1;
  private readonly firstFeature = new Map<number, FeatureEntity>();
  private readonly solidTiles = new Set<number>();
  private rebuilds = 0;

  constructor(world: World<GameEntity>) {
    this.features = world.query("tileFeature");
    this.solids = world.query("solid");
  }

  get revision(): number {
    this.refresh();
    return this.rebuilds;
  }

  featureAt(tx: number, ty: number): FeatureEntity | undefined {
    this.refresh();
    return this.firstFeature.get(keyOf(tx, ty));
  }

  blockedAt(tx: number, ty: number): boolean {
    this.refresh();
    const k = keyOf(tx, ty);
    return this.firstFeature.has(k) || this.solidTiles.has(k);
  }

  private refresh(): void {
    if (this.features.version === this.featureVersion && this.solids.version === this.solidVersion) return;
    this.featureVersion = this.features.version;
    this.solidVersion = this.solids.version;
    this.rebuilds++;
    this.firstFeature.clear();
    this.solidTiles.clear();
    for (const f of this.features.entities) {
      const k = keyOf(f.tileFeature.tileX, f.tileFeature.tileY);
      if (!this.firstFeature.has(k)) this.firstFeature.set(k, f);
    }
    for (const s of this.solids.entities) this.solidTiles.add(keyOf(s.solid.tileX, s.solid.tileY));
  }
}
