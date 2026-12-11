import type { LifelineKind } from "./lifelines";
import type { StatBonuses } from "./progression";

/**
 * Charms last the run and fire on a solving event: a right answer, the first right answer of a fight, a right answer
 * after a miss. A lifeline skip is not a solve and fires none of them.
 */
export type CharmId = "fourth-double" | "first-strong" | "mend-on-solve" | "shield-mends" | "comeback";

export interface Item {
  readonly id: string;
  readonly name: string;
  readonly nameEn: string;
  readonly bonus: Partial<StatBonuses>;
  readonly lifeline?: { readonly kind: LifelineKind; readonly charges: number };
  /** A charm fires on solving instead of adding a stat; a charm item's `bonus` is empty. */
  readonly charm?: CharmId;
}

export type LootTier = "combat" | "elite" | "boss";
