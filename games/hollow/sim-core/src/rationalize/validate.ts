import type { ScoredChoice } from "../agents/deliberation-types";
import type { RationalizerCandidate, RationalizerResult, RationalizerResponse } from "./types";

export const RATIONALE_MAX_CHARS = 400;

export type RationalizerRejectionReason =
  | "provider-error"
  | "malformed"
  | "non-integer-index"
  | "index-out-of-range"
  | "wrong-agent"
  | "stale-candidates"
  | "expired";

export type AnchorOutcome =
  | {
      readonly accepted: true;
      readonly choiceIndex: number | null;
      readonly offeredIndex?: number | null;
      readonly rationale: string;
    }
  | {
      readonly accepted: false;
      readonly reason: RationalizerRejectionReason;
      readonly detail: string;
    };

export interface AnchorOptions {
  readonly strictCandidateSet?: boolean;
}

export function candidateOptionKey(choice: {
  readonly kind: string;
  readonly data: Readonly<Record<string, unknown>>;
}): string {
  const keys = Object.keys(choice.data).sort();
  const payload = keys.map((k) => `${k}=${JSON.stringify(choice.data[k] ?? null)}`).join(",");
  return `${choice.kind}{${payload}}`;
}

export function candidateFingerprint(candidates: readonly ScoredChoice[]): string {
  return candidates.map((c) => `${candidateOptionKey(c)}@${String(c.score)}`).join("|");
}

export function findCandidateByIdentity(
  candidates: readonly ScoredChoice[],
  offered: { readonly kind: string; readonly data: Readonly<Record<string, unknown>> },
): number {
  const key = candidateOptionKey(offered);
  return candidates.findIndex((candidate) => candidateOptionKey(candidate) === key);
}

function isIndexLike(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function validateRationalizerResponse(raw: unknown, offeredCount: number): AnchorOutcome {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    const shape = Array.isArray(raw) ? "an array" : raw === null ? "null" : typeof raw;
    return { accepted: false, reason: "malformed", detail: `response is ${shape}, not an object` };
  }
  const body = raw as Readonly<Record<string, unknown>>;

  const rationale = body["rationale"];
  if (typeof rationale !== "string") {
    return { accepted: false, reason: "malformed", detail: `rationale is ${typeof rationale}, not a string` };
  }
  const trimmed = rationale.slice(0, RATIONALE_MAX_CHARS);

  const choiceIndex = body["choiceIndex"];
  if (choiceIndex === null) return { accepted: true, choiceIndex: null, rationale: trimmed };
  if (typeof choiceIndex !== "number") {
    return {
      accepted: false,
      reason: "malformed",
      detail: `choiceIndex is ${typeof choiceIndex}, not a number or null`,
    };
  }
  if (!isIndexLike(choiceIndex)) {
    return {
      accepted: false,
      reason: "non-integer-index",
      detail: `choiceIndex ${String(choiceIndex)} is not a non-negative integer`,
    };
  }
  if (choiceIndex >= offeredCount) {
    return {
      accepted: false,
      reason: "index-out-of-range",
      detail: `choiceIndex ${choiceIndex} is outside the ${offeredCount}-candidate set it was offered`,
    };
  }
  return { accepted: true, choiceIndex, rationale: trimmed };
}

export function validateRationalizerResult(
  result: RationalizerResult,
  agentId: number,
  candidates: readonly ScoredChoice[],
  opts: AnchorOptions = {},
): AnchorOutcome {
  if (result.error !== undefined) {
    return { accepted: false, reason: "provider-error", detail: result.error };
  }
  if (result.request.agentId !== agentId) {
    return {
      accepted: false,
      reason: "wrong-agent",
      detail: `result is for agent ${result.request.agentId}, not ${agentId}`,
    };
  }
  if (opts.strictCandidateSet && candidateFingerprint(candidates) !== result.request.candidateFingerprint) {
    return {
      accepted: false,
      reason: "stale-candidates",
      detail: `candidate set changed since tick ${result.request.tick} (strict set match)`,
    };
  }

  const offered: readonly RationalizerCandidate[] = result.request.candidates;
  const shape = validateRationalizerResponse(result.response, offered.length);
  if (!shape.accepted) return shape;
  if (shape.choiceIndex === null) {
    return { accepted: true, choiceIndex: null, offeredIndex: null, rationale: shape.rationale };
  }

  const chosen = offered[shape.choiceIndex];
  if (chosen === undefined) {
    throw new Error(`rationalizer: validated choice ${shape.choiceIndex} of ${offered.length} offered`);
  }
  const liveIndex = findCandidateByIdentity(candidates, chosen);
  if (liveIndex < 0) {
    return {
      accepted: false,
      reason: "stale-candidates",
      detail: `the chosen option (${candidateOptionKey(chosen)}) is no longer feasible`,
    };
  }
  return { accepted: true, choiceIndex: liveIndex, offeredIndex: shape.choiceIndex, rationale: shape.rationale };
}

export function acceptedResponse(outcome: AnchorOutcome): RationalizerResponse | null {
  return outcome.accepted ? { choiceIndex: outcome.choiceIndex, rationale: outcome.rationale } : null;
}
