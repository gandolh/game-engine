import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { WorkerInbound, WorkerOutbound, RenderSnapshot, CitadelSave } from "@citadel/sim-core/snapshot";

const posted: WorkerOutbound[] = [];
let dispatch: (msg: WorkerInbound) => void;

function lastSnapshot(): RenderSnapshot | undefined {
  for (let i = posted.length - 1; i >= 0; i--) {
    const m = posted[i]!;
    if (m.type === "snapshot") return m.snapshot;
  }
  return undefined;
}

beforeAll(async () => {
  vi.useFakeTimers();
  self.postMessage = ((m: WorkerOutbound) => {
    posted.push(m);
  }) as typeof self.postMessage;
  await import("./sim-worker");
  const handler = self.onmessage as unknown as (e: { data: WorkerInbound }) => void;
  dispatch = (msg) => handler({ data: msg });
});

afterAll(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("sim-worker — authoritative pacing on the snapshot", () => {
  it("stamps isHost/speed/paused, and self-corrects immediately on pause/resume/speed/load", () => {
    dispatch({ type: "init", seed: 1, ticksPerDay: 20 });

    dispatch({ type: "pause" });
    const paused = lastSnapshot();
    expect(paused?.paused).toBe(true);
    expect(paused?.isHost).toBe(true);
    expect(paused?.speed).toBe(1);

    dispatch({ type: "resume" });
    expect(lastSnapshot()?.paused).toBe(false);

    dispatch({ type: "speed", multiplier: 4 });
    expect(lastSnapshot()?.speed).toBe(4);

    dispatch({ type: "pause" });
    expect(lastSnapshot()?.paused).toBe(true);
    dispatch({ type: "request-save" });
    const saveMsg = posted.find((m): m is Extract<WorkerOutbound, { type: "save-data" }> => m.type === "save-data");
    expect(saveMsg).toBeDefined();
    const save: CitadelSave = saveMsg!.save;
    dispatch({ type: "load-save", save });
    expect(lastSnapshot()?.paused).toBe(false);
  });
});

function nonRoadTypes(snap: RenderSnapshot | undefined): string[] {
  return (snap?.buildings ?? []).filter((b) => b.type !== "road").map((b) => b.type);
}

describe("sim-worker — mode→flags mapping (brief 103 scope 1)", () => {
  it("mode:'challenge' bootstraps an empty map (seedTown:false) — no seeded core", () => {
    dispatch({ type: "init", seed: 7, ticksPerDay: 20, mode: "challenge" });
    dispatch({ type: "pause" });
    const snap = lastSnapshot();
    expect(snap?.buildings.length).toBe(0);
  });

  it("mode:'cozy' bootstraps the seeded alive core (seedTown:true) — 5 structures, no tick needed", () => {
    dispatch({ type: "init", seed: 7, ticksPerDay: 20, mode: "cozy" });
    dispatch({ type: "pause" });
    const snap = lastSnapshot();
    const structures = nonRoadTypes(snap);
    expect(structures.length).toBe(5);
    const types = new Set(structures);
    for (const t of ["farm", "mill", "bakery", "house", "storehouse"]) {
      expect(types.has(t)).toBe(true);
    }
  });

  it("omitting mode defaults to cozy (seeded), matching mode:'cozy' — not challenge's empty map", () => {
    dispatch({ type: "init", seed: 7, ticksPerDay: 20 });
    dispatch({ type: "pause" });
    expect(nonRoadTypes(lastSnapshot()).length).toBe(5);
  });
});
