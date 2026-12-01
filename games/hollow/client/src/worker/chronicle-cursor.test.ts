import { describe, it, expect } from "vitest";
import { advanceChronicleCursor } from "./chronicle-cursor";
import { createChronicle, CHRONICLE_CAP } from "@hollow/sim-core/observe";

describe("advanceChronicleCursor", () => {
  it("streams normally while the buffer is below the cap", () => {
    const c = advanceChronicleCursor(10, 0, 4);
    expect(c).toEqual({ captured: 10, startIndex: 4, missed: 0 });
  });

  it("posts nothing when there is nothing new", () => {
    const c = advanceChronicleCursor(10, 0, 10);
    expect(c.startIndex).toBe(10);
    expect(c.captured).toBe(10);
  });

  it("KEEPS STREAMING once the ring buffer plateaus at the cap", () => {
    const cap = 50;
    let posted = cap;

    const c = advanceChronicleCursor(cap, 7, posted);
    expect(c.captured).toBe(cap + 7);
    expect(c.captured).toBeGreaterThan(posted);
    expect(c.startIndex).toBe(cap - 7);
    posted = c.captured;

    const c2 = advanceChronicleCursor(cap, 12, posted);
    expect(c2.captured).toBe(cap + 12);
    expect(c2.startIndex).toBe(cap - 5);
  });

  it("reports events that aged out before this consumer saw them", () => {
    const c = advanceChronicleCursor(50, 9, 3);
    expect(c.missed).toBe(6);
    expect(c.startIndex).toBe(0);
    expect(c.captured).toBe(59);
  });

  it("never produces an out-of-range slice index", () => {
    for (const [live, dropped, posted] of [
      [0, 0, 0],
      [0, 100, 100],
      [5, 0, 99],
      [5, 100, 0],
      [50, 7, 999],
    ] as const) {
      const c = advanceChronicleCursor(live, dropped, posted);
      expect(c.startIndex).toBeGreaterThanOrEqual(0);
      expect(c.startIndex).toBeLessThanOrEqual(live);
    }
  });

  it("agrees with a real capped Chronicle: nothing is skipped or double-sent", () => {
    const cap = 16;
    const handlers: ((msg: { body: Record<string, unknown> }) => void)[] = [];
    const bus = {
      subscribeOntology: (_o: string, h: (msg: { body: Record<string, unknown> }) => void) => {
        handlers.push(h);
      },
    } as unknown as Parameters<typeof createChronicle>[0];

    const chronicle = createChronicle(bus, cap);
    const fire = handlers[0]!;

    const seen: number[] = [];
    let posted = 0;

    for (let n = 1; n <= 60; n++) {
      fire({ body: { tick: n, n } });
      if (n % 7 === 0) {
        const live = chronicle.events();
        const c = advanceChronicleCursor(live.length, chronicle.droppedCount(), posted);
        for (const ev of live.slice(c.startIndex)) seen.push(ev["n"] as number);
        posted = c.captured;
      }
    }
    const live = chronicle.events();
    const c = advanceChronicleCursor(live.length, chronicle.droppedCount(), posted);
    for (const ev of live.slice(c.startIndex)) seen.push(ev["n"] as number);
    posted = c.captured;

    expect(posted).toBe(60);
    expect(chronicle.events().length).toBe(cap);
    expect(chronicle.droppedCount()).toBe(60 - cap);
    expect(new Set(seen).size).toBe(seen.length);
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
    expect(seen).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    expect(CHRONICLE_CAP).toBeGreaterThan(cap);
  });
});
