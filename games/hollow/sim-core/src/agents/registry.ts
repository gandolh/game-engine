import type { World } from "@engine/core";
import { createPersonalityRegistry, type Deliberator } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import type { ResourceWorld } from "../world";
import { GOOD_FOOD, GOOD_MATERIALS } from "../economy";
import { SKILL_MATERIAL } from "../social/constants";
import type { CommunityRegistry } from "../community";
import type { RationalizerSeam } from "../rationalize/seam";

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

export interface HollowDeliberationContext {
  readonly tick: number;
  readonly resources: ResourceWorld;
  readonly neighbors: readonly NeighborView[];
  readonly ticksPerDay: number;
  readonly communities: CommunityRegistry;
  readonly corpses: readonly CorpseTargetView[];
  readonly sick: readonly SickTargetView[];
  readonly medicMaxTreatmentsPerDay: number;
  readonly rationalizer?: RationalizerSeam | undefined;
}

export function buildNeighborIndex(world: World<HollowEntity>): readonly NeighborView[] {
  const out: NeighborView[] = [];
  for (const entity of world.query("agent", "inventory")) {
    if (entity.id === undefined) continue;
    out.push({
      id: entity.id,
      gx: entity.agent.gx,
      gy: entity.agent.gy,
      communityId: entity.communityId ?? null,
      householdId: entity.householdId ?? null,
      materials: entity.inventory.goods[GOOD_MATERIALS] ?? 0,
      food: entity.inventory.goods[GOOD_FOOD] ?? 0,
      materialSkill: entity.skills?.byKind[SKILL_MATERIAL] ?? 0,
    });
  }
  out.sort((a, b) => a.id - b.id);
  return out;
}

export function buildCorpseIndex(world: World<HollowEntity>): readonly CorpseTargetView[] {
  const out: CorpseTargetView[] = [];
  for (const entity of world.query("corpse")) {
    if (entity.id === undefined) continue;
    const c = entity.corpse;
    if (!c || c.buried || c.carriedBy != null) continue;
    out.push({ id: entity.id, gx: c.gx, gy: c.gy, rotting: c.rotting });
  }
  out.sort((a, b) => a.id - b.id);
  return out;
}

export function buildSickIndex(world: World<HollowEntity>): readonly SickTargetView[] {
  const out: SickTargetView[] = [];
  for (const entity of world.query("disease", "agent")) {
    if (entity.id === undefined) continue;
    if (entity.disease.treated) continue;
    out.push({ id: entity.id, gx: entity.agent.gx, gy: entity.agent.gy });
  }
  out.sort((a, b) => a.id - b.id);
  return out;
}

export type HollowDeliberator = Deliberator<HollowEntity, HollowDeliberationContext>;

export const personalityRegistry = createPersonalityRegistry<HollowEntity, HollowDeliberationContext>();

export function registerPersonality(kind: string, fn: HollowDeliberator): void {
  personalityRegistry.register(kind, fn);
}
