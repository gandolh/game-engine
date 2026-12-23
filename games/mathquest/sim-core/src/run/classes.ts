import type { Grade } from "../combat/types";

/**
 * The player's class record: the class picked last, and every class a run was won at. All four classes are open from
 * the start; a won class only earns its star.
 */
export interface ClassRecord {
  readonly last: Grade;
  readonly won: readonly Grade[];
}

export const ALL_CLASSES: readonly Grade[] = [1, 2, 3, 4];

export const FRESH_CLASS_RECORD: ClassRecord = { last: 1, won: [] };

/** Where the client keeps the record; the mastery store keeps its own key. */
export const CLASS_RECORD_STORAGE_KEY = "mathquest.classes.v1";

export function isClass(value: unknown): value is Grade {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

function sortedClasses(classes: readonly Grade[]): Grade[] {
  return ALL_CLASSES.filter((c) => classes.includes(c));
}

/** Reads a stored record and keeps what is sound: a bad `last` reads as I, bad `won` entries are dropped. */
export function parseClassRecord(raw: string | null): ClassRecord {
  if (raw === null) return FRESH_CLASS_RECORD;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return FRESH_CLASS_RECORD;
  }
  if (typeof parsed !== "object" || parsed === null) return FRESH_CLASS_RECORD;
  const last = "last" in parsed ? parsed.last : undefined;
  const won = "won" in parsed ? parsed.won : undefined;
  return {
    last: isClass(last) ? last : FRESH_CLASS_RECORD.last,
    won: Array.isArray(won) ? sortedClasses(won.filter(isClass)) : [],
  };
}

/** Joins the stored record with the one being saved: every class won in either, and the `last` of the one being saved. */
export function mergeClassRecords(stored: ClassRecord, saved: ClassRecord): ClassRecord {
  return { last: saved.last, won: sortedClasses([...stored.won, ...saved.won]) };
}

export function markClassWon(record: ClassRecord, cls: Grade): ClassRecord {
  return record.won.includes(cls) ? record : { ...record, won: sortedClasses([...record.won, cls]) };
}
