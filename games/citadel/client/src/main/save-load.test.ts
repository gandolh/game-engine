import { readFileSync } from "node:fs";
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { Camera2D } from "@engine/core";
import type { RendererLike } from "@engine/core";
import type { ContainerNode, LabelNode } from "@engine/ui";
import type { CitadelSave } from "@citadel/sim-core";
import type { WorkerInbound, WorkerOutbound } from "@citadel/sim-core/snapshot";
import { makeIso } from "../render/iso";
import { SEED, TICKS_PER_DAY } from "./constants";

const TICK_MS = 50;

const SAVED: CitadelSave = {
  version: 1,
  seed: SEED,
  ticksPerDay: TICKS_PER_DAY,
  startDay: 0,
  currentTick: 40,
  commandLog: [],
  chargeBuildCost: true,
  seedTown: true,
  deferThreatsUntilBuildings: 6,
  startingStock: { wood: 40 },
};

let dom: typeof import("./dom");
let newGame: typeof import("./new-game");
let sim: typeof import("./sim-client");
let hud: typeof import("./hud-wiring");

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  document.body.innerHTML = readFileSync("index.html", "utf8");

  await import("../worker/sim-worker");
  const workerSide = self.onmessage as unknown as (e: { data: WorkerInbound }) => void;
  const pageSide: { onmessage: ((e: { data: WorkerOutbound }) => void) | null }[] = [];
  self.postMessage = ((m: WorkerOutbound) => pageSide[0]?.onmessage?.({ data: m })) as typeof self.postMessage;
  vi.stubGlobal(
    "Worker",
    class {
      onmessage: ((e: { data: WorkerOutbound }) => void) | null = null;
      constructor() {
        pageSide.push(this);
      }
      postMessage(m: WorkerInbound): void {
        workerSide({ data: structuredClone(m) });
      }
    },
  );

  dom = await import("./dom");
  hud = await import("./hud-wiring");
  sim = await import("./sim-client");
  newGame = await import("./new-game");
  const { setRendererState } = await import("./renderer-state");
  const { terrain } = await import("./terrain");
  await import("./save-load");

  setRendererState({
    renderer: {} as RendererLike,
    camera: new Camera2D({ worldUnitsX: 100, worldUnitsY: 100, centerX: 0, centerY: 0 }),
    iso: makeIso(terrain.width, terrain.height),
  });
  newGame.initNewGameModal(null, (mode) => {
    sim.client.init(SEED, TICKS_PER_DAY, terrain.width, terrain.height, mode);
    newGame.showTown();
  });
}, 60_000);

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function toastTexts(): string[] {
  return hud.toasts.root.children.map((p) => ((p as ContainerNode).children[0] as LabelNode).text);
}

function choose(content: string): void {
  const file = new File([content], "town.json", { type: "application/json" });
  Object.defineProperty(dom.loadFileInput, "files", { value: [file], configurable: true });
  dom.loadFileInput.dispatchEvent(new Event("change"));
}

async function load(content: string): Promise<string | undefined> {
  choose(content);
  while (dom.btnLoad.disabled) await new Promise((resolve) => setTimeout(resolve));
  return toastTexts().at(-1);
}

const { commandLog: _missing, ...noCommandLog } = SAVED;

describe("loading a Citadel save from the page", () => {
  it("a bad file on the start screen leaves the dialog open, and nothing to save", async () => {
    expect(dom.btnSave.disabled).toBe(true);
    expect(await load(JSON.stringify(noCommandLog))).toBe("That save can't be loaded.");
    expect(newGame.newGameOpen()).toBe(true);
    expect(dom.btnSave.disabled).toBe(true);
  });

  it("a good file closes the dialog, and its town is still there a minute later", async () => {
    choose(JSON.stringify(SAVED));
    expect(toastTexts().at(-1)).toBe("Loading the town…");
    while (dom.btnLoad.disabled) await new Promise((resolve) => setTimeout(resolve));
    expect(toastTexts()).not.toContain("Loading the town…");

    expect(newGame.newGameOpen()).toBe(false);
    expect(dom.btnSave.disabled).toBe(false);
    expect(sim.openingFramed).toBe(true);
    expect(sim.tick).toBe(40);

    newGame.newGameModal?.choose("cozy");
    vi.advanceTimersByTime(60_000);
    expect(sim.tick).toBe(1240);
  });

  it.each([
    ["a file that isn't JSON", "hello", "That file isn't a Citadel save."],
    ["JSON that isn't a save", "null", "That file isn't a Citadel save."],
    ["another program's JSON", '{"version":"1.0.0"}', "That file isn't a Citadel save."],
    ["a save of version 2", JSON.stringify({ ...SAVED, version: 2 }), "That save is from another version of Citadel."],
    ["a save with no command log", JSON.stringify(noCommandLog), "That save can't be loaded."],
  ])("%s says so, and the running town goes on", async (_what, content, message) => {
    const before = sim.tick;
    expect(await load(content)).toBe(message);
    vi.advanceTimersByTime(5 * TICK_MS);
    expect(sim.tick).toBe(before + 5);
  });

  it("a good file after a bad one loads", async () => {
    await load("hello");
    await load(JSON.stringify(SAVED));
    expect(sim.tick).toBe(40);
  });
});
