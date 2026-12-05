import type { Rng } from "@engine/core";
import { DEFAULT_LOCALE, type Locale } from "../i18n";
import { CHARM_CHANCE, CHARM_ITEMS, type CharmId } from "./charms";
import type { LifelineKind } from "./lifelines";
import type { StatBonuses } from "./progression";

export interface Item {
  readonly id: string;
  readonly name: string;
  readonly nameEn: string;
  readonly bonus: Partial<StatBonuses>;
  readonly lifeline?: { readonly kind: LifelineKind; readonly charges: number };
  /** A charm fires on solving instead of adding a stat; a charm item's `bonus` is empty. */
  readonly charm?: CharmId;
}

export interface ItemView {
  readonly id: string;
  readonly name: string;
  readonly bonus: Partial<StatBonuses>;
  readonly lifeline?: { readonly kind: LifelineKind; readonly charges: number };
  readonly charm?: CharmId;
}

export function toItemView(item: Item, locale: Locale = DEFAULT_LOCALE): ItemView {
  return {
    id: item.id,
    name: locale === "en" ? item.nameEn : item.name,
    bonus: item.bonus,
    ...(item.lifeline !== undefined ? { lifeline: item.lifeline } : {}),
    ...(item.charm !== undefined ? { charm: item.charm } : {}),
  };
}

export type LootTier = "combat" | "elite" | "boss";

const COMMON_POOL: readonly Item[] = [
  { id: "sabie-ascutita", name: "Sabie ascuțită", nameEn: "Sharp Sword", bonus: { atk: 2 } },
  { id: "scut-de-stejar", name: "Scut de stejar", nameEn: "Oak Shield", bonus: { block: 3 } },
  { id: "potiune-de-viata", name: "Poțiune de viață", nameEn: "Life Potion", bonus: { maxHp: 6 } },
  { id: "amuleta", name: "Amuletă", nameEn: "Amulet", bonus: { heal: 2 } },
  {
    id: "pergament-indicii",
    name: "Pergament cu indicii",
    nameEn: "Scroll of Hints",
    bonus: {},
    lifeline: { kind: "hint", charges: 2 },
  },
  { id: "ochi-ager", name: "Ochi ager", nameEn: "Keen Eye", bonus: {}, lifeline: { kind: "fifty", charges: 1 } },
];

const BETTER_POOL: readonly Item[] = [
  { id: "coif-de-fier", name: "Coif de fier", nameEn: "Iron Helm", bonus: { maxHp: 4, block: 2 } },
  { id: "manusi-de-jar", name: "Mănuși de jar", nameEn: "Ember Gloves", bonus: { atk: 3, heal: 1 } },
  { id: "talisman-vechi", name: "Talisman vechi", nameEn: "Old Talisman", bonus: { block: 2, heal: 2 } },
  {
    id: "clopotel-fermecat",
    name: "Clopoțel fermecat",
    nameEn: "Enchanted Bell",
    bonus: {},
    lifeline: { kind: "skip", charges: 1 },
  },
];

const BETTER_POOL_CHANCE: Record<LootTier, number> = {
  combat: 0.15,
  elite: 0.45,
  boss: 0.6,
};

/**
 * Three offers. One of them is a charm the player doesn't own, always after an elite and with `CHARM_CHANCE` after a
 * common fight, drawn with its place in the row from `rng.fork("charm")`; the rest come from the item pools.
 */
export function rollLoot(
  rng: Rng,
  tier: LootTier,
  extraPool: readonly Item[] = [],
  ownedCharms: readonly CharmId[] = [],
): Item[] {
  const charmRng = rng.fork("charm");
  const unowned = CHARM_ITEMS.filter((item) => item.charm !== undefined && !ownedCharms.includes(item.charm));
  const charm = unowned.length > 0 && charmRng.nextFloat() < CHARM_CHANCE[tier] ? charmRng.pick(unowned) : null;
  const items = rollItems(rng, tier, extraPool, charm === null ? 3 : 2);
  if (charm === null) return items;
  const at = charmRng.int(0, items.length + 1);
  return [...items.slice(0, at), charm, ...items.slice(at)];
}

function rollItems(rng: Rng, tier: LootTier, extraPool: readonly Item[], count: number): Item[] {
  const betterChance = BETTER_POOL_CHANCE[tier];
  const betterPool: readonly Item[] = extraPool.length > 0 ? [...BETTER_POOL, ...extraPool] : BETTER_POOL;
  const chosen: Item[] = [];
  const chosenIds = new Set<string>();
  let guard = 0;
  while (chosen.length < count && guard < 200) {
    guard += 1;
    const pool = rng.nextFloat() < betterChance ? betterPool : COMMON_POOL;
    const candidate = rng.pick(pool);
    if (chosenIds.has(candidate.id)) continue;
    chosenIds.add(candidate.id);
    chosen.push(candidate);
  }
  return chosen;
}

export function foldItemBonus(stats: StatBonuses, bonus: Partial<StatBonuses>): StatBonuses {
  return {
    atk: stats.atk + (bonus.atk ?? 0),
    maxHp: stats.maxHp + (bonus.maxHp ?? 0),
    block: stats.block + (bonus.block ?? 0),
    heal: stats.heal + (bonus.heal ?? 0),
  };
}
