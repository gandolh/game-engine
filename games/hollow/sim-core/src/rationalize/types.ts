import type { ScoredChoice } from "../agents/deliberation-types";

export interface RationalizerCandidate {
  readonly index: number;
  readonly kind: string;
  readonly data: Readonly<Record<string, unknown>>;
  readonly score: number;
}

export interface RationalizerGenomeSummary {
  readonly behavior: Readonly<Record<string, number>>;
  readonly aptitude: Readonly<Record<string, number>>;
  readonly appearance: {
    readonly height: number;
    readonly build: number;
    readonly skinTone: string;
    readonly hairTone: string;
  };
}

export interface RationalizerRelationship {
  readonly peerId: number;
  readonly trust: number;
  readonly grudge: number;
  readonly sameHousehold: boolean;
  readonly sameCommunity: boolean;
  readonly isCandidateTarget: boolean;
}

export interface RationalizerStanding {
  readonly communityId: number | null;
  readonly memberCount: number;
  readonly standing: number | null;
  readonly isLeader: boolean;
}

export type RationalizerSite = "social" | "governance-vote";

export interface RationalizerRequest {
  readonly site: RationalizerSite;
  readonly agentId: number;
  readonly tick: number;
  readonly genome: RationalizerGenomeSummary;
  readonly beliefs: Readonly<Record<string, unknown>>;
  readonly needs: Readonly<Record<string, number>>;
  readonly relationships: readonly RationalizerRelationship[];
  readonly standing: RationalizerStanding;
  readonly candidates: readonly RationalizerCandidate[];
  readonly bdiChoiceIndex: number;
  readonly candidateFingerprint: string;
  readonly decision?: Readonly<Record<string, number | string>>;
}

export interface RationalizerResponse {
  readonly choiceIndex: number | null;
  readonly rationale: string;
}

export interface RationalizerResult {
  readonly request: RationalizerRequest;
  readonly response: unknown;
  readonly error?: string | undefined;
}

export interface Rationalizer {
  readonly name: string;
  submit(request: RationalizerRequest): void;
  poll(): readonly RationalizerResult[];
}

export function candidateAt(candidates: readonly ScoredChoice[], index: number): ScoredChoice | null {
  return candidates[index] ?? null;
}
