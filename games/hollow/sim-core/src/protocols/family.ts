export const ONT_FAMILY = {
  BONDED: "family.bonded",
  BIRTH: "family.birth",
  DEATH: "family.death",
  STAGE_CHANGED: "family.stage-changed",
} as const;

export type FamilyOntology = (typeof ONT_FAMILY)[keyof typeof ONT_FAMILY];

export interface FamilyBondedBody {
  householdId: number;
  partnerAId: number;
  partnerBId: number;
  tick: number;
}

export interface FamilyBirthBody {
  householdId: number;
  childId: number;
  parentAId: number;
  parentBId: number;
  tick: number;
}

export interface FamilyDeathBody {
  agentId: number;
  cause: "oldAge" | "starvation" | "violence" | "disease";
  tick: number;
}

export interface FamilyStageChangedBody {
  agentId: number;
  stage: "child" | "adult" | "elder";
  tick: number;
}
