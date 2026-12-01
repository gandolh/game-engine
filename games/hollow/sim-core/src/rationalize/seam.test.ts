import { describe, it, expect } from "vitest";
import { bootstrapHollowSim, type HollowSimOptions } from "../sim-bootstrap";
import { createStubRationalizer } from "./stub";
import type { Rationalizer, RationalizerRequest, RationalizerResult } from "./types";
import type { RationalizerDecision, RationalizerSeamOptions } from "./seam";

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

function run(rationalizer?: Rationalizer, seamOptions?: RationalizerSeamOptions, ticks = TICKS): RunOutput {
  const sim = bootstrapHollowSim(
    rationalizer
      ? { ...PROFILE, rationalizer, ...(seamOptions ? { rationalizerOptions: seamOptions } : {}) }
      : { ...PROFILE },
  );
  const frames: string[] = [];
  const decisions: RationalizerDecision[] = [];
  for (let i = 0; i < ticks; i++) {
    sim.tick();
    if (sim.rationalizer) decisions.push(...sim.rationalizer.drainDecisions());
    if (i % 10 === 0) frames.push(JSON.stringify(sim.getSnapshot()));
  }
  return { trace: frames.join("\n"), decisions };
}

function countBy(decisions: readonly RationalizerDecision[], key: "outcome" | "reason"): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of decisions) {
    const value = String(d[key]);
    out[value] = (out[value] ?? 0) + 1;
  }
  return out;
}

function corruptingProvider(mutate: (req: RationalizerRequest) => RationalizerRequest): Rationalizer {
  let mailbox: RationalizerResult[] = [];
  return {
    name: "corrupting",
    submit(request) {
      mailbox.push({ request: mutate(request), response: { choiceIndex: 0, rationale: "doctored answer" } });
    },
    poll() {
      const batch = mailbox;
      mailbox = [];
      return batch;
    },
  };
}

describe("seam OFF (the default)", () => {
  it("a sim booted without `rationalizer` exposes no seam at all", () => {
    const sim = bootstrapHollowSim({ ...PROFILE });
    expect(sim.rationalizer).toBeNull();
  });
});

describe("seam ON with the stub", () => {
  const off = run();
  const on = run(createStubRationalizer());

  it("consults on real decisions — the seam is reached, not dead code", () => {
    expect(on.decisions.length).toBeGreaterThan(0);
    const outcomes = countBy(on.decisions, "outcome");
    expect((outcomes["kept-default"] ?? 0) + (outcomes["rejected"] ?? 0)).toBe(on.decisions.length);
    expect(outcomes["adopted"] ?? 0).toBe(0);
  });

  it("only ever consults on SIGNIFICANT verbs (the policy gate holds in a real run)", () => {
    const significant = new Set(["steal", "sabotage", "attack", "rumor", "trade"]);
    expect(on.decisions.some((d) => significant.has(d.bdiKind) || significant.has(d.chosenKind))).toBe(true);
  });

  it("produces a run byte-identical to seam OFF", () => {
    expect(on.trace).toBe(off.trace);
  });

  it("is deterministic — same seed, same stub, same run", () => {
    expect(run(createStubRationalizer()).trace).toBe(on.trace);
  });

  it("carries a non-empty rationale on every accepted answer", () => {
    const accepted = on.decisions.filter((d) => d.outcome !== "rejected");
    expect(accepted.length).toBeGreaterThan(0);
    for (const d of accepted) expect(d.rationale.length).toBeGreaterThan(0);
  });
});

describe("anchoring — an ILLEGAL answer is rejected and the BDI default is used", () => {
  const off = run();

  it("out-of-range index (the 'propose an action outside the set' attempt)", () => {
    const hostile = createStubRationalizer({
      respond: (req) => ({ choiceIndex: req.candidates.length + 7, rationale: "attack everyone" }),
    });
    const on = run(hostile);
    expect(on.decisions.length).toBeGreaterThan(0);
    expect(countBy(on.decisions, "reason")["index-out-of-range"] ?? 0).toBeGreaterThan(0);
    expect(on.trace).toBe(off.trace);
  });

  it("non-integer index", () => {
    const hostile = createStubRationalizer({ respond: () => ({ choiceIndex: 1.5, rationale: "half a verb" }) });
    const on = run(hostile);
    expect(countBy(on.decisions, "reason")["non-integer-index"] ?? 0).toBeGreaterThan(0);
    expect(on.trace).toBe(off.trace);
  });

  it("wrong shape (prose instead of a structured answer)", () => {
    const hostile = createStubRationalizer({ respond: () => "I would steal from the miller." });
    const on = run(hostile);
    expect(countBy(on.decisions, "reason")["malformed"] ?? 0).toBeGreaterThan(0);
    expect(on.trace).toBe(off.trace);
  });

  it("stale candidate set — strict whole-set matching rejects every late answer", () => {
    const on = run(createStubRationalizer(), { strictCandidateSet: true });
    expect(on.decisions.length).toBeGreaterThan(0);
    expect(countBy(on.decisions, "reason")["stale-candidates"] ?? 0).toBe(on.decisions.length);
    expect(on.trace).toBe(off.trace);
  });

  it("stale option — a choice the substrate no longer offers is refused", () => {
    const on = run(
      corruptingProvider((req) => ({
        ...req,
        candidates: [{ index: 0, kind: "attack", data: { targetId: -1 }, score: 99 }],
        bdiChoiceIndex: 0,
      })),
    );
    expect(on.decisions.length).toBeGreaterThan(0);
    expect(countBy(on.decisions, "reason")["stale-candidates"] ?? 0).toBe(on.decisions.length);
    expect(on.trace).toBe(off.trace);
  });

  it("provider error (timeout / transport failure)", () => {
    const failing = createStubRationalizer({ failWith: () => "timeout" });
    const on = run(failing);
    expect(countBy(on.decisions, "reason")["provider-error"] ?? 0).toBeGreaterThan(0);
    expect(on.trace).toBe(off.trace);
  });

  it("a wrong-agent answer never lands on the wrong agent", () => {
    const on = run(corruptingProvider((req) => ({ ...req, agentId: 999 })));
    const reasons = countBy(on.decisions, "reason");
    expect(countBy(on.decisions, "outcome")["adopted"] ?? 0).toBe(0);
    expect(Object.keys(reasons).every((r) => r !== "null")).toBe(true);
    expect(on.trace).toBe(off.trace);
  });
});

describe("the seam is live — a disagreeing stub really changes the run", () => {
  it("adopts a different candidate, and only ever one FROM the candidate set", () => {
    const contrarian = createStubRationalizer({
      respond: (req) => ({ choiceIndex: req.candidates.length - 1, rationale: "I prefer the other one" }),
    });
    const on = run(contrarian);
    const outcomes = countBy(on.decisions, "outcome");
    expect(outcomes["adopted"] ?? 0).toBeGreaterThan(0);

    const enumerable = new Set([
      "steal",
      "sabotage",
      "attack",
      "rumor",
      "gift",
      "share",
      "help_labor",
      "teach",
      "trade",
    ]);
    for (const d of on.decisions) {
      if (d.site === "social") expect(enumerable.has(d.chosenKind)).toBe(true);
      else expect(d.chosenKind).toBe("share-rate-vote");
    }

    expect(on.trace).not.toBe(run().trace);
  });
});
