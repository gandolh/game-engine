import { createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror } from "@engine/ui";
import { NewGameModal } from "../ui/new-game-modal";
import type { GameMode } from "../ui/new-game-modal";
import { newGameA11yMount } from "./dom";

export let newGameModal: NewGameModal | undefined;
export let newGameDispatcher: InputDispatcher | undefined;
export let newGameMirror: A11yMirror | undefined;

export function newGameOpen(): boolean {
  return newGameModal?.isOpen() ?? false;
}

export function initNewGameModal(preChosen: GameMode | null, onChoose: (mode: GameMode) => void): void {
  newGameModal = new NewGameModal({ onChoose }, { openAtStart: preChosen === null });
  newGameDispatcher = createInputDispatcher(() => (newGameOpen() ? (newGameModal?.root ?? null) : null));
  if (newGameA11yMount !== null) {
    newGameMirror = createA11yMirror(newGameA11yMount, {
      rootLabel: "New game",
      onFocusNode: (id) => {
        if (newGameDispatcher === undefined) return;
        if (id === null) newGameDispatcher.blur();
        else newGameDispatcher.focus(id);
      },
    });
  }
}
