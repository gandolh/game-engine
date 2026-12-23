import type { GameSnapshot } from "@mathquest/sim-core";

/** A key held with Ctrl, Alt or the command key is the browser's shortcut, not the game's. */
export function isGameKey(e: { ctrlKey: boolean; altKey: boolean; metaKey: boolean }): boolean {
  return !(e.ctrlKey || e.altKey || e.metaKey);
}

/** L switches the language only on the map, where the switch shows: a change of language starts the run again. */
export function isLanguageKey(key: string, mode: GameSnapshot["mode"] | undefined): boolean {
  return mode === "map" && key.toLowerCase() === "l";
}
