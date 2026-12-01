import { describe, it, expect } from "vitest";
import { bootstrapHollowSim, type HollowSimOptions } from "../sim-bootstrap";
import { createStubRationalizer } from "./stub";
import type { Rationalizer, RationalizerRequest } from "./types";
import type { RationalizerDecision } from "./seam";
import {
  createRecordingRationalizer,
  createReplayingRationalizer,
  deriveCacheKey,
  isCacheMissError,
  type RationalizerCacheData,
} from "./cache";

function makeRequest(overrides: Partial<RationalizerRequest> = {}): RationalizerRequest {
  return {
    site: "social",
    agentId: 1,
    tick: 100,
    genome: {
      behavior: { greed: 0.4 },
      aptitude: {},
      appearance: { height: 1, build: 1, skinTone: "skin", hairTone: "hairBlack" },
    },
    beliefs: {},
    needs: { food: 0.5 },
    relationships: [],
    standing: { communityId: null, memberCount: 0, standing: null, isLeader: false },
    candidates: [
      { index: 0, kind: "steal", data: { targetId: 4, good: "food", amount: 5 }, score: 0.7 },
      { index: 1, kind: "gift", data: { targetId: 2, good: "food", amount: 2 }, score: 0.5 },
    ],
    bdiChoiceIndex: 0,
    candidateFingerprint: "unused-by-deriveCacheKey",
    ...overrides,
  };
}

describe("deriveCacheKey", () => {
  it("is stable for identical decision content", () => {
    expect(deriveCacheKey(makeRequest())).toBe(deriveCacheKey(makeRequest()));
  });

  it("ignores `tick` — the same decision at two different ticks is one key", () => {
    expect(deriveCacheKey(makeRequest({ tick: 1 }))).toBe(deriveCacheKey(makeRequest({ tick: 999_999 })));
  });

  it("ignores `agentId` — two agents facing the identical situation share a key", () => {
    expect(deriveCacheKey(makeRequest({ agentId: 1 }))).toBe(deriveCacheKey(makeRequest({ agentId: 2 })));
  });

  it("changes when the candidate set differs", () => {
    const other = makeRequest({
      candidates: [{ index: 0, kind: "steal", data: { targetId: 4, good: "food", amount: 999 }, score: 0.7 }],
    });
    expect(deriveCacheKey(makeRequest())).not.toBe(deriveCacheKey(other));
  });

  it("changes when the BDI default differs", () => {
    expect(deriveCacheKey(makeRequest({ bdiChoiceIndex: 0 }))).not.toBe(
      deriveCacheKey(makeRequest({ bdiChoiceIndex: 1 })),
    );
  });

  it("changes when needs, beliefs, relationships or standing differ", () => {
    const base = deriveCacheKey(makeRequest());
    expect(deriveCacheKey(makeRequest({ needs: { food: 0.9 } }))).not.toBe(base);
    expect(deriveCacheKey(makeRequest({ beliefs: { starving: true } }))).not.toBe(base);
    expect(
      deriveCacheKey(
        makeRequest({
          relationships: [
            { peerId: 4, trust: 0.9, grudge: 0, sameHousehold: false, sameCommunity: true, isCandidateTarget: true },
          ],
        }),
      ),
    ).not.toBe(base);
    expect(
      deriveCacheKey(makeRequest({ standing: { communityId: 3, memberCount: 5, standing: 0.2, isLeader: true } })),
    ).not.toBe(base);
  });
});

describe("createReplayingRationalizer", () => {
  it("serves recorded responses FIFO per key, echoes the request verbatim, and misses explicitly once the queue is empty", () => {
    const reqA = makeRequest({ agentId: 1 });
    const reqB = makeRequest({ agentId: 2 });
    const reqC = makeRequest({ agentId: 3, tick: 555 });
    const key = deriveCacheKey(reqA);
    const data: RationalizerCacheData = {
      version: 1,
      entries: {
        [key]: [
          { response: { choiceIndex: 0, rationale: "first" } },
          { response: { choiceIndex: null, rationale: "second" } },
        ],
      },
    };
    const replay = createReplayingRationalizer(data);

    replay.submit(reqA);
    replay.submit(reqB);
    replay.submit(reqC);
    const results = replay.poll();

    expect(results).toHaveLength(3);
    expect(results[0]?.request).toBe(reqA);
    expect(results[0]?.response).toEqual({ choiceIndex: 0, rationale: "first" });
    expect(results[0]?.error).toBeUndefined();
    expect(results[1]?.request).toBe(reqB);
    expect(results[1]?.response).toEqual({ choiceIndex: null, rationale: "second" });
    expect(results[2]?.request).toBe(reqC);
    expect(isCacheMissError(results[2]?.error)).toBe(true);

    expect(replay.missCount).toBe(1);
    expect(replay.missedKeys).toEqual([key]);

    expect(replay.poll()).toHaveLength(0);
  });

  it("round-trips through JSON.parse(JSON.stringify(...)) with identical replay behavior", () => {
    const req = makeRequest();
    const key = deriveCacheKey(req);
    const data: RationalizerCacheData = {
      version: 1,
      entries: { [key]: [{ response: { choiceIndex: 1, rationale: "r" } }] },
    };
    const roundTripped: RationalizerCacheData = JSON.parse(JSON.stringify(data));

    const replay = createReplayingRationalizer(roundTripped);
    replay.submit(req);
    const [result] = replay.poll();
    expect(result?.response).toEqual({ choiceIndex: 1, rationale: "r" });
    expect(result?.error).toBeUndefined();
  });
});

