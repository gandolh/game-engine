import type { SimContext, System, World } from "@engine/core";
import { createDeliberateSystem } from "@engine/core/agent";
import type { HollowEntity, HollowFsmState } from "../components";
import {
  personalityRegistry,
  buildNeighborIndex,
  buildCorpseIndex,
  buildSickIndex,
  type NeighborView,
  type CorpseTargetView,
  type SickTargetView,
} from "../agents";
import type { ResourceWorld } from "../world";
import type { CommunityRegistry } from "../community";
import { MEDIC_MAX_TREATMENTS_PER_DAY } from "../mortality";
import type { RationalizerSeam } from "../rationalize/seam";

const PERCEIVE_STATE: HollowFsmState = "PERCEIVE";
const ACT_STATE: HollowFsmState = "ACT";

export class HollowDeliberateSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly rationalizer: RationalizerSeam | undefined;

  readonly name = "HollowDeliberateSystem";
  private readonly inner: System;
  private neighbors: readonly NeighborView[] = [];
  private corpses: readonly CorpseTargetView[] = [];
  private sick: readonly SickTargetView[] = [];

  constructor(
    world: World<HollowEntity>,
    resources: ResourceWorld,
    communities: CommunityRegistry,
    ticksPerDay: number,
    medicMaxTreatmentsPerDay: number = MEDIC_MAX_TREATMENTS_PER_DAY,
    rationalizer: RationalizerSeam | undefined = undefined,
  ) {
    this.world = world;
    this.rationalizer = rationalizer;

    this.inner = createDeliberateSystem(world, {
      name: "HollowDeliberateSystem",
      registry: personalityRegistry,
      perceiveState: PERCEIVE_STATE,
      actState: ACT_STATE,
      makeContext: (ctx: SimContext) => ({
        tick: ctx.tick,
        resources,
        neighbors: this.neighbors,
        ticksPerDay,
        communities,
        corpses: this.corpses,
        sick: this.sick,
        medicMaxTreatmentsPerDay,
        rationalizer: this.rationalizer,
      }),
    });
  }

  run(ctx: SimContext): void {
    this.neighbors = buildNeighborIndex(this.world);
    this.corpses = buildCorpseIndex(this.world);
    this.sick = buildSickIndex(this.world);
    this.rationalizer?.drain(ctx.tick);
    this.inner.run(ctx);
  }
}
