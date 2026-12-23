import { afterEach, describe, expect, it } from "vitest";
import { parseRun } from "@farm/sim-core/run-descriptor";
import { leaveForNewRun, leaveRunForReload, takeRunFromReload } from "./restart";

describe("a run that starts again after a reload", () => {
  afterEach(() => {
    history.replaceState(null, "", "/");
  });

  it("is taken once, so the reload after it opens the home screen, and the address stays", () => {
    history.replaceState(null, "", "/farm/?profile#run=1-2-3");
    leaveRunForReload({ seed: 0xffffffff, maxDays: 100, ticksPerDay: 1200 });
    expect(takeRunFromReload()).toEqual({ seed: 4294967295, maxDays: 100, ticksPerDay: 1200 });
    expect(takeRunFromReload()).toBeNull();
    expect(location.pathname + location.search + location.hash).toBe("/farm/?profile#run=1-2-3");
  });

  it("leaves no run behind for New run, also after a start of the same seed again", () => {
    history.replaceState(null, "", "/farm/?profile#run=c0ffee-1-64");
    leaveRunForReload({ seed: 0xc0ffee, maxDays: 1, ticksPerDay: 100 });
    takeRunFromReload();

    leaveForNewRun();

    expect(location.pathname + location.search + location.hash).toBe("/farm/?profile");
    expect(parseRun(location.hash)).toBeNull();
    expect(takeRunFromReload()).toBeNull();
  });

  it("drops a run that was left for the next load and not yet taken", () => {
    leaveRunForReload({ seed: 1, maxDays: 100, ticksPerDay: 1200 });
    leaveForNewRun();
    expect(takeRunFromReload()).toBeNull();
  });

  it("is none without one, or with one out of range", () => {
    expect(takeRunFromReload()).toBeNull();
    history.replaceState({ startRun: "1ffffffff-64-4b0" }, "");
    expect(takeRunFromReload()).toBeNull();
  });
});
