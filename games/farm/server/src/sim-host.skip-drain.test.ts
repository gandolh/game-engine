import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createPathfinderFromBytes } from "@engine/core";
import type { Scheduler } from "@engine/core/sim";
import { bootstrapSim } from "@farm/sim-core/sim-bootstrap";
import type { PathfinderLike } from "@farm/sim-core/sim-bootstrap";
import { EVENT_FEED_CAP } from "@farm/sim-core/systems/event-feed/index";
import type { SimInbound, SimOutbound } from "@farm/sim-core/protocol";
import type { RenderSnapshot } from "@farm/sim-core/snapshot";
import { SimHost } from "./sim-host";

const TICK_RATE_HZ = 20;
const INTERVAL_MS = 50;
const SKIP_DAYS = 30;

const wasm = readFileSync(
  fileURLToPath(new URL("../../../../engine/wasm-modules/dist/pathfinding.wasm", import.meta.url)),
);

async function newPathfinder(): Promise<PathfinderLike> {
  const bytes = wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);
  return createPathfinderFromBytes(bytes);
}

interface RunOptions {
  seed?: number;
  ticksPerDay?: number;
  maxDays?: number;
  tickCostMs?: number;
  faultAtTick?: number;
  /** Leave the host on its own clock. */
  ownClock?: boolean;
}

interface Harness {
  host: SimHost;
  scheduler: Scheduler;
  send: (msg: SimInbound) => void;
  fire: (times?: number) => void;
  ticks: () => number;
  sent: SimOutbound[];
  snapshots: () => RenderSnapshot[];
  setTickCost: (ms: number) => void;
}

/** A host on the real simulation. A tick costs `tickCostMs` on the host's clock, so a slice's length is exact. */
async function startRun(opts: RunOptions = {}): Promise<Harness> {
  let clock = 0;
  let ticks = 0;
  let tickCost = opts.tickCostMs ?? 1;
  let scheduler: Scheduler | undefined;
  const sent: SimOutbound[] = [];

  const host = new SimHost((m) => sent.push(m), {
    pathfinder: await newPathfinder(),
    ...(opts.ownClock ? {} : { now: () => clock }),
    onSchedulerReady: (s) => {
      scheduler = s;
      s.add({
        name: "test-tick-cost",
        run: (ctx) => {
          if (ctx.tick === opts.faultAtTick) throw new Error("injected fault");
          ticks += 1;
          clock += tickCost;
        },
      });
    },
  });
  const send = (msg: SimInbound): void => host.handleInbound(msg);
  send({
    type: "init",
    seed: opts.seed ?? 0xc0ffee,
    ticksPerDay: opts.ticksPerDay ?? 1200,
    maxDays: opts.maxDays ?? 1000,
    tickRateHz: TICK_RATE_HZ,
  });
  await vi.advanceTimersByTimeAsync(0);
  if (scheduler === undefined) throw new Error("the run did not start");

  return {
    host,
    scheduler,
    send,
    fire: (times = 1) => {
      vi.advanceTimersByTime(times * INTERVAL_MS);
    },
    ticks: () => ticks,
    sent,
    snapshots: () => sent.flatMap((m) => (m.type === "snapshot" ? [m.snapshot] : [])),
    setTickCost: (ms) => {
      tickCost = ms;
    },
  };
}

