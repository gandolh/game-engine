import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Camera2D } from "@engine/core";
import type { RendererLike } from "@engine/core";
import type { ButtonNode, ContainerNode, LabelNode, UINode } from "@engine/ui";
import { bootstrapSim } from "@citadel/sim-core";
import type { CitadelSave } from "@citadel/sim-core";
import type { RenderSnapshot, WorkerInbound, WorkerOutbound } from "@citadel/sim-core/snapshot";
import type { GameMode } from "../ui/new-game-modal";
import { makeIso } from "../render/iso";
import { SEED, TICKS_PER_DAY } from "./constants";

const KEY = "citadel.last-town.v1";
const TEN_SECONDS = 10_000;

let lastTown: typeof import("./last-town");
let newGame: typeof import("./new-game");
let saveLoad: typeof import("./save-load");
let dom: typeof import("./dom");
let hud: typeof import("./hud-wiring");

const worker = {
  asked: [] as WorkerInbound[],
  onmessage: null as ((e: { data: WorkerOutbound }) => void) | null,
  answer(msg: WorkerOutbound): void {
    this.onmessage?.({ data: msg });
  },
};

let blank: RenderSnapshot;
const founded: GameMode[] = [];

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
  document.body.innerHTML = readFileSync("index.html", "utf8");
  vi.stubGlobal(
    "Worker",
    class {
      set onmessage(handler: (e: { data: WorkerOutbound }) => void) {
        worker.onmessage = handler;
      }
      postMessage(msg: WorkerInbound): void {
        worker.asked.push(msg);
      }
    },
  );
  blank = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY }).getSnapshot(0);

  dom = await import("./dom");
  hud = await import("./hud-wiring");
  newGame = await import("./new-game");
  lastTown = await import("./last-town");
  saveLoad = await import("./save-load");
  const { setRendererState } = await import("./renderer-state");
  const { terrain } = await import("./terrain");
  const { initResourceHud } = await import("./hud-panels");
  await import("./input");
  setRendererState({
    renderer: {} as RendererLike,
    camera: new Camera2D({ worldUnitsX: 100, worldUnitsY: 100, centerX: 0, centerY: 0 }),
    iso: makeIso(terrain.width, terrain.height),
  });
  initResourceHud();
}, 60_000);

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  localStorage.clear();
  founded.length = 0;
  openStartDialog(null);
  sees({ day: 1 });
  worker.asked.length = 0;
});

/** The last tick played belongs to `day`, as the HUD counts days. */
function saveOf(day: number, mode: GameMode): CitadelSave {
  return {
    version: 1,
    seed: SEED,
    ticksPerDay: TICKS_PER_DAY,
    startDay: 0,
    currentTick: (day - 1) * TICKS_PER_DAY + 600,
    commandLog: [],
    cozyThreats: mode === "cozy",
  };
}

function sees(town: { day: number; lost?: "sacked" | "died" }): void {
  const snapshot = {
    ...blank,
    tick: (town.day - 1) * TICKS_PER_DAY + 600,
    day: town.day - 1,
    gameOver: town.lost !== undefined,
    keepSacked: town.lost === "sacked",
  };
  worker.answer({ type: "snapshot", snapshot });
}

const savesAsked = (): number => worker.asked.filter((m) => m.type === "request-save").length;
const loadsAsked = (): number => worker.asked.filter((m) => m.type === "load-save").length;
const pausesAsked = (): number => worker.asked.filter((m) => m.type === "pause").length;
const frame = (): void => newGame.showLostTown();
const keptDay = (): number | undefined => lastTown.readLastTown()?.day;

function openStartDialog(kept: CitadelSave | null): void {
  newGame.initNewGameModal(
    null,
    (mode) => founded.push(mode),
    kept === null ? null : { day: 24, mode: "challenge", onContinue: () => void saveLoad.continueLastTown(kept) },
  );
}

function found(mode: GameMode): void {
  newGame.newGameModal?.choose(mode);
  newGame.showTown(mode);
}

/** Ten seconds pass, and the worker answers the kept save. */
function keep(day: number, mode: GameMode): void {
  vi.advanceTimersByTime(TEN_SECONDS);
  worker.answer({ type: "save-data", save: saveOf(day, mode) });
}

