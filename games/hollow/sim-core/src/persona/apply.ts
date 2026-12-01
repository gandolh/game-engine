import type { Rng } from "@engine/core";
import {
  GENE_MIN,
  GENE_MAX,
  BEHAVIOR_GENES,
  APTITUDE_SKILLS,
  APPEARANCE_HEIGHT_MIN,
  APPEARANCE_HEIGHT_MAX,
  APPEARANCE_BUILD_MIN,
  APPEARANCE_BUILD_MAX,
  SKIN_TONE_ROLES,
  HAIR_TONE_ROLES,
  type Genome,
} from "../components";
import type { BootedHollowSim, HollowSimOptions } from "../sim-bootstrap";
import type { PersonaSeed, GeneOverrides } from "./types";
import { ARCHETYPE_PRESETS, DEFAULT_GENE_VARIANCE, DEFAULT_APPEARANCE_VARIANCE, type ArchetypePreset } from "./presets";

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function rollContinuous(
  templateValue: number | undefined,
  overrideValue: number | undefined,
  variance: number,
  rng: Rng,
  min: number,
  max: number,
): number {
  const authored = overrideValue ?? templateValue;
  if (authored !== undefined) return clamp(authored + rng.range(-variance, variance), min, max);
  return rng.range(min, max);
}

function lockedValue(
  templateValue: number | undefined,
  overrideValue: number | undefined,
  min: number,
  max: number,
): number {
  const authored = overrideValue ?? templateValue;
  return clamp(authored ?? (min + max) / 2, min, max);
}

function rollCategorical<T extends string>(overrideValue: T | undefined, roles: readonly T[], rng: Rng): T {
  if (overrideValue !== undefined) return overrideValue;
  return rng.pick(roles);
}

function rollFounderGenomeInto(
  target: Genome,
  preset: ArchetypePreset,
  overrides: GeneOverrides | undefined,
  rng: Rng,
): void {
  const locked = new Set(overrides?.lock ?? []);

  for (const gene of BEHAVIOR_GENES) {
    const templateValue = preset.behavior[gene];
    const overrideValue = overrides?.behavior?.[gene];
    if (locked.has(gene)) {
      target.behavior[gene] = lockedValue(templateValue, overrideValue, GENE_MIN, GENE_MAX);
      continue;
    }
    const variance = preset.variance?.[gene] ?? DEFAULT_GENE_VARIANCE;
    target.behavior[gene] = rollContinuous(templateValue, overrideValue, variance, rng, GENE_MIN, GENE_MAX);
  }

  for (const skill of APTITUDE_SKILLS) {
    const overrideValue = overrides?.aptitude?.[skill];
    if (locked.has(skill)) {
      target.aptitude[skill] = lockedValue(undefined, overrideValue, GENE_MIN, GENE_MAX);
      continue;
    }
    target.aptitude[skill] = rollContinuous(undefined, overrideValue, DEFAULT_GENE_VARIANCE, rng, GENE_MIN, GENE_MAX);
  }

  const appearanceOverride = overrides?.appearance;
  if (locked.has("height")) {
    target.appearance.height = lockedValue(
      undefined,
      appearanceOverride?.height,
      APPEARANCE_HEIGHT_MIN,
      APPEARANCE_HEIGHT_MAX,
    );
  } else {
    target.appearance.height = rollContinuous(
      undefined,
      appearanceOverride?.height,
      DEFAULT_APPEARANCE_VARIANCE,
      rng,
      APPEARANCE_HEIGHT_MIN,
      APPEARANCE_HEIGHT_MAX,
    );
  }
  if (locked.has("build")) {
    target.appearance.build = lockedValue(
      undefined,
      appearanceOverride?.build,
      APPEARANCE_BUILD_MIN,
      APPEARANCE_BUILD_MAX,
    );
  } else {
    target.appearance.build = rollContinuous(
      undefined,
      appearanceOverride?.build,
      DEFAULT_APPEARANCE_VARIANCE,
      rng,
      APPEARANCE_BUILD_MIN,
      APPEARANCE_BUILD_MAX,
    );
  }

  target.appearance.skinTone = rollCategorical(appearanceOverride?.skinTone, SKIN_TONE_ROLES, rng);
  target.appearance.hairTone = rollCategorical(appearanceOverride?.hairTone, HAIR_TONE_ROLES, rng);
}

export function expandArchetypes(
  seed: PersonaSeed,
): { preset: ArchetypePreset; overrides: GeneOverrides | undefined }[] {
  const expanded: { preset: ArchetypePreset; overrides: GeneOverrides | undefined }[] = [];
  for (const entry of seed.archetypes ?? []) {
    const preset = ARCHETYPE_PRESETS[entry.preset];
    if (!preset) throw new Error(`persona: unknown archetype preset "${entry.preset}"`);
    for (let i = 0; i < entry.count; i++) expanded.push({ preset, overrides: entry.overrides });
  }
  return expanded;
}

function clampLegacyGene(value: number): number {
  return clamp(value, GENE_MIN, GENE_MAX);
}

export function applyPersonaSeed(sim: BootedHollowSim, seed: PersonaSeed): void {
  const founders = [...sim.world.query("genome")].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));

  const expanded = expandArchetypes(seed);
  if (expanded.length > 0) {
    expanded.forEach((entry, i) => {
      const founder = founders[i];
      if (!founder) return;
      rollFounderGenomeInto(founder.genome, entry.preset, entry.overrides, sim.personaRng);
    });
  }

  if (seed.founderGenomeBias) {
    for (const founder of founders) {
      for (const [gene, value] of Object.entries(seed.founderGenomeBias)) {
        founder.genome.behavior[gene] = clampLegacyGene(value);
      }
    }
  }
  if (seed.founders) {
    seed.founders.forEach((override, i) => {
      const founder = founders[i];
      if (!founder || !override.behavior) return;
      for (const [gene, value] of Object.entries(override.behavior)) {
        founder.genome.behavior[gene] = clampLegacyGene(value);
      }
    });
  }
}

export function personaSeedToSimOptions(seed: PersonaSeed): Partial<HollowSimOptions> {
  const population =
    seed.population ?? (seed.archetypes ? seed.archetypes.reduce((sum, a) => sum + a.count, 0) : undefined);
  return {
    ...(seed.seed !== undefined ? { seed: seed.seed } : {}),
    ...(population !== undefined ? { population } : {}),
    ...(seed.foodNodeCount !== undefined ? { foodNodeCount: seed.foodNodeCount } : {}),
    ...(seed.foodNodeMaxStock !== undefined ? { foodNodeMaxStock: seed.foodNodeMaxStock } : {}),
    ...(seed.foodNodeRegenPerTick !== undefined ? { foodNodeRegenPerTick: seed.foodNodeRegenPerTick } : {}),
    ...(seed.materialNodeCount !== undefined ? { materialNodeCount: seed.materialNodeCount } : {}),
    ...(seed.materialNodeMaxStock !== undefined ? { materialNodeMaxStock: seed.materialNodeMaxStock } : {}),
    ...(seed.materialNodeRegenPerTick !== undefined ? { materialNodeRegenPerTick: seed.materialNodeRegenPerTick } : {}),
  };
}
