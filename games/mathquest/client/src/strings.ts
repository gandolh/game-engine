import { masteryTier } from "@mathquest/sim-core";
import type {
  CharmId,
  CombatAction,
  EnemyResult,
  Grade,
  IntentKind,
  LifelineKind,
  Locale,
  MathTopic,
  NodeType,
  PlayerResult,
  StatBonuses,
  TopicMastery,
} from "@mathquest/sim-core";

export interface Strings {
  readonly title: string;

  readonly heroName: string;

  readonly actionLabel: Record<CombatAction, string>;

  /** The creature's next move, telegraphed in every phase while it lives: icon, number, one word. */
  intentLabel(kind: IntentKind, amount: number): string;
  /** Block on the hero or the creature, under its HP bar. */
  readonly blockPrefix: string;

  readonly submit: string;
  readonly backspace: string;
  readonly typedPlaceholder: string;

  readonly won: string;
  readonly lost: string;
  readonly restart: string;

  readonly continueLabel: string;
  readonly teachTitle: string;

  readonly gradeLabel: Record<Grade, string>;

  gradeReadout(grade: Grade): string;

  turnLabel(turn: number): string;

  playerResultCue(last: PlayerResult): string;

  enemyResultCue(last: EnemyResult, enemyName: string): string;

  readonly mapTitle: string;
  readonly warriorHpLabel: string;

  readonly zoneName: readonly string[];

  nodeLabel(type: NodeType, grade: Grade): string;

  readonly visitedPrefix: string;

  readonly legendTitle: string;
  readonly panHint: string;
  readonly legendLabel: Record<NodeType, string>;

  readonly mapMirrorLabel: string;
  mapMirrorInstructions(count: number): string;
  mapMirrorStatus(level: number, hp: number, maxHp: number, cleared: number): string;
  mapMirrorNode(index: number, total: number, zone: string, type: NodeType, grade: Grade): string;
  readonly mapMirrorNone: string;

  readonly runWon: string;
  readonly runLost: string;
  readonly newRun: string;

  runSummary(nodes: number, hp: number, maxHp: number): string;

  readonly levelUpTitle: string;

  readonly restTitle: string;
  readonly restHealLabel: (heal: number) => { label: string; desc: string };
  readonly restTrainLabel: { label: string; desc: string };

  readonly lootTitle: string;

  /** The class card before a run (brief 45). */
  readonly classTitle: string;
  readonly classLine: string;
  /** A class's button: `Clasa III`, with ` ★` once a run was won at it. */
  classButton(cls: Grade, won: boolean): string;
  readonly lootSkip: string;

  readonly statLabel: Record<keyof StatBonuses, string>;

  bonusSummary(bonus: Partial<StatBonuses>): string;

  levelLabel(level: number): string;
  xpLabel(xp: number, xpNext: number): string;

  readonly lifelineName: Record<LifelineKind, string>;

  readonly lifelineKey: Record<LifelineKind, string>;

  lifelineLabel(kind: LifelineKind, n: number): string;

  readonly hintPrefix: string;

  lifelineSummary(lifeline: { readonly kind: LifelineKind; readonly charges: number } | undefined): string;

  /** A charm's rule, shown on the loot card where an item's bonus goes. */
  readonly charmRule: Record<CharmId, string>;

  /** Ban de argint's count toward its double, under the hero's block. */
  fourthDoubleCount(n: number, every: number): string;

  readonly topicName: Record<MathTopic, string>;

  masteryLine(topic: MathTopic, m: TopicMastery): string;

  unlockedLoot(names: readonly string[]): string;
  readonly unlockedElites: string;
  nextUnlockLine(topic: MathTopic, correctLeft: number, itemName: string): string;

  masteryHudLabel(sum: number): string;

  readonly languageCode: Record<Locale, string>;
  readonly localeSwitchWarning: string;

  readonly localeSwitchNote: string;
}

