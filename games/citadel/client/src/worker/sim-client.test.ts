import { afterEach, describe, expect, it, vi } from "vitest";
import type { CitadelSave, WorkerInbound, WorkerOutbound } from "@citadel/sim-core/snapshot";
import { CitadelSimClient } from "./sim-client";

function saveAt(currentTick: number): CitadelSave {
  return { version: 1, seed: 7, ticksPerDay: 1200, startDay: 0, currentTick, commandLog: [] };
}

class FakeWorker {
  onmessage: ((e: { data: WorkerOutbound }) => void) | null = null;
  readonly asked: WorkerInbound[] = [];
  postMessage(msg: WorkerInbound): void {
    this.asked.push(msg);
  }
  answer(msg: WorkerOutbound): void {
    this.onmessage?.({ data: msg });
  }
}

describe("CitadelSimClient — two saves asked for at once", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("gives each its own answer, in the order they were asked for", () => {
    const worker = new FakeWorker();
    vi.stubGlobal("Worker", function () {
      return worker;
    });
    const client = new CitadelSimClient();
    const kept: number[] = [];
    const pressed: number[] = [];
    client.requestSave((save) => kept.push(save.currentTick));
    client.requestSave((save) => pressed.push(save.currentTick));
    expect(worker.asked).toEqual([{ type: "request-save" }, { type: "request-save" }]);

    worker.answer({ type: "save-data", save: saveAt(200) });
    expect([kept, pressed]).toEqual([[200], []]);
    worker.answer({ type: "save-data", save: saveAt(201) });
    expect([kept, pressed]).toEqual([[200], [201]]);
  });
});
