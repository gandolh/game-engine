import type { MathTopic } from "../combat/types";
import type { Item } from "./item";

export interface TopicMastery {
  readonly correct: number;
  readonly attempts: number;
}

export interface MasteryStore {
  readonly version: number;
  readonly topics: Record<MathTopic, TopicMastery>;
  readonly blueprints: readonly string[];
}

export const MASTERY_STORE_VERSION = 1;

export const MASTERY_STORAGE_KEY = "mathquest.mastery.v1";

const ALL_TOPICS: readonly MathTopic[] = ["addition", "subtraction", "multiplication", "comparison"];

const ZERO_TOPIC: TopicMastery = { correct: 0, attempts: 0 };

export const EMPTY_MASTERY_STORE: MasteryStore = {
  version: MASTERY_STORE_VERSION,
  topics: {
    addition: ZERO_TOPIC,
    subtraction: ZERO_TOPIC,
    multiplication: ZERO_TOPIC,
    comparison: ZERO_TOPIC,
  },
  blueprints: [],
};

export const MASTERY_TIER_THRESHOLDS = [5, 15, 30] as const;

export function masteryTier(correct: number): 0 | 1 | 2 | 3 {
  if (correct >= MASTERY_TIER_THRESHOLDS[2]) return 3;
  if (correct >= MASTERY_TIER_THRESHOLDS[1]) return 2;
  if (correct >= MASTERY_TIER_THRESHOLDS[0]) return 1;
  return 0;
}

export function masteryPct(m: TopicMastery): number {
  return m.attempts > 0 ? m.correct / m.attempts : 0;
}

export function overallMasteryTier(store: MasteryStore): number {
  let sum = 0;
  for (const topic of ALL_TOPICS) sum += masteryTier(store.topics[topic].correct);
  return sum;
}

export const ELITE_UNLOCK_TIER = 2;

export const BLUEPRINTS: Record<MathTopic, { readonly id: string; readonly item: Item }> = {
  addition: {
    id: "bp-adunare",
    item: { id: "sabie-de-maestru", name: "Sabie de maestru", nameEn: "Master's Sword", bonus: { atk: 4 } },
  },
  subtraction: {
    id: "bp-scadere",
    item: { id: "platosa-de-fier", name: "Platoșă de fier", nameEn: "Iron Plate", bonus: { block: 4, maxHp: 4 } },
  },
  multiplication: {
    id: "bp-inmultire",
    item: { id: "ciocan-de-razboi", name: "Ciocan de război", nameEn: "War Hammer", bonus: { atk: 4, heal: 3 } },
  },
  comparison: {
    id: "bp-comparare",
    item: {
      id: "ochelarii-intelepciunii",
      name: "Ochelarii înțelepciunii",
      nameEn: "Spectacles of Wisdom",
      bonus: {},
      lifeline: { kind: "hint", charges: 3 },
    },
  },
};

export function blueprintItemsFor(blueprints: readonly string[]): Item[] {
  const byId = new Map(ALL_TOPICS.map((topic) => [BLUEPRINTS[topic].id, BLUEPRINTS[topic].item] as const));
  const items: Item[] = [];
  for (const id of blueprints) {
    const item = byId.get(id);
    if (item !== undefined) items.push(item);
  }
  return items;
}

/** The blueprint closest to unlocking, among `topics` (every topic by default: a run's class may ask fewer). */
export function nextBlueprintUnlock(
  store: MasteryStore,
  topics: readonly MathTopic[] = ALL_TOPICS,
): { readonly topic: MathTopic; readonly correctLeft: number } | null {
  let best: { topic: MathTopic; correctLeft: number } | null = null;
  for (const topic of topics) {
    if (store.blueprints.includes(BLUEPRINTS[topic].id)) continue;
    const correctLeft = Math.max(0, MASTERY_TIER_THRESHOLDS[1] - store.topics[topic].correct);
    if (best === null || correctLeft < best.correctLeft) best = { topic, correctLeft };
  }
  return best;
}

export function foldTopicOutcomes(store: MasteryStore, outcomes: Record<MathTopic, TopicMastery>): MasteryStore {
  const topics: Record<MathTopic, TopicMastery> = {
    addition: ZERO_TOPIC,
    subtraction: ZERO_TOPIC,
    multiplication: ZERO_TOPIC,
    comparison: ZERO_TOPIC,
  };
  for (const topic of ALL_TOPICS) {
    const prev = store.topics[topic];
    const delta = outcomes[topic];
    topics[topic] = { correct: prev.correct + delta.correct, attempts: prev.attempts + delta.attempts };
  }

  const unlocked = new Set(store.blueprints);
  for (const topic of ALL_TOPICS) {
    if (masteryTier(topics[topic].correct) >= 2) unlocked.add(BLUEPRINTS[topic].id);
  }

  return { version: store.version, topics, blueprints: [...unlocked].sort() };
}

/**
 * Joins two tabs' records: per topic the pair with more right answers, on a tie the one with more attempts, and every
 * blueprint of both. Counts aren't added up: both tabs started from the same record.
 */
export function mergeMastery(a: MasteryStore, b: MasteryStore): MasteryStore {
  const topics: Record<MathTopic, TopicMastery> = { ...a.topics };
  for (const topic of ALL_TOPICS) {
    const mine = a.topics[topic];
    const theirs = b.topics[topic];
    const higher = theirs.correct - mine.correct || theirs.attempts - mine.attempts;
    if (higher > 0) topics[topic] = theirs;
  }
  return { version: b.version, topics, blueprints: [...new Set([...a.blueprints, ...b.blueprints])].sort() };
}

export function parseMasteryStore(raw: string | null): MasteryStore {
  if (raw === null) return EMPTY_MASTERY_STORE;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY_MASTERY_STORE;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return EMPTY_MASTERY_STORE;
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== MASTERY_STORE_VERSION) return EMPTY_MASTERY_STORE;

  const rawTopics = obj.topics;
  if (typeof rawTopics !== "object" || rawTopics === null || Array.isArray(rawTopics)) return EMPTY_MASTERY_STORE;
  const topicsObj = rawTopics as Record<string, unknown>;

  const topics: Record<MathTopic, TopicMastery> = {
    addition: ZERO_TOPIC,
    subtraction: ZERO_TOPIC,
    multiplication: ZERO_TOPIC,
    comparison: ZERO_TOPIC,
  };
  for (const topic of ALL_TOPICS) {
    const t = topicsObj[topic];
    if (typeof t !== "object" || t === null || Array.isArray(t)) return EMPTY_MASTERY_STORE;
    const tObj = t as Record<string, unknown>;
    const correct = tObj.correct;
    const attempts = tObj.attempts;
    if (typeof correct !== "number" || !Number.isFinite(correct)) return EMPTY_MASTERY_STORE;
    if (typeof attempts !== "number" || !Number.isFinite(attempts)) return EMPTY_MASTERY_STORE;
    topics[topic] = { correct, attempts };
  }

  const rawBlueprints = obj.blueprints;
  if (!Array.isArray(rawBlueprints)) return EMPTY_MASTERY_STORE;
  const blueprints = [...new Set(rawBlueprints.filter((b): b is string => typeof b === "string"))].sort();

  return { version: MASTERY_STORE_VERSION, topics, blueprints };
}
