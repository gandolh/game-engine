import type { BehaviorGene } from "../components";

export interface ArchetypePreset {
  readonly label: string;
  readonly behavior: Partial<Record<BehaviorGene, number>>;
  readonly variance?: Partial<Record<BehaviorGene, number>>;
}

export const DEFAULT_GENE_VARIANCE = 0.08;

export const DEFAULT_APPEARANCE_VARIANCE = 0.03;

export const ARCHETYPE_PRESETS: Readonly<Record<string, ArchetypePreset>> = {
  cooperator: {
    label: "Cooperator",
    behavior: { sociability: 0.85, loyalty: 0.85, greed: 0.15, aggression: 0.15 },
  },
  opportunist: {
    label: "Opportunist",
    behavior: { greed: 0.85, risk: 0.85 },
  },
  hoarder: {
    label: "Hoarder",
    behavior: { greed: 0.9, loyalty: 0.15 },
  },
  loner: {
    label: "Loner",
    behavior: { sociability: 0.1 },
  },
  nurturer: {
    label: "Nurturer",
    behavior: { loyalty: 0.85, sociability: 0.8, curiosity: 0.8 },
  },
};