function skipToTheStop(h: Harness): void {
  h.send({ type: "skipToHighlight" });
  let fires = 0;
  while (h.host.skipTicksPending() > 0) {
    if (++fires > 10_000) throw new Error("the skip never stopped");
    h.fire();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("skip drain yields between interval fires (audit-41)", () => {
  it("ONE fire no longer drains the whole 36 000-tick cap", async () => {
    const h = await startRun({ tickCostMs: 0.5 });
    h.send({ type: "skipToHighlight" });

    h.fire();

    expect(h.ticks()).toBeLessThan(200);
    expect(h.ticks()).toBeGreaterThan(0);
    expect(h.host.skipTicksPending()).toBeGreaterThan(0);
  });

  it("a slice stays under one 60 Hz tick period, the fastest rate the host allows", async () => {
    const h = await startRun({ tickCostMs: 1 });
    h.send({ type: "skipToHighlight" });

    h.fire();

    expect(h.ticks()).toBeGreaterThan(1);
    expect(h.ticks()).toBeLessThan(16.67);
  });

  it("times a slice by the monotonic clock, not by the wall clock, which can jump", async () => {
    let elapsed = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (elapsed += 1));
    vi.spyOn(Date, "now").mockReturnValue(0);
    const h = await startRun({ ticksPerDay: 20, ownClock: true });
    h.send({ type: "skipToHighlight" });

    h.fire();

    expect(h.ticks()).toBeGreaterThan(1);
    expect(h.ticks()).toBeLessThan(16.67);
  });

  it("runs 30 days and no more when nothing dramatic happens", async () => {
    const h = await startRun({ ticksPerDay: 20 });
    h.send({ type: "pause", paused: true });

    skipToTheStop(h);
    h.fire(3);

    expect(h.ticks()).toBe(SKIP_DAYS * 20);
  }, 60_000);

  it("a slice always advances by at least one tick, even when a tick outruns the budget", async () => {
    const h = await startRun({ tickCostMs: 500 });
    h.send({ type: "skipToHighlight" });

    h.fire();
    expect(h.ticks()).toBe(1);
    h.fire();
    expect(h.ticks()).toBe(2);
  });

  it("stop() cancels an in-flight drain instead of leaving it owed", async () => {
    const h = await startRun();
    h.send({ type: "skipToHighlight" });
    h.fire();
    expect(h.host.skipTicksPending()).toBeGreaterThan(0);

    h.host.stop();

    expect(h.host.skipTicksPending()).toBe(0);
    const after = h.ticks();
    h.fire();
    expect(h.ticks()).toBe(after);
  });

  it("a second press during a skip changes nothing: the 30 days count from the first", async () => {
    const h = await startRun({ ticksPerDay: 20 });
    h.send({ type: "pause", paused: true });
    h.send({ type: "skipToHighlight" });
    h.fire(10);

    skipToTheStop(h);

    expect(h.ticks()).toBe(SKIP_DAYS * 20);
  }, 60_000);
});

describe("THE SHARED-SERVER SYMPTOM: one run skipping must not freeze another (audit-41)", () => {
  it("run B keeps ticking while run A drains its skip", async () => {
    const a = await startRun();
    const b = await startRun();

    a.send({ type: "skipToHighlight" });
    vi.advanceTimersByTime(10 * INTERVAL_MS);

    expect(a.ticks()).toBeGreaterThan(10);
    expect(a.host.skipTicksPending()).toBeGreaterThan(0);
    expect(b.ticks()).toBe(10);
  });
});

describe("what ends a skip", () => {
  it("Pause: no tick runs and nothing is sent after it, and the run goes on at its own speed", async () => {
    const h = await startRun();
    h.send({ type: "skipToHighlight" });
    h.fire(2);
    const ticks = h.ticks();
    const messages = h.sent.length;

    h.send({ type: "pause", paused: true });
    h.fire(5);
    expect(h.ticks()).toBe(ticks);
    expect(h.sent.length).toBe(messages);

    h.send({ type: "pause", paused: false });
    h.fire();
    expect(h.ticks()).toBe(ticks + 1);
  });

  it("Pause, when it comes before the skip's first slice", async () => {
    const h = await startRun();
    h.send({ type: "skipToHighlight" });
    h.send({ type: "pause", paused: true });
    h.fire(2);

    expect(h.ticks()).toBe(0);
  });

  it("Step: a paused run that skips goes back to one tick a press", async () => {
    const h = await startRun();
    h.send({ type: "pause", paused: true });
    h.send({ type: "skipToHighlight" });
    h.fire(2);
    const ticks = h.ticks();
    expect(ticks).toBeGreaterThan(2);

    h.send({ type: "step" });
    h.fire(3);

    expect(h.ticks()).toBe(ticks + 1);
  });

  it("a speed button: the run goes on at that speed", async () => {
    const h = await startRun();
    h.send({ type: "skipToHighlight" });
    h.fire(2);
    const ticks = h.ticks();

    h.send({ type: "speed", multiplier: 2 });
    h.fire(3);

    expect(h.ticks()).toBe(ticks + 6);
  });

  it("the end of the game: its last snapshot goes out and the run is over", async () => {
    const h = await startRun({ ticksPerDay: 20, maxDays: 1 });
    h.send({ type: "skipToHighlight" });
    h.fire(20);

    const last = h.snapshots().at(-1);
    expect(last?.tick).toBe(20);
    expect(last?.gameOver).toBe(true);
    expect(last?.finalSummary).not.toBeNull();
    expect(h.snapshots().filter((s) => s.gameOver).length).toBe(1);
    expect(h.ticks()).toBe(21);
  });

  it("a fault: the client is told and the broken tick is never shown", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const h = await startRun({ faultAtTick: 17 });
    h.send({ type: "skipToHighlight" });
    h.fire(4);

    expect(h.sent.at(-1)).toEqual({ type: "fault", tick: 17, message: "injected fault" });
    expect(h.snapshots().map((s) => s.tick)).toEqual([11]);
    expect(h.ticks()).toBe(17);
    expect(errors).toHaveBeenCalledTimes(1);
  });
});

describe("what a skip sends", () => {
  it("one snapshot per interval, of the last tick that ran", async () => {
    const h = await startRun();
    h.send({ type: "skipToHighlight" });

    for (let i = 1; i <= 5; i++) {
      h.fire();
      expect(h.snapshots().length).toBe(i);
      expect(h.snapshots().at(-1)?.tick).toBe(h.ticks() - 1);
    }
    expect(h.ticks()).toBeGreaterThan(5);
  });

  it("a shock of a skipped tick with the next snapshot, once", async () => {
    const h = await startRun({ ticksPerDay: 100, maxDays: 1 });
    h.send({ type: "skipToHighlight" });
    h.fire(2);

    const [first, second] = h.snapshots();
    expect(first?.tick).toBeGreaterThan(0);
    expect(first?.shock?.day).toBe(0);
    expect(second?.shock).toBeNull();
  });
});

