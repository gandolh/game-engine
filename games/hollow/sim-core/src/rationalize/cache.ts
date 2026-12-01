import type { Rationalizer, RationalizerRequest, RationalizerResult } from "./types";
import { candidateFingerprint } from "./validate";

export interface RationalizerCacheEntry {
  readonly response: unknown;
  readonly error?: string | undefined;
}

export interface RationalizerCacheData {
  readonly version: 1;
  readonly entries: Readonly<Record<string, readonly RationalizerCacheEntry[]>>;
}

export const CACHE_MISS_ERROR_PREFIX = "rationalizer-cache-miss:";

export function isCacheMissError(error: string | undefined): boolean {
  return error !== undefined && error.startsWith(CACHE_MISS_ERROR_PREFIX);
}

function stableStringify(value: unknown): string {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v)).join(",")}]`;
  const obj = value as Readonly<Record<string, unknown>>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

export function deriveCacheKey(request: RationalizerRequest): string {
  return stableStringify({
    candidates: candidateFingerprint(request.candidates),
    bdiChoiceIndex: request.bdiChoiceIndex,
    genome: request.genome,
    beliefs: request.beliefs,
    needs: request.needs,
    relationships: request.relationships,
    standing: request.standing,
    ...(request.site === "social" ? {} : { site: request.site, decision: request.decision ?? {} }),
  });
}

export function createRecordingRationalizer(
  wrapped: Rationalizer,
): Rationalizer & { snapshot(): RationalizerCacheData } {
  const entries = new Map<string, RationalizerCacheEntry[]>();

  return {
    name: wrapped.name,
    submit(request: RationalizerRequest): void {
      wrapped.submit(request);
    },
    poll(): readonly RationalizerResult[] {
      const results = wrapped.poll();
      for (const result of results) {
        const key = deriveCacheKey(result.request);
        const entry: RationalizerCacheEntry =
          result.error !== undefined
            ? { response: result.response, error: result.error }
            : { response: result.response };
        const bucket = entries.get(key);
        if (bucket) bucket.push(entry);
        else entries.set(key, [entry]);
      }
      return results;
    },
    snapshot(): RationalizerCacheData {
      const out: Record<string, readonly RationalizerCacheEntry[]> = {};
      for (const [key, bucket] of entries) out[key] = bucket.slice();
      return { version: 1, entries: out };
    },
  };
}

export function createReplayingRationalizer(
  data: RationalizerCacheData,
  opts: { readonly name?: string } = {},
): Rationalizer & { readonly missCount: number; readonly missedKeys: readonly string[] } {
  const queues = new Map<string, RationalizerCacheEntry[]>();
  for (const [key, bucket] of Object.entries(data.entries)) queues.set(key, bucket.slice());

  let mailbox: RationalizerResult[] = [];
  let missCount = 0;
  const missedKeys: string[] = [];

  return {
    name: opts.name ?? "replay",
    submit(request: RationalizerRequest): void {
      const key = deriveCacheKey(request);
      const entry = queues.get(key)?.shift();
      if (entry !== undefined) {
        mailbox.push(
          entry.error !== undefined
            ? { request, response: entry.response, error: entry.error }
            : { request, response: entry.response },
        );
        return;
      }
      missCount++;
      missedKeys.push(key);
      mailbox.push({
        request,
        response: null,
        error: `${CACHE_MISS_ERROR_PREFIX} no recorded response for this decision`,
      });
    },
    poll(): readonly RationalizerResult[] {
      const batch = mailbox;
      mailbox = [];
      return batch;
    },
    get missCount(): number {
      return missCount;
    },
    get missedKeys(): readonly string[] {
      return missedKeys.slice();
    },
  };
}
