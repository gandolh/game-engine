import type { Rng } from "@engine/core";
import type { Grade } from "../combat/types";
import { DEFAULT_LOCALE, type Locale } from "../i18n";

export interface StatBonuses {
  readonly atk: number;
  readonly maxHp: number;
  readonly block: number;
  readonly heal: number;
}

export const ZERO_STATS: StatBonuses = { atk: 0, maxHp: 0, block: 0, heal: 0 };

export function xpForSolve(grade: Grade): number {
  return grade;
}

export function xpToNext(level: number): number {
  return 5 * level;
}

export type UpgradeKind = "hp" | "atk" | "block" | "heal";

const HP_UPGRADE_AMOUNT = 6;
const ATK_UPGRADE_AMOUNT = 2;
const BLOCK_UPGRADE_AMOUNT = 3;
const HEAL_UPGRADE_AMOUNT = 3;

export const UPGRADES: Record<UpgradeKind, { readonly apply: (s: StatBonuses) => StatBonuses }> = {
  hp: { apply: (s) => ({ ...s, maxHp: s.maxHp + HP_UPGRADE_AMOUNT }) },
  atk: { apply: (s) => ({ ...s, atk: s.atk + ATK_UPGRADE_AMOUNT }) },
  block: { apply: (s) => ({ ...s, block: s.block + BLOCK_UPGRADE_AMOUNT }) },
  heal: { apply: (s) => ({ ...s, heal: s.heal + HEAL_UPGRADE_AMOUNT }) },
};

const ALL_UPGRADE_KINDS: readonly UpgradeKind[] = ["hp", "atk", "block", "heal"];

export interface UpgradeOffer {
  readonly kind: UpgradeKind;
  readonly label: string;
  readonly desc: string;
}

const UPGRADE_TEXT: Record<UpgradeKind, { readonly label: string; readonly desc: string }> = {
  hp: { label: "Elixir de viață", desc: `+${HP_UPGRADE_AMOUNT} PS maxime (vindecă acum)` },
  atk: { label: "Antrenament de luptă", desc: `+${ATK_UPGRADE_AMOUNT} daune la Atacă` },
  block: { label: "Tehnică de apărare", desc: `+${BLOCK_UPGRADE_AMOUNT} blocaj la Scut` },
  heal: { label: "Meditație tămăduitoare", desc: `+${HEAL_UPGRADE_AMOUNT} vindecare la Vindecă` },
};

const UPGRADE_TEXT_EN: Record<UpgradeKind, { readonly label: string; readonly desc: string }> = {
  hp: { label: "Life Elixir", desc: `+${HP_UPGRADE_AMOUNT} max HP (heals now)` },
  atk: { label: "Combat Training", desc: `+${ATK_UPGRADE_AMOUNT} damage to Attack` },
  block: { label: "Defense Technique", desc: `+${BLOCK_UPGRADE_AMOUNT} block to Shield` },
  heal: { label: "Healing Meditation", desc: `+${HEAL_UPGRADE_AMOUNT} healing to Heal` },
};

export function describeUpgrade(kind: UpgradeKind, locale: Locale = DEFAULT_LOCALE): UpgradeOffer {
  return { kind, ...(locale === "en" ? UPGRADE_TEXT_EN : UPGRADE_TEXT)[kind] };
}

export function offerUpgrades(rng: Rng, count = 2): UpgradeKind[] {
  const idx = [...ALL_UPGRADE_KINDS];
  for (let i = idx.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    const tmp = idx[i]!;
    idx[i] = idx[j]!;
    idx[j] = tmp;
  }
  return idx.slice(0, Math.min(count, idx.length));
}
