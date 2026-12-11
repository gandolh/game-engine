export interface HollowAppearanceSnapshot {
  readonly height: number;
  readonly build: number;
  readonly skinTone: string;
  readonly hairTone: string;
}

export interface HollowAgentSnapshot {
  readonly id: number;
  readonly kind: string;
  readonly gx: number;
  readonly gy: number;
  readonly needs: Readonly<Record<string, number>>;
  readonly inventory: Readonly<Record<string, number>>;
  readonly starving: boolean;
  readonly communityId: number | null;
  readonly ageTicks: number;
  readonly stage: string;
  readonly householdId: number | null;
  readonly appearance: HollowAppearanceSnapshot;
  readonly action: string;
  readonly occupation: string;
  readonly diseased: boolean;
}

export interface HollowCorpseSnapshot {
  readonly id: number;
  readonly deceasedId: number;
  readonly gx: number;
  readonly gy: number;
  readonly buried: boolean;
  readonly rotting: boolean;
  readonly carriedBy: number | null;
}

export interface HollowResourceNodeSnapshot {
  readonly id: number;
  readonly kind: string;
  readonly gx: number;
  readonly gy: number;
  readonly stock: number;
  readonly maxStock: number;
}

export interface HollowCommunityNormsSnapshot {
  readonly shareRate: number;
  readonly cooperationExpectation: number;
  readonly admissionPolicy?: number;
}

export interface HollowCommunitySnapshot {
  readonly id: number;
  readonly members: readonly number[];
  readonly territory: readonly { readonly gx: number; readonly gy: number }[];
  readonly stockpile: Readonly<Record<string, number>>;
  readonly norms: HollowCommunityNormsSnapshot;
  readonly leaderId?: number | null;
}

export interface HollowSnapshot {
  readonly tick: number;
  readonly aliveCount: number;
  readonly agents: readonly HollowAgentSnapshot[];
  readonly resourceNodes: readonly HollowResourceNodeSnapshot[];
  readonly communities: readonly HollowCommunitySnapshot[];
  readonly bornCount: number;
  readonly diedCount: number;
  readonly householdCount: number;
  readonly socialCounts: Readonly<Record<string, number>>;
  readonly hearth?: { readonly gx: number; readonly gy: number };
  readonly corpses?: readonly HollowCorpseSnapshot[];
  readonly graveyard?: { readonly gx: number; readonly gy: number };
  readonly buriedCount?: number;
}
