import type { SimContext, System, World, MessageBus } from "@engine/core";
import { applyRelationshipDelta } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { ONT_SOCIAL, type RumorBody, type StealDetectedBody } from "../protocols";
import {
  WITNESS_PROXIMITY_TILES,
  RUMOR_TRUST_DELTA,
  RUMOR_CONNECTED_FACTOR,
  STEAL_WITNESS_TRUST_DELTA,
} from "./constants";

export interface SocialWitnessSystemOptions {
  witnessProximityTiles?: number;
  rumorTrustDelta?: number;
  rumorConnectedFactor?: number;
  stealWitnessTrustDelta?: number;
}

type WitnessAgent = HollowEntity & {
  id: number;
  agent: NonNullable<HollowEntity["agent"]>;
  relationships: NonNullable<HollowEntity["relationships"]>;
};

function chebyshev(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

export class HollowSocialWitnessSystem implements System {
  private readonly world: World<HollowEntity>;

  readonly name = "HollowSocialWitnessSystem";

  private readonly witnessProximityTiles: number;
  private readonly rumorTrustDelta: number;
  private readonly rumorConnectedFactor: number;
  private readonly stealWitnessTrustDelta: number;

  private pendingRumors: RumorBody[] = [];
  private pendingStealDetections: StealDetectedBody[] = [];

  constructor(world: World<HollowEntity>, bus: MessageBus, opts: SocialWitnessSystemOptions = {}) {
    this.world = world;

    this.witnessProximityTiles = opts.witnessProximityTiles ?? WITNESS_PROXIMITY_TILES;
    this.rumorTrustDelta = opts.rumorTrustDelta ?? RUMOR_TRUST_DELTA;
    this.rumorConnectedFactor = opts.rumorConnectedFactor ?? RUMOR_CONNECTED_FACTOR;
    this.stealWitnessTrustDelta = opts.stealWitnessTrustDelta ?? STEAL_WITNESS_TRUST_DELTA;

    bus.subscribeOntology(ONT_SOCIAL.RUMOR, (msg) => {
      this.pendingRumors.push(msg.body as unknown as RumorBody);
    });
    bus.subscribeOntology(ONT_SOCIAL.STEAL_DETECTED, (msg) => {
      this.pendingStealDetections.push(msg.body as unknown as StealDetectedBody);
    });
  }

  run(_ctx: SimContext): void {
    if (this.pendingRumors.length > 0) {
      const rumors = this.pendingRumors;
      this.pendingRumors = [];
      for (const rumor of rumors) this.applyRumor(rumor);
    }
    if (this.pendingStealDetections.length > 0) {
      const detections = this.pendingStealDetections;
      this.pendingStealDetections = [];
      for (const detection of detections) this.applyStealDetection(detection);
    }
  }

  private applyRumor(rumor: RumorBody): void {
    for (const w of this.world.query("agent", "relationships")) {
      const witness = w as WitnessAgent;
      if (witness.id === rumor.actorId || witness.id === rumor.targetId) continue;
      const dist = chebyshev(witness.agent.gx, witness.agent.gy, rumor.actorGx, rumor.actorGy);
      if (dist <= this.witnessProximityTiles) {
        applyRelationshipDelta(witness.relationships, rumor.targetId, -this.rumorTrustDelta);
      } else if (witness.relationships.byId.has(rumor.actorId)) {
        applyRelationshipDelta(
          witness.relationships,
          rumor.targetId,
          -this.rumorTrustDelta * this.rumorConnectedFactor,
        );
      }
    }
  }

  private applyStealDetection(detection: StealDetectedBody): void {
    for (const w of this.world.query("agent", "relationships")) {
      const witness = w as WitnessAgent;
      if (witness.id === detection.actorId || witness.id === detection.targetId) continue;
      const dist = chebyshev(witness.agent.gx, witness.agent.gy, detection.actorGx, detection.actorGy);
      if (dist <= this.witnessProximityTiles) {
        applyRelationshipDelta(witness.relationships, detection.actorId, -this.stealWitnessTrustDelta);
      }
    }
  }
}
