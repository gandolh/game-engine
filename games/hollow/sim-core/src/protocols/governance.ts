export type GovernanceNormKind = "shareRate" | "cooperationExpectation" | "admissionPolicy";

export type GovernanceSanctionAction = "fined" | "excluded";

export const ONT_GOVERNANCE = {
  LEADER_CHANGED: "governance.leader-changed",
  NORM_CHANGED: "governance.norm-changed",
  SANCTIONED: "governance.sanctioned",
} as const;

export type GovernanceOntology = (typeof ONT_GOVERNANCE)[keyof typeof ONT_GOVERNANCE];

export interface LeaderChangedBody {
  communityId: number;
  previousLeaderId: number | null;
  newLeaderId: number;
  tick: number;
}

export interface NormChangedBody {
  communityId: number;
  norm: GovernanceNormKind;
  oldValue: number;
  newValue: number;
  tick: number;
}

export interface SanctionedBody {
  communityId: number;
  agentId: number;
  severity: number;
  action: GovernanceSanctionAction;
  finedAmount: number;
  trustPenalty: number;
  tick: number;
}
