export type LifelineKind = "hint" | "fifty" | "skip";

export const LIFELINE_KINDS: readonly LifelineKind[] = ["hint", "fifty", "skip"];

export type LifelineCharges = Record<LifelineKind, number>;

export const STARTING_LIFELINES: LifelineCharges = { hint: 1, fifty: 1, skip: 1 };

export const NO_LIFELINES: LifelineCharges = { hint: 0, fifty: 0, skip: 0 };
