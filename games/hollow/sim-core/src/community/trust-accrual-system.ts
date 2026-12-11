import type { SimContext, System, World } from "@engine/core";
import { applyRelationshipDelta, UNIT_TRUST_SCALE } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { HEARTH_TILE, dayPhase } from "../world";
import {
  TRUST_PROXIMITY_DELTA,
  TRUST_SHARED_NODE_DELTA,
  TRUST_DECAY_TOWARD_NEUTRAL_RATE,
  TRUST_GATHERING_DELTA,
  TRUST_CLEANUP_EPSILON,
} from "./constants";

const HEARTH_TILE_KEY = `${HEARTH_TILE.gx},${HEARTH_TILE.gy}`;

export interface TrustAccrualSystemOptions {
  proximityDelta?: number;
  sharedNodeDelta?: number;
  decayRate?: number;
  gatheringDelta?: number;
  ticksPerDay: number;
}

type TrustEntity = HollowEntity & {
  id: number;
  agent: NonNullable<HollowEntity["agent"]>;
  relationships: NonNullable<HollowEntity["relationships"]>;
  intentions: NonNullable<HollowEntity["intentions"]>;
};

export class HollowTrustAccrualSystem implements System {
  private readonly world: World<HollowEntity>;

  readonly name = "HollowTrustAccrualSystem";
  private readonly proximityDelta: number;
  private readonly sharedNodeDelta: number;
  private readonly decayRate: number;
  private readonly gatheringDelta: number;
  private readonly ticksPerDay: number;

  constructor(world: World<HollowEntity>, opts: TrustAccrualSystemOptions) {
    this.world = world;

    this.proximityDelta = opts.proximityDelta ?? TRUST_PROXIMITY_DELTA;
    this.sharedNodeDelta = opts.sharedNodeDelta ?? TRUST_SHARED_NODE_DELTA;
    this.decayRate = opts.decayRate ?? TRUST_DECAY_TOWARD_NEUTRAL_RATE;
    this.gatheringDelta = opts.gatheringDelta ?? TRUST_GATHERING_DELTA;
    this.ticksPerDay = opts.ticksPerDay;
  }

  run(ctx: SimContext): void {
    const entities: TrustEntity[] = [];
    for (const e of this.world.query("agent", "relationships", "intentions")) {
      entities.push(e as TrustEntity);
    }
    entities.sort((a, b) => a.id - b.id);

    const isGatherPhase = dayPhase(ctx.tick, this.ticksPerDay).phase === "gather";

    this.decayAll(entities);
    this.accrueProximity(entities, isGatherPhase);
    this.accrueSharedActivity(entities);
  }

  private decayAll(entities: readonly TrustEntity[]): void {
    const neutral = UNIT_TRUST_SCALE.neutral;
    for (const e of entities) {
      for (const [peerId, score] of e.relationships.byId) {
        const next = score + (neutral - score) * this.decayRate;
        if (Math.abs(next - neutral) < TRUST_CLEANUP_EPSILON) {
          e.relationships.byId.delete(peerId);
        } else {
          e.relationships.byId.set(peerId, next);
        }
      }
    }
  }

  private accrueProximity(entities: readonly TrustEntity[], isGatherPhase: boolean): void {
    const byTile = new Map<string, TrustEntity[]>();
    for (const e of entities) {
      const key = `${e.agent.gx},${e.agent.gy}`;
      let bucket = byTile.get(key);
      if (!bucket) {
        bucket = [];
        byTile.set(key, bucket);
      }
      bucket.push(e);
    }
    for (const [tileKey, group] of [...byTile].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const delta = isGatherPhase && tileKey === HEARTH_TILE_KEY ? this.gatheringDelta : this.proximityDelta;
      this.accrueGroup(group, delta);
    }
  }

  private accrueSharedActivity(entities: readonly TrustEntity[]): void {
    const byNode = new Map<number, TrustEntity[]>();
    for (const e of entities) {
      const intention = e.intentions.queue[0];
      if (!intention) continue;
      if (intention.kind !== "seek_food" && intention.kind !== "work") continue;
      const nodeId = intention.data.nodeId as number | undefined;
      if (nodeId === undefined) continue;
      let bucket = byNode.get(nodeId);
      if (!bucket) {
        bucket = [];
        byNode.set(nodeId, bucket);
      }
      bucket.push(e);
    }
    for (const [, group] of [...byNode].sort(([a], [b]) => a - b)) {
      this.accrueGroup(group, this.sharedNodeDelta);
    }
  }

  private accrueGroup(group: readonly TrustEntity[], delta: number): void {
    if (group.length < 2) return;
    const sorted = [...group].sort((a, b) => a.id - b.id);
    for (const [i, a] of sorted.entries()) {
      for (const b of sorted.slice(i + 1)) {
        applyRelationshipDelta(a.relationships, b.id, delta);
        applyRelationshipDelta(b.relationships, a.id, delta);
      }
    }
  }
}
