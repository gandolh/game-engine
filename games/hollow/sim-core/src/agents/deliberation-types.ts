import type { HollowEntity } from "../components";
import type { ResourceWorld } from "../world";
import type { CommunityRegistry } from "../community";

export interface NeighborView {
  readonly id: number;
  readonly gx: number;
  readonly gy: number;
  readonly communityId: number | null;
  readonly householdId: number | null;
  readonly materials: number;
  readonly food: number;
  readonly materialSkill: number;
}

export interface CorpseTargetView {
  readonly id: number;
  readonly gx: number;
  readonly gy: number;
  readonly rotting: boolean;
}

export interface SickTargetView {
  readonly id: number;
  readonly gx: number;
  readonly gy: number;
}

export interface ScoredChoice {
  readonly score: number;
  readonly kind: string;
  readonly data: Record<string, unknown>;
}

export type SocialAgent = HollowEntity & {
  id: number;
  agent: NonNullable<HollowEntity["agent"]>;
  needs: NonNullable<HollowEntity["needs"]>;
  inventory: NonNullable<HollowEntity["inventory"]>;
  genome: NonNullable<HollowEntity["genome"]>;
  relationships: NonNullable<HollowEntity["relationships"]>;
  skills: NonNullable<HollowEntity["skills"]>;
};

export interface ConsiderInput {
  readonly agent: SocialAgent;
  readonly ctx: HollowDeliberationContext;
  readonly candidates: readonly ScoredChoice[];
  readonly bdiChoiceIndex: number;
}

export interface SocialRationalizer {
  consider(input: ConsiderInput): ScoredChoice;
}

export interface HollowDeliberationContext {
  readonly tick: number;
  readonly resources: ResourceWorld;
  readonly neighbors: readonly NeighborView[];
  readonly ticksPerDay: number;
  readonly communities: CommunityRegistry;
  readonly corpses: readonly CorpseTargetView[];
  readonly sick: readonly SickTargetView[];
  readonly medicMaxTreatmentsPerDay: number;
  readonly rationalizer?: SocialRationalizer | undefined;
}
