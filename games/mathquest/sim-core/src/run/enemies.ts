import type { EnemySprite, Grade, IntentKind } from "../combat/types";
import { DEFAULT_LOCALE, type Locale } from "../i18n";
import type { Zone } from "./map";

export type EnemyKind = "combat" | "elite" | "boss";

export interface EnemyArchetype {
  readonly name: string;
  readonly maxHp: number;
  readonly intentBase: number;
  readonly intentRoll: number;
  /** The moves the creature steps through in order, from a start drawn per fight, so a child can learn it. */
  readonly intentCycle: readonly IntentKind[];
  readonly title: string;
  readonly sprite: EnemySprite;
}

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  combat: {
    name: "Zmeu pui",
    maxHp: 24,
    intentBase: 3,
    intentRoll: 4,
    intentCycle: ["strike", "strike", "heavy"],
    title: "puiul balaurului",
    sprite: "dragon",
  },
  elite: {
    name: "Balaur",
    maxHp: 26,
    intentBase: 3,
    intentRoll: 3,
    intentCycle: ["strike", "guard", "heavy"],
    title: "balaurul cu multe capete",
    sprite: "balaur",
  },
  boss: {
    name: "Zmeu bătrân",
    maxHp: 32,
    intentBase: 3,
    intentRoll: 3,
    intentCycle: ["strike", "heavy", "guard", "strike"],
    title: "stăpânul bârlogului",
    sprite: "dragon",
  },
} as const;

/** The boss's class on the fixed ladder, and the run's top class when no class is picked. */
export const BOSS_GRADE: Grade = 4;

const ROSTER: {
  readonly combat: Readonly<Record<Zone, readonly [name: string, title: string, titleEn: string, sprite: EnemySprite]>>;
  readonly elite: Readonly<Record<Zone, readonly [name: string, title: string, titleEn: string, sprite: EnemySprite]>>;
} = {
  combat: {
    0: ["Zmeu pui", "puiul balaurului", "the dragon's whelp", "dragon"],
    1: ["Strigoi", "mortul viu", "the walking dead", "strigoi"],
    2: ["Căpcăun", "uriașul munților", "giant of the mountains", "capcaun"],
    3: ["Slugă de Zmeu", "sluga stăpânului", "the master's servant", "dragon"],
  },
  elite: {
    0: ["Muma Pădurii", "vrăjitoarea codrului", "witch of the forest", "muma"],
    1: ["Vârcolac", "fiara lunii", "beast of the moon", "varcolac"],
    2: ["Balaur", "balaurul cu multe capete", "the many-headed dragon", "balaur"],
    3: ["Zmeu", "zmeul din bârlog", "the dragon of the lair", "dragon"],
  },
};

const BOSS_TITLE_EN = "lord of the lair";

export function enemyFor(kind: EnemyKind, zone: Zone, locale: Locale = DEFAULT_LOCALE): EnemyArchetype {
  const base = ENEMY_ARCHETYPES[kind];
  if (kind === "boss") {
    return locale === "en" ? { ...base, title: BOSS_TITLE_EN } : base;
  }
  const [name, titleRo, titleEn, sprite] = ROSTER[kind][zone];
  return { ...base, name, title: locale === "en" ? titleEn : titleRo, sprite };
}
