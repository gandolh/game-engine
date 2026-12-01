export const ONT_FEUD = {
  STARTED: "feud.started",
  ESCALATED: "feud.escalated",
  RECONCILED: "feud.reconciled",
} as const;

export type FeudOntology = (typeof ONT_FEUD)[keyof typeof ONT_FEUD];

export interface FeudStartedBody {
  holderId: number;
  towardId: number;
  grudge: number;
  tick: number;
}

export interface FeudEscalatedBody {
  holderId: number;
  towardId: number;
  grudge: number;
  tick: number;
}

export interface FeudReconciledBody {
  holderId: number;
  towardId: number;
  grudge: number;
  tick: number;
}
