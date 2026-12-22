import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type {
  CitadelCommand,
  CitadelSave,
  RenderSnapshot,
  WorkerInbound,
  WorkerOutbound,
} from "@citadel/sim-core/snapshot";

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

describe("sim-worker — a loaded town is the saved one", () => {
  const TICK_MS = 50;

  function command(cmd: CitadelCommand): void {
    dispatch({ type: "command", command: cmd });
  }

  function place(buildingType: string, x: number, y: number): void {
    command({ type: "placeBuilding", payload: { buildingType, x, y } });
  }

  function saveFile(): CitadelSave {
    dispatch({ type: "request-save" });
    const out = posted.filter((m) => m.type === "save-data").at(-1);
    return JSON.parse(JSON.stringify(out!.save)) as CitadelSave;
  }

  function playTown(goOnFromPause: () => void): RenderSnapshot[] {
    const seen: RenderSnapshot[] = [];
    const goOn = (): void => {
      goOnFromPause();
      seen.push(lastSnapshot()!);
    };

    dispatch({ type: "init", seed: 7, ticksPerDay: 20, mode: "cozy" });
    vi.advanceTimersByTime(30 * TICK_MS);
    place("house", 95, 97);
    vi.advanceTimersByTime(15 * TICK_MS);

    dispatch({ type: "pause" });
    command({ type: "demolish", payload: { x: 97, y: 94 } });
    vi.advanceTimersByTime(TICK_MS);
    place("house", 100, 98);
    command({
      type: "placeRoad",
      payload: {
        tiles: [
          { x: 99, y: 97 },
          { x: 99, y: 98 },
        ],
      },
    });
    vi.advanceTimersByTime(TICK_MS);
    goOn();

    vi.advanceTimersByTime(25 * TICK_MS);
    place("house", 97, 97);
    vi.advanceTimersByTime(40 * TICK_MS);

    dispatch({ type: "pause" });
    command({ type: "demolish", payload: { x: 100, y: 98 } });
    place("house", 93, 98);
    command({ type: "placeRoad", payload: { tiles: [{ x: 93, y: 97 }] } });
    vi.advanceTimersByTime(TICK_MS);
    goOn();

    vi.advanceTimersByTime(200 * TICK_MS);
    seen.push(lastSnapshot()!);
    return seen;
  }

  it("saving and loading twice in a pause changes nothing, at the load or 200 ticks later", () => {
    const neverSaved = playTown(() => dispatch({ type: "resume" }));
    expect(neverSaved.map((s) => s.tick)).toEqual([45, 110, 310]);
    const [first, second] = neverSaved;
    expect(first!.buildings.some((b) => b.type === "bakery")).toBe(false);
    expect(first!.buildings.find((b) => b.x === 100 && b.y === 98)).toMatchObject({ type: "house", connected: true });
    expect(second!.buildings.find((b) => b.x === 93 && b.y === 98)).toMatchObject({ type: "house", connected: true });

    const savedTwice = playTown(() => dispatch({ type: "load-save", save: saveFile() }));
    expect(savedTwice).toEqual(neverSaved);
  });

  it("a file with no command log is answered with load-failed, and the running town goes on", () => {
    dispatch({ type: "init", seed: 7, ticksPerDay: 20, mode: "cozy" });
    vi.advanceTimersByTime(10 * TICK_MS);
    const { commandLog: _missing, ...broken } = saveFile();

    const reason = vi.spyOn(console, "error").mockImplementation(() => undefined);
    dispatch({ type: "load-save", save: broken as CitadelSave });
    reason.mockRestore();
    expect(posted.at(-1)).toEqual({ type: "load-failed" });

    vi.advanceTimersByTime(5 * TICK_MS);
    expect(lastSnapshot()?.tick).toBe(15);
  });
});
