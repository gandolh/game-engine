import { describe, expect, it } from "vitest";
import { createLoadingHandover } from "./loading-handover";

// Corpus brief 34: between Start and the first static-layer bake the loading screen is shown, and only the
// loading screen. The game's loop starts on the first bake, the loading screen ending in the same call.

function boot(): { calls: string[]; handover: ReturnType<typeof createLoadingHandover>; start: () => void } {
  const calls: string[] = [];
  const handover = createLoadingHandover(() => calls.push("end loading"));
  return { calls, handover, start: () => calls.push("start game loop") };
}

describe("the loading screen's end", () => {
  it("keeps the loading screen up, and the game's loop stopped, until the first bake", () => {
    const { calls, handover, start } = boot();
    handover.loopReady(start);
    expect(calls).toEqual([]);

    handover.baked();
    expect(calls).toEqual(["end loading", "start game loop"]);
  });

  it("waits for the game's loop when the bake comes first", () => {
    const { calls, handover, start } = boot();
    handover.baked();
    expect(calls).toEqual([]);

    handover.loopReady(start);
    expect(calls).toEqual(["end loading", "start game loop"]);
  });

  it("hands over once: a season's bake later changes nothing", () => {
    const { calls, handover, start } = boot();
    handover.loopReady(start);
    handover.baked();
    handover.baked();
    handover.loopReady(start);
    expect(calls).toEqual(["end loading", "start game loop"]);
  });
});