const PROFILE: HollowSimOptions = {
  seed: 1,
  population: 20,
  ticksPerDay: 20,
  childAdultTicks: 15,
  adultElderTicks: 200,
  oldAgeHazardBase: 0.006,
  oldAgeHazardPerTick: 0.0012,
  oldAgeHazardMax: 0.2,
  starvationDeathTicks: 120,
  pairbondTrustThreshold: 0.55,
  pairbondCompatThreshold: 0.2,
  pairbondProximityTiles: 12,
  birthWindowTicks: 20,
  birthChance: 0.6,
  birthFoodSecurityFraction: 0.3,
  gestationTicks: 10,
  birthPerCapitaFoodTarget: 6,
  foodNodeCount: 10,
  foodNodeMaxStock: 200,
  foodNodeRegenPerTick: 12,
};

const TICKS = 300;

interface RunOutput {
  readonly trace: string;
  readonly decisions: readonly RationalizerDecision[];
}

function run(rationalizer?: Rationalizer, ticks = TICKS): RunOutput {
  const sim = bootstrapHollowSim(rationalizer ? { ...PROFILE, rationalizer } : { ...PROFILE });
  const frames: string[] = [];
  const decisions: RationalizerDecision[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.tick();
    if (sim.rationalizer) decisions.push(...sim.rationalizer.drainDecisions());
    if (i % 10 === 0) frames.push(JSON.stringify(sim.getSnapshot()));
  }
  return { trace: frames.join("\n"), decisions };
}

function contrarianStub(): Rationalizer {
  return createStubRationalizer({
    respond: (req) => ({ choiceIndex: req.candidates.length - 1, rationale: "I prefer the other one" }),
  });
}

function countingRationalizer(inner: Rationalizer): Rationalizer & { readonly submitCount: number } {
  let count = 0;
  return {
    name: inner.name,
    submit(request) {
      count++;
      inner.submit(request);
    },
    poll() {
      return inner.poll();
    },
    get submitCount() {
      return count;
    },
  };
}

describe("createRecordingRationalizer is a transparent pass-through", () => {
  it("produces the same trace as talking to the wrapped provider directly", () => {
    const direct = run(createStubRationalizer());
    const recorder = createRecordingRationalizer(createStubRationalizer());
    const recorded = run(recorder);
    expect(recorded.trace).toBe(direct.trace);
  });
});

describe("record -> replay reproduces a run byte-identically", () => {
  it("replays every decision exactly and never calls the wrapped provider again", () => {
    const wrapped = countingRationalizer(contrarianStub());
    const recorder = createRecordingRationalizer(wrapped);

    const recorded = run(recorder);
    expect(recorded.decisions.length).toBeGreaterThan(0);
    expect(recorded.decisions.some((d) => d.outcome === "adopted")).toBe(true);
    const submitsAfterRecording = wrapped.submitCount;
    expect(submitsAfterRecording).toBeGreaterThan(0);

    const roundTripped: RationalizerCacheData = JSON.parse(JSON.stringify(recorder.snapshot()));

    const replay = createReplayingRationalizer(roundTripped, { name: wrapped.name });
    const replayed = run(replay);

    expect(wrapped.submitCount).toBe(submitsAfterRecording);

    expect(replayed.trace).toBe(recorded.trace);
    expect(replayed.decisions).toEqual(recorded.decisions);
    expect(replay.missCount).toBe(0);
  });
});

describe("a cache miss in replay is explicit, safe, and falls back to the BDI default", () => {
  it("never throws, logs a provider-error rejection, and reproduces the seam-OFF trace", () => {
    const off = run();
    const emptyCache: RationalizerCacheData = { version: 1, entries: {} };
    const replay = createReplayingRationalizer(emptyCache);

    const result = run(replay);

    expect(result.decisions.length).toBeGreaterThan(0);
    for (const d of result.decisions) {
      expect(d.outcome).toBe("rejected");
      expect(d.reason).toBe("provider-error");
    }
    expect(replay.missCount).toBeGreaterThanOrEqual(result.decisions.length);
    expect(result.trace).toBe(off.trace);
  });
});
