import type { BehaviorGene, AptitudeSkill, Appearance } from "../components";

export interface GeneOverrides {
  behavior?: Partial<Record<BehaviorGene, number>>;
  aptitude?: Partial<Record<AptitudeSkill, number>>;
  appearance?: Partial<Appearance>;
  lock?: string[];
}

export interface ArchetypeEntry {
  preset: string;
  count: number;
  overrides?: GeneOverrides;
}

/** @deprecated v1 field (kept for backward compatibility — see this file's header). */
export interface FounderOverride {
  behavior?: Record<string, number>;
}

export interface PersonaSeed {
  seed?: number;
  population?: number;
  foodNodeCount?: number;
  foodNodeMaxStock?: number;
  foodNodeRegenPerTick?: number;
  materialNodeCount?: number;
  materialNodeMaxStock?: number;
  materialNodeRegenPerTick?: number;
  archetypes?: ArchetypeEntry[];
  /** @deprecated v1 field — a blanket per-gene bias applied to EVERY founder. */
  founderGenomeBias?: Record<string, number>;
  /** @deprecated v1 field — per-founder behavior-gene overrides, ascending id order. */
  founders?: FounderOverride[];
}
