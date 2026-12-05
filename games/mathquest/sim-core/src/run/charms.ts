import type { Item, LootTier } from "./loot";

/**
 * Charms last the run and fire on a solving event: a right answer, the first right answer of a fight, a right answer
 * after a miss. A lifeline skip is not a solve and fires none of them.
 */
export type CharmId = "fourth-double" | "first-strong" | "mend-on-solve" | "shield-mends" | "comeback";

/** Every `FOURTH_DOUBLE_EVERY`-th right answer of the run doubles its action. */
export const FOURTH_DOUBLE_EVERY = 4;
/** What `first-strong` and `comeback` each add to the landed action. */
export const CHARM_BOOST = 4;
/** What `mend-on-solve` heals after each right answer. */
export const MEND_ON_SOLVE_HP = 1;
/** What `shield-mends` heals after a landed Scut. */
export const SHIELD_MENDS_HP = 2;

/** The run's charm counters, carried from fight to fight. */
export interface CharmState {
  /** Right answers toward `fourth-double`'s next double, 0 to `FOURTH_DOUBLE_EVERY` - 1. */
  readonly count: number;
  /** A miss armed `comeback`; the next right answer, in this fight or a later one, fires it. */
  readonly comebackArmed: boolean;
}

export const FRESH_CHARM_STATE: CharmState = { count: 0, comebackArmed: false };

export const CHARM_ITEMS: readonly Item[] = [
  { id: "ban-de-argint", name: "Ban de argint", nameEn: "Silver Coin", bonus: {}, charm: "fourth-double" },
  { id: "martisor", name: "Mărțișor", nameEn: "Spring Token", bonus: {}, charm: "first-strong" },
  { id: "fir-de-busuioc", name: "Fir de busuioc", nameEn: "Basil Sprig", bonus: {}, charm: "mend-on-solve" },
  { id: "fir-rosu", name: "Fir roșu", nameEn: "Red Thread", bonus: {}, charm: "shield-mends" },
  { id: "apa-vie", name: "Apă vie", nameEn: "Water of Life", bonus: {}, charm: "comeback" },
];

/** The chance a won fight's loot holds a charm (when one is left to offer). A boss win ends the run with no loot. */
export const CHARM_CHANCE: Record<LootTier, number> = {
  combat: 0.2,
  elite: 1,
  boss: 0,
};

export function charmsIn(items: readonly Item[]): CharmId[] {
  return items.flatMap((item) => (item.charm !== undefined ? [item.charm] : []));
}
