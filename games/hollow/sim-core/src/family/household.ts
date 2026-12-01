export interface Household {
  readonly id: number;
  partnerA: number;
  partnerB: number;
  memberIds: number[];
  sharedStock: Record<string, number>;
  readonly formedTick: number;
  lastBirthRollTick: number;
  pregnancy: { readonly dueTick: number } | null;
}