export const STRINGS_RO: Strings = {
  title: "MateQuest — Cetatea Cifrelor",

  heroName: "Făt-Frumos",

  actionLabel: {
    attack: "Atacă",
    heal: "Vindecă",
    shield: "Scut",
  } satisfies Record<CombatAction, string>,

  intentLabel(kind: IntentKind, amount: number): string {
    switch (kind) {
      case "strike":
        return `† ${amount} lovitură`;
      case "heavy":
        return `★ ${amount} lovitură grea`;
      case "guard":
        return `◆ ${amount} apărare`;
    }
  },
  blockPrefix: "◆",

  submit: "Trimite",
  backspace: "←",
  typedPlaceholder: "?",

  won: "Victorie!",
  lost: "Înfrângere",
  restart: "Din nou",

  continueLabel: "Mai departe",
  teachTitle: "Învață:",

  gradeLabel: {
    1: "I",
    2: "II",
    3: "III",
    4: "IV",
  } satisfies Record<Grade, string>,

  gradeReadout(grade: Grade): string {
    return `Clasa: ${STRINGS_RO.gradeLabel[grade]}`;
  },

  turnLabel: (turn: number): string => `Tura ${turn}`,

  playerResultCue(last: PlayerResult): string {
    switch (last.kind) {
      case "none":
        return "";
      case "landed": {
        if (last.action === "attack") {
          return last.blocked > 0 ? `Lovitură! -${last.amount} (${last.blocked} blocat)` : `Lovitură! -${last.amount}`;
        }
        if (last.action === "heal") return `Vindecare! +${last.amount}`;
        return `Scut! +${last.amount} blocaj`;
      }
      case "fizzle":
        return "Ratat!";
    }
  },

  enemyResultCue(last: EnemyResult, enemyName: string): string {
    switch (last.kind) {
      case "none":
        return "";
      case "enemy_hit":
        return last.blocked > 0
          ? `${enemyName} lovește cu ${last.amount} (${last.blocked} blocat)`
          : `${enemyName} lovește cu ${last.amount}`;
      case "enemy_guard":
        return `${enemyName} se apără (◆ ${last.block})`;
    }
  },

  mapTitle: "Alege-ți drumul",
  warriorHpLabel: "Războinic",

  zoneName: ["Pădurea Adâncă", "Satul", "Munții Carpați", "Bârlogul Zmeului"] as const,

  nodeLabel(type: NodeType, grade: Grade): string {
    switch (type) {
      case "combat":
        return `† ${STRINGS_RO.gradeLabel[grade]}`;
      case "elite":
        return `★ Elită ${STRINGS_RO.gradeLabel[grade]}`;
      case "rest":
        return `♥ Odihnă`;
      case "boss":
        return `♠ Boss ${STRINGS_RO.gradeLabel[grade]}`;
    }
  },

  visitedPrefix: "✓",

  legendTitle: "Legendă:",
  panHint: "← → mută harta",
  legendLabel: {
    combat: "Luptă",
    elite: "Elită (greu)",
    rest: "Odihnă",
    boss: "Boss",
  } satisfies Record<NodeType, string>,

  mapMirrorLabel: "Harta călătoriei",
  mapMirrorInstructions(count: number): string {
    return count === 1
      ? "Un singur drum înainte. Apasă butonul de mai jos, sau tasta 1, ca să pornești."
      : `${String(count)} drumuri înainte. Alege unul cu butoanele de mai jos, sau cu tastele 1-${String(count)}.`;
  },
  mapMirrorStatus(level: number, hp: number, maxHp: number, cleared: number): string {
    return `Nivelul ${String(level)}. Viață ${String(hp)} din ${String(maxHp)}. Locuri trecute: ${String(cleared)}.`;
  },
  mapMirrorNode(index: number, total: number, zone: string, type: NodeType, grade: Grade): string {
    const what =
      type === "rest"
        ? STRINGS_RO.legendLabel.rest
        : `${STRINGS_RO.legendLabel[type]}, ${STRINGS_RO.gradeLabel[grade]}`;
    return `Drumul ${String(index)} din ${String(total)}: ${what}. Zona: ${zone}.`;
  },
  mapMirrorNone: "Niciun drum disponibil.",

  runWon: "Ai învins!",
  runLost: "Ai pierdut",
  newRun: "Rulare nouă",

  runSummary(nodes: number, hp: number, maxHp: number): string {
    return `${nodes} noduri vizitate — PS Războinic: ${hp}/${maxHp}`;
  },

  levelUpTitle: "Ai avansat!",

  restTitle: "Odihnă",
  restHealLabel: (heal: number) => ({ label: "Odihnește-te", desc: `+${heal} PS` }),
  restTrainLabel: { label: "Antrenează-te", desc: "Alege o îmbunătățire" },

  lootTitle: "Pradă!",

  classTitle: "Alege clasa",
  classLine: "Lupta finală e la clasa aleasă",
  classButton(cls: Grade, won: boolean): string {
    return `Clasa ${STRINGS_RO.gradeLabel[cls]}${won ? " ★" : ""}`;
  },
  lootSkip: "Sari peste",

  statLabel: {
    atk: "Atac",
    maxHp: "PS",
    block: "Blocaj",
    heal: "Vindecare",
  } satisfies Record<keyof StatBonuses, string>,

  bonusSummary(bonus: Partial<StatBonuses>): string {
    const parts: string[] = [];
    if ((bonus.atk ?? 0) !== 0) parts.push(`+${bonus.atk} ${STRINGS_RO.statLabel.atk}`);
    if ((bonus.maxHp ?? 0) !== 0) parts.push(`+${bonus.maxHp} ${STRINGS_RO.statLabel.maxHp}`);
    if ((bonus.block ?? 0) !== 0) parts.push(`+${bonus.block} ${STRINGS_RO.statLabel.block}`);
    if ((bonus.heal ?? 0) !== 0) parts.push(`+${bonus.heal} ${STRINGS_RO.statLabel.heal}`);
    return parts.join(", ");
  },

  levelLabel(level: number): string {
    return `Nivel ${level}`;
  },
  xpLabel(xp: number, xpNext: number): string {
    return `XP ${xp}/${xpNext}`;
  },

  lifelineName: {
    hint: "Indiciu",
    fifty: "50-50",
    skip: "Sări",
  } satisfies Record<LifelineKind, string>,

  lifelineKey: { hint: "H", fifty: "F", skip: "S" },

  lifelineLabel(kind: LifelineKind, n: number): string {
    return `[${STRINGS_RO.lifelineKey[kind]}] ${STRINGS_RO.lifelineName[kind]} (${n})`;
  },

  hintPrefix: "Indiciu:",

  lifelineSummary(lifeline: { readonly kind: LifelineKind; readonly charges: number } | undefined): string {
    if (lifeline === undefined) return "";
    return `+${lifeline.charges} ${STRINGS_RO.lifelineName[lifeline.kind]}`;
  },

  charmRule: {
    "fourth-double": "Al 4-lea răspuns bun: dublu",
    "first-strong": "Primul răspuns bun din luptă: +4",
    "mend-on-solve": "Fiecare răspuns bun: +1 PS",
    "shield-mends": "Scut reușit: și +2 PS",
    comeback: "După o greșeală, următorul bun: +4",
  },

  fourthDoubleCount(n: number, every: number): string {
    return `Ban de argint ${n}/${every}`;
  },

  topicName: {
    addition: "Adunare",
    subtraction: "Scădere",
    multiplication: "Înmulțire",
    comparison: "Comparare",
  } satisfies Record<MathTopic, string>,

  masteryLine(topic: MathTopic, m: TopicMastery): string {
    return `${STRINGS_RO.topicName[topic]}: ${m.correct}/${m.attempts} · Nivel ${masteryTier(m.correct)}`;
  },

  unlockedLoot: (names: readonly string[]): string => `Nou în pradă: ${names.join(", ")}`,
  unlockedElites: "De la următoarea rulare apar lupte de elită",
  nextUnlockLine(topic: MathTopic, correctLeft: number, itemName: string): string {
    const one = { addition: "adunare", subtraction: "scădere", multiplication: "înmulțire", comparison: "comparație" };
    const many = { addition: "adunări", subtraction: "scăderi", multiplication: "înmulțiri", comparison: "comparații" };
    if (correctLeft === 1) return `Încă o ${one[topic]} corectă: ${itemName}`;
    return `Încă ${correctLeft} ${many[topic]} corecte: ${itemName}`;
  },

  masteryHudLabel(sum: number): string {
    return `Măiestrie: ${sum}/12`;
  },

  languageCode: { ro: "RO", en: "EN" } satisfies Record<Locale, string>,
  localeSwitchWarning: "(repornește rulajul)",

  localeSwitchNote: "Schimbarea limbii repornește drumul curent (progresul e păstrat)",
};

