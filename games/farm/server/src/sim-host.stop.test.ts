import { describe, it, expect, vi } from "vitest";
import type { SimOutbound } from "@farm/sim-core/protocol";
import { SimHost } from "./sim-host";

const loader = vi.hoisted(() => ({ answer: (): void => {} }));

vi.mock("@engine/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@engine/core")>()),
  createPathfinderFromBytes: () =>
    new Promise((resolve) => {
      loader.answer = () => resolve(null);
    }),
}));

describe("SimHost — stopped while its pathfinder loads", () => {
  it("builds no world, sets no interval and sends nothing", async () => {
    const intervals = vi.spyOn(globalThis, "setInterval");
    const sent: SimOutbound[] = [];
    const onSchedulerReady = vi.fn();
    const host = new SimHost((m) => sent.push(m), { pathfinderWasm: new ArrayBuffer(8), onSchedulerReady });

    host.handleInbound({ type: "init", seed: 1, ticksPerDay: 20, maxDays: 1, tickRateHz: 20 });
    host.handleInbound({ type: "stop" });
    loader.answer();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(onSchedulerReady).not.toHaveBeenCalled();
    expect(intervals).not.toHaveBeenCalled();
    expect(sent).toEqual([]);
    intervals.mockRestore();
  });
});
