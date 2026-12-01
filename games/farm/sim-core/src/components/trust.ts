import type { RelationshipLedger } from "@engine/core/agent";

export type TrustScores = RelationshipLedger;

export interface DecisionTrace {
  reasons: string[];
}

export const DECISION_TRACE_CAP = 3;