describe("the stop at the next highlight, on the real simulation", () => {
  const RUN = { seed: 42, ticksPerDay: 120, maxDays: 40 };

  it("holds from a full feed, on every highlight's own tick", async () => {
    const reference = bootstrapSim({ ...RUN, pathfinder: await newPathfinder() });
    const highlights: number[] = [];
    let fullAt = -1;
    for (let tick = 0; tick <= RUN.ticksPerDay * RUN.maxDays; tick++) {
      reference.scheduler.tick({ tick });
      reference.bus.notifySubscribers();
      const feed = reference.eventFeed.recent();
      if (fullAt < 0 && feed.length === EVENT_FEED_CAP) fullAt = tick;
      if (feed.some((e) => e.tick === tick && e.drama >= 0.7)) highlights.push(tick);
    }
    const expected = highlights.filter((t) => t > fullAt);
    expect(fullAt).toBeGreaterThan(0);
    expect(expected.length).toBeGreaterThan(2);

    const h = await startRun({ ...RUN, tickCostMs: 0.1 });
    while (h.ticks() <= fullAt) h.fire();
    h.send({ type: "pause", paused: true });
    const stops: number[] = [];
    for (const _ of expected) {
      skipToTheStop(h);
      stops.push(h.snapshots().at(-1)?.tick ?? -1);
    }

    expect(stops).toEqual(expected);
    expect(h.snapshots().at(-1)?.events.at(-1)?.tick).toBe(expected.at(-1));
  }, 180_000);
});

describe("a run with skips and a run without them", () => {
  /** Every value reachable from the scheduler: the world, the bus, the generators and each system's own fields. */
  function wholeState(root: object): string[] {
    const ids = new Map<object, number>([[root, 0]]);
    const queue: object[] = [root];
    const lines: string[] = [];
    const show = (value: unknown): string => {
      if (typeof value === "function") return "function";
      if (typeof value !== "object" || value === null) {
        return `${typeof value} ${Object.is(value, -0) ? "-0" : String(value)}`;
      }
      let id = ids.get(value);
      if (id === undefined) {
        id = ids.size;
        ids.set(value, id);
        queue.push(value);
      }
      return `#${String(id)}`;
    };
    for (let i = 0; i < queue.length; i++) {
      const node = queue[i] ?? root;
      const put = (key: string, value: unknown): void => void lines.push(`#${String(i)}.${key} = ${show(value)}`);
      if (ArrayBuffer.isView(node))
        put("bytes", Buffer.from(node.buffer, node.byteOffset, node.byteLength).toString("base64"));
      else if (node instanceof Map) for (const [k, v] of node) put(`map ${show(k)}`, v);
      else if (node instanceof Set) for (const v of node) put("set", v);
      else for (const [k, v] of Object.entries(node)) put(k, v);
    }
    return lines;
  }

  interface Shown {
    snapshots: RenderSnapshot[];
    grounds: SimOutbound[];
    shocks: RenderSnapshot["shock"][];
  }

  function shownBy(h: Harness): Shown {
    const all = h.snapshots();
    let wealthSeries: RenderSnapshot["wealthSeries"] = null;
    return {
      snapshots: all.map((s) => ({ ...s, wealthSeries: (wealthSeries = s.wealthSeries ?? wealthSeries) })),
      grounds: h.sent.filter((m) => m.type === "static-layer"),
      shocks: all.flatMap((s) => (s.shock ? [s.shock] : [])),
    };
  }

  it("reach the same state on the same tick, and show the same", async () => {
    const run = { ticksPerDay: 20, maxDays: 30 };
    const skipping = await startRun(run);
    skipping.fire(7);
    skipping.send({ type: "pause", paused: true });
    const stops: number[] = [];
    for (let i = 0; i < 3; i++) {
      skipToTheStop(skipping);
      stops.push(skipping.ticks() - 1);
    }
    const stateAfterSkips = wholeState(skipping.scheduler);
    const lastTick = stops.at(-1) ?? -1;
    expect(lastTick).toBeGreaterThan(25 * run.ticksPerDay);
    expect(skipping.snapshots().length).toBeLessThan(lastTick / 5);

    const plain = await startRun(run);
    plain.fire(lastTick + 1);

    expect(plain.ticks()).toBe(lastTick + 1);
    expect(stateAfterSkips.length).toBeGreaterThan(10_000);
    expect(wholeState(plain.scheduler)).toEqual(stateAfterSkips);

    const withSkips = shownBy(skipping);
    const without = shownBy(plain);
    for (const shown of withSkips.snapshots) {
      const same = without.snapshots.find((s) => s.tick === shown.tick);
      expect({ ...shown, shock: null }).toEqual({ ...same, shock: null });
    }
    expect(withSkips.shocks).toEqual(without.shocks);
    expect(withSkips.shocks.length).toBe(1);
    expect(withSkips.grounds).toEqual(without.grounds);
    expect(withSkips.grounds.length).toBe(2);
  }, 180_000);
});
