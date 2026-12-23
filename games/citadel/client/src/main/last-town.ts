import type { CitadelSave } from "@citadel/sim-core";
import { safeLocalStorage } from "@engine/ui";
import type { GameMode } from "../ui/new-game-modal";
import { benchRequested } from "./bench";
import { client, gameOver, useServer } from "./sim-client";

const LAST_TOWN_KEY = "citadel.last-town.v1";
const KEEP_EVERY_MS = 10_000;

export interface LastTown {
  readonly save: CitadelSave;
  /** The day the HUD showed. */
  readonly day: number;
  readonly mode: GameMode;
}

export function versionOf(content: unknown): unknown {
  return typeof content === "object" && content !== null && "version" in content ? content.version : undefined;
}

export function rulesetOf(save: CitadelSave): GameMode {
  return save.cozyThreats === false ? "challenge" : "cozy";
}

function dayOf(save: CitadelSave): number {
  return save.startDay + Math.floor(Math.max(0, save.currentTick - 1) / save.ticksPerDay) + 1;
}

export function readLastTown(): LastTown | null {
  let content: unknown;
  try {
    content = JSON.parse(safeLocalStorage()?.getItem(LAST_TOWN_KEY) ?? "null");
  } catch {
    return null;
  }
  if (versionOf(content) !== 1) return null;
  const save = content as CitadelSave;
  const day = dayOf(save);
  return Number.isFinite(day) ? { save, day, mode: rulesetOf(save) } : null;
}

function writeLastTown(save: CitadelSave): void {
  try {
    safeLocalStorage()?.setItem(LAST_TOWN_KEY, JSON.stringify(save));
  } catch {
    // Blocked or full storage: the game goes on without a kept town.
  }
}

export function forgetLastTown(): void {
  try {
    safeLocalStorage()?.removeItem(LAST_TOWN_KEY);
  } catch {
    // Blocked storage holds no town either.
  }
}

let timer: number | null = null;
let ruleset: GameMode = "cozy";

/** Nothing is lost in Cozy: people come back to an empty town. */
export function townLost(): boolean {
  return gameOver && ruleset === "challenge";
}

function stopKeeping(): void {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
}

/** Keeps the town that runs from now on. */
export function keepTown(mode: GameMode): void {
  stopKeeping();
  ruleset = mode;
  if (useServer || benchRequested()) return;
  timer = window.setInterval(askForSave, KEEP_EVERY_MS);
}

/** Removes a lost town, once: what is stored afterwards is another tab's. */
export function dropLostTown(): void {
  if (timer === null) return;
  stopKeeping();
  forgetLastTown();
}

// Without a town the worker never answers, and a later save would take the answer's place.
function askForSave(): void {
  if (timer === null) return;
  client.requestSave((save) => {
    if (townLost()) dropLostTown();
    else writeLastTown(save);
  });
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) askForSave();
});

// A hidden page draws no frame, so it can close before the lost town's dialog opens.
window.addEventListener("pagehide", () => {
  if (townLost()) dropLostTown();
});
