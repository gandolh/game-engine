import { describe, it, expect, vi } from "vitest";
import { SimHost } from "./sim-host";
import { SKIP_MAX_DAYS } from "@farm/sim-core/sim-worker-skip";

const TICKS_PER_DAY = 1200;
const CAP = SKIP_MAX_DAYS * TICKS_PER_DAY;

interface Harness {
  host: SimHost;
  fire: () => void;
  ticks: () => number;
  setTickCost: (ms: number) => void;
  emitHighlight: () => void;
}

function makeHarness(): Harness {
  let clock = 0;
  let tickCost = 0.5;
  let ticks = 0;
  let feedLength = 0;
  let newestDrama = 0;
  let pendingHighlight = false;

  const host = new SimHost(() => {}, { now: () => clock });
  const internals = host as unknown as {
    runOneTick: () => void;
    getEventFeedInfo: () => { length: number; newestDrama: number };
    ticksPerDay: number;
    pendingSkipToHighlight: boolean;
    onInterval: () => void;
  };

  internals.ticksPerDay = TICKS_PER_DAY;
  internals.runOneTick = () => {
    ticks++;
    clock += tickCost;
    if (pendingHighlight) {
      pendingHighlight = false;
      feedLength += 1;
      newestDrama = 100;
    }
  };
  internals.getEventFeedInfo = () => ({ length: feedLength, newestDrama });

  return {
    host,
    fire: () => {
      (host as unknown as { onInterval: () => void }).onInterval();
    },
    ticks: () => ticks,
    setTickCost: (ms) => {
      tickCost = ms;
    },
    emitHighlight: () => {
      pendingHighlight = true;
    },
  };
}

function requestSkip(h: Harness): void {
  h.host.handleInbound({ type: "skipToHighlight" });
}

describe("skip drain yields between interval fires (audit-41)", () => {
  it("ONE fire no longer drains the whole 36 000-tick cap", () => {
    const h = makeHarness();
    requestSkip(h);

    h.fire();

    expect(h.ticks()).toBeLessThan(200);
    expect(h.ticks()).toBeGreaterThan(0);
    expect(h.host.skipTicksPending()).toBeGreaterThan(0);
  });

  it("a slice stays under one 60 Hz tick period, the fastest rate the host allows", () => {
    const h = makeHarness();
    h.setTickCost(1);
    requestSkip(h);

    const before = h.ticks();
    h.fire();
    const spentMs = (h.ticks() - before) * 1;

    expect(spentMs).toBeLessThan(16.67);
  });

  it("resumes across fires and reaches the SAME logical tick count as the unsliced loop", () => {
    const h = makeHarness();
    requestSkip(h);

    let fires = 0;
    do {
      h.fire();
      fires++;
    } while (h.host.skipTicksPending() > 0 && fires < 100_000);

    expect(h.ticks()).toBe(CAP);
    expect(fires).toBeGreaterThan(1);
    expect(h.host.skipTicksPending()).toBe(0);
  });

  it("stops on the highlight at exactly the tick it always did", () => {
    const h = makeHarness();
    requestSkip(h);

    h.fire();
    const beforeHighlight = h.ticks();
    h.emitHighlight();
    h.fire();

    expect(h.ticks()).toBe(beforeHighlight + 1);
    expect(h.host.skipTicksPending()).toBe(0);
  });

  it("a slice always advances by at least one tick, even when a tick outruns the budget", () => {
    const h = makeHarness();
    h.setTickCost(500);
    requestSkip(h);

    h.fire();
    expect(h.ticks()).toBe(1);
    h.fire();
    expect(h.ticks()).toBe(2);
  });

  it("stop() cancels an in-flight drain instead of leaving it owed", () => {
    const h = makeHarness();
    requestSkip(h);
    h.fire();
    expect(h.host.skipTicksPending()).toBeGreaterThan(0);

    h.host.stop();

    expect(h.host.skipTicksPending()).toBe(0);
    const after = h.ticks();
    h.fire();
    expect(h.ticks()).toBe(after);
  });

  it("a second skip request mid-drain re-arms the full budget rather than stacking", () => {
    const h = makeHarness();
    requestSkip(h);
    h.fire();
    expect(h.host.skipTicksPending()).toBeLessThan(CAP);

    requestSkip(h);
    h.fire();

    expect(h.host.skipTicksPending()).toBeLessThanOrEqual(CAP);
    expect(h.host.skipTicksPending()).toBeGreaterThan(CAP - 500);
  });
});

describe("THE SHARED-SERVER SYMPTOM: one run skipping must not freeze another (audit-41)", () => {
  it("run B keeps ticking while run A drains its skip", () => {
    vi.useFakeTimers();
    try {
      const a = makeHarness();
      const b = makeHarness();

      setInterval(() => {
        a.fire();
      }, 10);
      setInterval(() => {
        b.fire();
      }, 10);

      requestSkip(a);
      vi.advanceTimersByTime(100);

      expect(a.ticks()).toBeGreaterThan(0);
      expect(a.host.skipTicksPending()).toBeGreaterThan(0);
      expect(b.ticks()).toBe(10);

      vi.clearAllTimers();
    } finally {
      vi.useRealTimers();
    }
  });
});
