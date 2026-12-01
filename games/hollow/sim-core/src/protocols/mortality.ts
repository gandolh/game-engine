export const ONT_MORTALITY = {
  INFECTED: "mortality.infected",
  RECOVERED: "mortality.recovered",
  TREATED: "mortality.treated",
  BURIED: "mortality.buried",
} as const;

export type MortalityOntology = (typeof ONT_MORTALITY)[keyof typeof ONT_MORTALITY];

export interface InfectedBody {
  agentId: number;
  sourceCorpseId: number;
  tick: number;
}

export interface RecoveredBody {
  agentId: number;
  treated: boolean;
  daysSick: number;
  tick: number;
}

export interface TreatedBody {
  medicId: number;
  patientId: number;
  tick: number;
}

export interface BuriedBody {
  corpseId: number;
  deceasedId: number;
  diggerId: number;
  tick: number;
}
