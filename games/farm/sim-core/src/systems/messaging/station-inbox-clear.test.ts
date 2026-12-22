import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../../sim-bootstrap";
import { JsPathfinder } from "../../world/js-pathfinder";

const TICKS_PER_DAY = 60;

function maxStationInbox(world: ReturnType<typeof bootstrapSim>["world"]): number {
  let maxLen = 0;
  for (const e of world.query("inbox")) {
    if (e.beliefs) continue;
    maxLen = Math.max(maxLen, e.inbox.messages.length);
  }
  return maxLen;
}

function peakStationInboxOverRun(seed: number, days: number): number {
  const sim = bootstrapSim({
    seed,
    ticksPerDay: TICKS_PER_DAY,
    maxDays: days,
    pathfinder: new JsPathfinder(),
  });
  const totalTicks = days * TICKS_PER_DAY;
  let peak = 0;
  for (let tick = 0; tick < totalTicks; tick++) {
    sim.scheduler.tick({ tick });
    peak = Math.max(peak, maxStationInbox(sim.world));
  }
  return peak;
}

describe("StationInboxClearSystem — station inboxes stay bounded", { timeout: 120_000 }, () => {
  const BOUND = 60;

  it("no non-farmer inbox grows unboundedly across a 30-day run", () => {
    expect(peakStationInboxOverRun(0xc0ffee, 30)).toBeLessThanOrEqual(BOUND);
  });

  it("peak inbox size does not scale with the number of days simulated", () => {
    const short = peakStationInboxOverRun(0xc0ffee, 10);
    const long = peakStationInboxOverRun(0xc0ffee, 40);
    expect(long).toBeLessThanOrEqual(BOUND);
    expect(long).toBeLessThanOrEqual(short + 10);
  });

  it("the shopkeeper retains only a bounded number of pending auction results", () => {
    const sim = bootstrapSim({
      seed: 42,
      ticksPerDay: TICKS_PER_DAY,
      maxDays: 40,
      pathfinder: new JsPathfinder(),
    });
    let peakShop = 0;
    for (let tick = 0; tick < 40 * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });
      for (const e of sim.world.query("shopkeeper", "inbox")) {
        peakShop = Math.max(peakShop, e.inbox.messages.length);
      }
    }
    expect(peakShop).toBeLessThanOrEqual(BOUND);
  });
});

describe("StationInboxClearSystem — stage placement (must run AFTER the SNOOP-stage consumers)", () => {
  it("EventFeedSystem observes a broadcast auction result before the end-of-tick clear drops it", () => {
    const sim = bootstrapSim({
      seed: 42,
      ticksPerDay: TICKS_PER_DAY,
      maxDays: 20,
      pathfinder: new JsPathfinder(),
    });
    for (let tick = 0; tick < 20 * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });
    }
    const auctionEvents = sim.eventFeed
      .recent()
      .filter((e) => /golden bean|Auction closed with no winner/.test(e.text));
    expect(auctionEvents.length).toBeGreaterThan(0);
  });
});