function setHidden(hidden: boolean): void {
  Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

function nodes(root: UINode): UINode[] {
  return [root, ...root.children.flatMap(nodes)];
}

function dialogTexts(): string[] {
  const root = newGame.newGameModal!.root;
  return nodes(root).flatMap((n) => (n.kind === "label" ? [n.text] : n.kind === "button" ? [n.label] : []));
}

function dialogButton(name: string): ButtonNode {
  const found = nodes(newGame.newGameModal!.root).find((n) => n.kind === "button" && n.label === name);
  return found as ButtonNode;
}

function toastTexts(): string[] {
  return hud.toasts.root.children.map((p) => ((p as ContainerNode).children[0] as LabelNode).text);
}

async function settle(): Promise<void> {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

async function chooseFile(save: CitadelSave): Promise<void> {
  const file = new File([], "town.json");
  file.text = () => Promise.resolve(JSON.stringify(save));
  Object.defineProperty(dom.loadFileInput, "files", { value: [file], configurable: true });
  dom.loadFileInput.dispatchEvent(new Event("change"));
  await settle();
}

async function loaded(): Promise<void> {
  worker.answer({ type: "loaded", town: { people: 0, buildings: 0 } });
  await settle();
}

describe("the kept town, before a town runs", () => {
  it("asks for nothing, because a worker without a town never answers", () => {
    setHidden(true);
    vi.advanceTimersByTime(3 * TEN_SECONDS);
    setHidden(false);
    expect(worker.asked).toEqual([]);
  });
});

describe("the kept town", () => {
  it("is the save itself, written every ten seconds", () => {
    found("challenge");
    vi.advanceTimersByTime(TEN_SECONDS - 1);
    expect(savesAsked()).toBe(0);
    vi.advanceTimersByTime(1);
    expect(savesAsked()).toBe(1);
    const save = saveOf(2, "challenge");
    worker.answer({ type: "save-data", save });
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(save);

    vi.advanceTimersByTime(TEN_SECONDS);
    expect(savesAsked()).toBe(2);
    worker.answer({ type: "save-data", save: saveOf(3, "challenge") });
    expect(keptDay()).toBe(3);
  });

  it("is written when the page is hidden, and not when it comes back", () => {
    found("cozy");
    setHidden(true);
    expect(savesAsked()).toBe(1);
    worker.answer({ type: "save-data", save: saveOf(5, "cozy") });
    setHidden(false);
    expect(savesAsked()).toBe(1);
    expect(keptDay()).toBe(5);
  });

  it("stays whole when the page closes between the question and the answer", () => {
    found("challenge");
    keep(4, "challenge");
    vi.advanceTimersByTime(TEN_SECONDS);
    window.dispatchEvent(new Event("pagehide"));
    expect(keptDay()).toBe(4);
  });

  it("is the last one written when two tabs run", () => {
    found("challenge");
    keep(4, "challenge");
    localStorage.setItem(KEY, JSON.stringify(saveOf(9, "cozy")));
    expect(keptDay()).toBe(9);
    keep(5, "challenge");
    expect(keptDay()).toBe(5);
  });

  it.each(["setItem", "removeItem"] as const)("leaves the game running when storage throws on %s", (method) => {
    const broken = vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    found("challenge");
    keep(2, "challenge");
    sees({ day: 3, lost: "sacked" });
    frame();
    expect(broken).toHaveBeenCalled();
    expect(newGame.newGameOpen()).toBe(true);
    broken.mockRestore();
  });
});

describe("reading the kept town", () => {
  const store = (save: Partial<CitadelSave>): void =>
    localStorage.setItem(KEY, JSON.stringify({ ...saveOf(1, "cozy"), ...save }));

  it.each([
    [0, 0, 1],
    [0, 1200, 1],
    [0, 1201, 2],
    [0, 28_800, 24],
    [3, 1201, 5],
  ])("start day %i and tick %i are day %i", (startDay, currentTick, day) => {
    store({ startDay, currentTick });
    expect(lastTown.readLastTown()?.day).toBe(day);
  });

  it.each([
    ["Challenge when nothing softens the threats", { cozyThreats: false }, "challenge"],
    ["Cozy when it does", { cozyThreats: true }, "cozy"],
  ])("names %s", (_what, save, mode) => {
    store(save);
    expect(lastTown.readLastTown()?.mode).toBe(mode);
  });

  it.each([
    ["nothing", null],
    ["text that isn't JSON", "{"],
    ["a number", "7"],
    ["another version", JSON.stringify({ ...saveOf(3, "cozy"), version: 2 })],
    ["a save without its tick", '{"version":1}'],
  ])("%s counts as no town", (_what, value) => {
    if (value !== null) localStorage.setItem(KEY, value);
    expect(lastTown.readLastTown()).toBeNull();
  });

  it("storage that throws counts as no town", () => {
    const broken = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    expect(lastTown.readLastTown()).toBeNull();
    broken.mockRestore();
  });
});

describe("a lost Challenge town", () => {
  beforeEach(() => {
    found("challenge");
    keep(23, "challenge");
    worker.asked.length = 0;
  });

  it("isn't written by an answer that was on its way when the keep fell", () => {
    vi.advanceTimersByTime(TEN_SECONDS);
    sees({ day: 24, lost: "sacked" });
    worker.answer({ type: "save-data", save: saveOf(24, "challenge") });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("isn't written by an answer that comes after the dialog opened", () => {
    vi.advanceTimersByTime(TEN_SECONDS);
    sees({ day: 24, lost: "sacked" });
    frame();
    worker.answer({ type: "save-data", save: saveOf(24, "challenge") });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("goes when the dialog opens, and the simulation is paused once", () => {
    sees({ day: 24, lost: "sacked" });
    expect(keptDay()).toBe(23);
    frame();
    frame();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(pausesAsked()).toBe(1);
    expect(dialogTexts()).toEqual(["The keep is sacked", "Your town stood until day 24.", "Start again"]);
  });

  it("has died out when the keep still stands", () => {
    sees({ day: 24, lost: "died" });
    frame();
    expect(dialogTexts()).toEqual(["The town has died out", "Your town stood until day 24.", "Start again"]);
  });

  it("goes in a hidden tab without a frame, and the dialog later names the day it was lost", () => {
    setHidden(true);
    sees({ day: 24, lost: "sacked" });
    worker.answer({ type: "save-data", save: saveOf(24, "challenge") });
    expect(localStorage.getItem(KEY)).toBeNull();

    sees({ day: 31, lost: "sacked" });
    setHidden(false);
    expect(newGame.newGameOpen()).toBe(false);
    frame();
    expect(dialogTexts()).toContain("Your town stood until day 24.");
  });

  it("goes when a hidden tab closes before the next save", () => {
    sees({ day: 24, lost: "sacked" });
    window.dispatchEvent(new Event("pagehide"));
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("leaves another tab's town alone once its own is gone", () => {
    sees({ day: 24, lost: "sacked" });
    frame();
    localStorage.setItem(KEY, JSON.stringify(saveOf(9, "cozy")));
    frame();
    setHidden(true);
    setHidden(false);
    vi.advanceTimersByTime(3 * TEN_SECONDS);
    window.dispatchEvent(new Event("pagehide"));
    expect(savesAsked()).toBe(0);
    expect(keptDay()).toBe(9);
  });

  it("starts again by reloading the page", () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    sees({ day: 24, lost: "sacked" });
    frame();
    expect(reload).not.toHaveBeenCalled();
    dialogButton("Start again").onActivate?.();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("has its one button on the first Tab, and the browser moves the focus no further", () => {
    sees({ day: 24, lost: "sacked" });
    frame();
    newGame.newGameMirror?.update(newGame.newGameModal!.root);
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    document.body.dispatchEvent(tab);
    expect(document.activeElement?.textContent).toBe("Start again");
    expect(tab.defaultPrevented).toBe(true);
  });

  it("founds no new town when Enter reaches a button of the start dialog", () => {
    openStartDialog(null);
    const challenge = dialogButton("Challenge");
    newGame.newGameDispatcher?.focus(challenge);
    newGame.newGameModal?.close();
    sees({ day: 24, lost: "sacked" });
    frame();
    newGame.newGameDispatcher?.key({ key: "Enter" });
    challenge.onActivate?.();
    expect(founded).toEqual(["challenge"]);
    expect(newGame.newGameOpen()).toBe(true);
  });
});

describe("a Cozy town that has emptied", () => {
  it("isn't lost: no dialog, no pause, and it is still kept", () => {
    found("cozy");
    sees({ day: 24, lost: "died" });
    frame();
    keep(24, "cozy");
    expect(newGame.newGameOpen()).toBe(false);
    expect(pausesAsked()).toBe(0);
    expect(keptDay()).toBe(24);
  });
});

describe("a file loaded over a lost town", () => {
  beforeEach(() => {
    found("challenge");
    sees({ day: 24, lost: "sacked" });
    frame();
    worker.asked.length = 0;
  });

  it("closes the dialog, and the loaded town is kept from then on", async () => {
    await chooseFile(saveOf(7, "challenge"));
    expect(newGame.newGameOpen()).toBe(true);
    sees({ day: 7 });
    await loaded();
    frame();
    expect(newGame.newGameOpen()).toBe(false);
    keep(7, "challenge");
    expect(keptDay()).toBe(7);
  });

  it("opens nothing over an emptied Cozy town, also in a frame before the worker's answer", async () => {
    newGame.newGameModal?.close();
    await chooseFile(saveOf(30, "cozy"));
    sees({ day: 30, lost: "died" });
    frame();
    await loaded();
    frame();
    expect(newGame.newGameOpen()).toBe(false);
    expect(pausesAsked()).toBe(0);
  });

  it("names the loaded town's own day when that one is lost too", async () => {
    await chooseFile(saveOf(30, "challenge"));
    sees({ day: 30, lost: "died" });
    await loaded();
    frame();
    expect(dialogTexts()).toEqual(["The town has died out", "Your town stood until day 30.", "Start again"]);
    expect(pausesAsked()).toBe(1);
  });

  it("leaves the dialog and keeps nothing when it can't be loaded", async () => {
    await chooseFile(saveOf(7, "challenge"));
    worker.answer({ type: "load-failed" });
    await settle();
    frame();
    vi.advanceTimersByTime(TEN_SECONDS);
    expect(dialogTexts()).toContain("Your town stood until day 24.");
    expect(newGame.newGameOpen()).toBe(true);
    expect(pausesAsked()).toBe(0);
    expect(savesAsked()).toBe(0);
  });
});

describe("Continue", () => {
  const save = saveOf(24, "challenge");
  const START = ["Found your settlement", "Choose a ruleset. It holds for the whole game."];

  beforeEach(() => {
    localStorage.setItem(KEY, JSON.stringify(save));
    openStartDialog(save);
  });

  it("loads the kept town once, whatever is pressed while it loads", async () => {
    const [toContinue, cozy] = [dialogButton("Continue"), dialogButton("Cozy")];
    toContinue.onActivate?.();
    toContinue.onActivate?.();
    cozy.onActivate?.();
    expect(worker.asked).toEqual([{ type: "load-save", save }]);
    expect(founded).toEqual([]);
    expect(newGame.newGameOpen()).toBe(true);
    expect(dom.btnLoad.disabled).toBe(true);
    expect(toastTexts()).toContain("Loading the town…");

    sees({ day: 24 });
    await loaded();
    expect(newGame.newGameOpen()).toBe(false);
    expect(dom.btnLoad.disabled).toBe(false);
    expect(toastTexts()).not.toContain("Loading the town…");
    toContinue.onActivate?.();
    expect(loadsAsked()).toBe(1);

    sees({ day: 25, lost: "sacked" });
    frame();
    expect(newGame.newGameOpen()).toBe(true);
  });

  it("goes for good when the town can't be loaded, and leaves the two rulesets", async () => {
    const toContinue = dialogButton("Continue");
    toContinue.onActivate?.();
    worker.answer({ type: "load-failed" });
    await settle();
    expect(toastTexts().at(-1)).toBe("That save can't be loaded.");
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(dialogTexts()).not.toContain("Continue");
    expect(dialogTexts().slice(0, 2)).toEqual(START);

    toContinue.onActivate?.();
    expect(loadsAsked()).toBe(1);
    dialogButton("Cozy").onActivate?.();
    expect(founded).toEqual(["cozy"]);
  });

  it("does nothing while a chosen file loads, and stays when that file is bad", async () => {
    await chooseFile(saveOf(7, "cozy"));
    dialogButton("Continue").onActivate?.();
    expect(loadsAsked()).toBe(1);
    worker.answer({ type: "load-failed" });
    await settle();
    expect(keptDay()).toBe(24);
    dialogButton("Continue").onActivate?.();
    expect(loadsAsked()).toBe(2);
  });
});
