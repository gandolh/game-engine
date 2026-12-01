export interface MoveTarget {
  readonly gx: number;
  readonly gy: number;
}

export interface HollowAgent {
  gx: number;
  gy: number;
  moveTarget: MoveTarget | null;
  currentAction?: string;
  lastSocialActTick?: number;
  carryingCorpseId?: number | null;
  medicTreatsToday?: number;
  medicTreatDay?: number;
}
