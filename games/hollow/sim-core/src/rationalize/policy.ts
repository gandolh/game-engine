import type { ScoredChoice } from "../agents/deliberation-types";

export const SIGNIFICANT_SOCIAL_VERBS: ReadonlySet<string> = new Set(["steal", "sabotage", "attack", "rumor", "trade"]);

export function isSignificantDecision(candidates: readonly ScoredChoice[]): boolean {
  for (const choice of candidates) {
    if (SIGNIFICANT_SOCIAL_VERBS.has(choice.kind)) return true;
  }
  return false;
}