export const STRINGS_EN: Strings = {
  title: "MateQuest — Citadel of Numbers",

  heroName: "Făt-Frumos",

  actionLabel: {
    attack: "Attack",
    heal: "Heal",
    shield: "Shield",
  } satisfies Record<CombatAction, string>,

  intentLabel(kind: IntentKind, amount: number): string {
    switch (kind) {
      case "strike":
        return `† ${amount} hit`;
      case "heavy":
        return `★ ${amount} heavy hit`;
      case "guard":
        return `◆ ${amount} guard`;
    }
  },
  blockPrefix: "◆",

  submit: "Submit",
  backspace: "←",
  typedPlaceholder: "?",

  won: "Victory!",
  lost: "Defeat",
  restart: "Again",

  continueLabel: "Continue",
  teachTitle: "Learn:",

  gradeLabel: {
    1: "I",
    2: "II",
    3: "III",
    4: "IV",
  } satisfies Record<Grade, string>,

  gradeReadout(grade: Grade): string {
    return `Grade: ${STRINGS_EN.gradeLabel[grade]}`;
  },

  turnLabel: (turn: number): string => `Turn ${turn}`,

  playerResultCue(last: PlayerResult): string {
    switch (last.kind) {
      case "none":
        return "";
      case "landed": {
        if (last.action === "attack") {
          return last.blocked > 0 ? `Hit! -${last.amount} (${last.blocked} blocked)` : `Hit! -${last.amount}`;
        }
        if (last.action === "heal") return `Healed! +${last.amount}`;
        return `Shield! +${last.amount} block`;
      }
      case "fizzle":
        return "Missed!";
    }
  },

  enemyResultCue(last: EnemyResult, enemyName: string): string {
    switch (last.kind) {
      case "none":
        return "";
      case "enemy_hit":
        return last.blocked > 0
          ? `${enemyName} hits for ${last.amount} (${last.blocked} blocked)`
          : `${enemyName} hits for ${last.amount}`;
      case "enemy_guard":
        return `${enemyName} guards (◆ ${last.block})`;
    }
  },

  mapTitle: "Choose your path",
  warriorHpLabel: "Warrior",

  zoneName: ["Deep Forest", "The Village", "Carpathian Peaks", "The Dragon's Lair"] as const,

  nodeLabel(type: NodeType, grade: Grade): string {
    switch (type) {
      case "combat":
        return `† ${STRINGS_EN.gradeLabel[grade]}`;
      case "elite":
        return `★ Elite ${STRINGS_EN.gradeLabel[grade]}`;
      case "rest":
        return `♥ Rest`;
      case "boss":
        return `♠ Boss ${STRINGS_EN.gradeLabel[grade]}`;
    }
  },

  visitedPrefix: "✓",

  legendTitle: "Legend:",
  panHint: "← → pan the map",
  legendLabel: {
    combat: "Fight",
    elite: "Elite (hard)",
    rest: "Rest",
    boss: "Boss",
  } satisfies Record<NodeType, string>,

  mapMirrorLabel: "Journey map",
  mapMirrorInstructions(count: number): string {
    return count === 1
      ? "One path ahead. Press the button below, or the 1 key, to set off."
      : `${String(count)} paths ahead. Choose one with the buttons below, or keys 1 to ${String(count)}.`;
  },
  mapMirrorStatus(level: number, hp: number, maxHp: number, cleared: number): string {
    return `Level ${String(level)}. Health ${String(hp)} of ${String(maxHp)}. Places cleared: ${String(cleared)}.`;
  },
  mapMirrorNode(index: number, total: number, zone: string, type: NodeType, grade: Grade): string {
    const what =
      type === "rest"
        ? STRINGS_EN.legendLabel.rest
        : `${STRINGS_EN.legendLabel[type]}, ${STRINGS_EN.gradeLabel[grade]}`;
    return `Path ${String(index)} of ${String(total)}: ${what}. Zone: ${zone}.`;
  },
  mapMirrorNone: "No path available.",

  runWon: "You won!",
  runLost: "You lost",
  newRun: "New run",

  runSummary(nodes: number, hp: number, maxHp: number): string {
    return `${nodes} nodes visited — Warrior HP: ${hp}/${maxHp}`;
  },

  levelUpTitle: "Level up!",

  restTitle: "Rest",
  restHealLabel: (heal: number) => ({ label: "Rest", desc: `+${heal} HP` }),
  restTrainLabel: { label: "Train", desc: "Pick one upgrade" },

  lootTitle: "Loot!",

  classTitle: "Choose your class",
  classLine: "The final fight is at the class you pick",
  classButton(cls: Grade, won: boolean): string {
    return `Class ${STRINGS_EN.gradeLabel[cls]}${won ? " ★" : ""}`;
  },
  lootSkip: "Skip",

  statLabel: {
    atk: "Attack",
    maxHp: "HP",
    block: "Block",
    heal: "Heal",
  } satisfies Record<keyof StatBonuses, string>,

  bonusSummary(bonus: Partial<StatBonuses>): string {
    const parts: string[] = [];
    if ((bonus.atk ?? 0) !== 0) parts.push(`+${bonus.atk} ${STRINGS_EN.statLabel.atk}`);
    if ((bonus.maxHp ?? 0) !== 0) parts.push(`+${bonus.maxHp} ${STRINGS_EN.statLabel.maxHp}`);
    if ((bonus.block ?? 0) !== 0) parts.push(`+${bonus.block} ${STRINGS_EN.statLabel.block}`);
    if ((bonus.heal ?? 0) !== 0) parts.push(`+${bonus.heal} ${STRINGS_EN.statLabel.heal}`);
    return parts.join(", ");
  },

  levelLabel(level: number): string {
    return `Level ${level}`;
  },
  xpLabel(xp: number, xpNext: number): string {
    return `XP ${xp}/${xpNext}`;
  },

  lifelineName: {
    hint: "Hint",
    fifty: "50-50",
    skip: "Skip",
  } satisfies Record<LifelineKind, string>,

  lifelineKey: { hint: "H", fifty: "F", skip: "S" },

  lifelineLabel(kind: LifelineKind, n: number): string {
    return `[${STRINGS_EN.lifelineKey[kind]}] ${STRINGS_EN.lifelineName[kind]} (${n})`;
  },

  hintPrefix: "Hint:",

  lifelineSummary(lifeline: { readonly kind: LifelineKind; readonly charges: number } | undefined): string {
    if (lifeline === undefined) return "";
    return `+${lifeline.charges} ${STRINGS_EN.lifelineName[lifeline.kind]}`;
  },

  charmRule: {
    "fourth-double": "Every 4th right answer: double",
    "first-strong": "First right answer each fight: +4",
    "mend-on-solve": "Each right answer: +1 HP",
    "shield-mends": "Landed Shield: also +2 HP",
    comeback: "After a miss, the next right answer: +4",
  },

  fourthDoubleCount(n: number, every: number): string {
    return `Silver Coin ${n}/${every}`;
  },

  topicName: {
    addition: "Addition",
    subtraction: "Subtraction",
    multiplication: "Multiplication",
    comparison: "Comparison",
  } satisfies Record<MathTopic, string>,

  masteryLine(topic: MathTopic, m: TopicMastery): string {
    return `${STRINGS_EN.topicName[topic]}: ${m.correct}/${m.attempts} · Level ${masteryTier(m.correct)}`;
  },

  unlockedLoot: (names: readonly string[]): string => `New in the loot: ${names.join(", ")}`,
  unlockedElites: "Elite fights appear from the next run",
  nextUnlockLine(topic: MathTopic, correctLeft: number, itemName: string): string {
    const one = {
      addition: "addition",
      subtraction: "subtraction",
      multiplication: "multiplication",
      comparison: "comparison",
    };
    const word = correctLeft === 1 ? one[topic] : `${one[topic]}s`;
    return `${correctLeft} more correct ${word}: ${itemName}`;
  },

  masteryHudLabel(sum: number): string {
    return `Mastery: ${sum}/12`;
  },

  languageCode: { ro: "RO", en: "EN" } satisfies Record<Locale, string>,
  localeSwitchWarning: "(restarts the run)",

  localeSwitchNote: "Switching language restarts the current run (progress is kept)",
};

export function getStrings(locale?: Locale): Strings {
  return locale === "en" ? STRINGS_EN : STRINGS_RO;
}
