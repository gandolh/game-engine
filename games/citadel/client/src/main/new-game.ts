import { MAX_ZOOM } from "@engine/core";
import { findCoreBox, CORE_BOX_W, CORE_BOX_H } from "@citadel/sim-core";
import { createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror } from "@engine/ui";
import { NewGameModal } from "../ui/new-game-modal";
import type { GameMode, KeptTown } from "../ui/new-game-modal";
import { clampZoom } from "../render/citadel-renderer";
import { updateModeLabel } from "./build-controls";
import { btnLoad, btnSave, newGameA11yMount } from "./dom";
import { dropLostTown, keepTown, townLost } from "./last-town";
import { camera, iso } from "./renderer-state";
import { client, gameOverDay, keepSacked, markOpeningFramed, markTownLoaded, openingFramed } from "./sim-client";
import { terrain } from "./terrain";

export let newGameModal: NewGameModal | undefined;
export let newGameDispatcher: InputDispatcher | undefined;
export let newGameMirror: A11yMirror | undefined;

export function newGameOpen(): boolean {
  return newGameModal?.isOpen() ?? false;
}

export function initNewGameModal(
  preChosen: GameMode | null,
  onChoose: (mode: GameMode) => void,
  keptTown: KeptTown | null = null,
): void {
  newGameModal = new NewGameModal({ onChoose, keptTown }, { openAtStart: preChosen === null });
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
  btnLoad.disabled = false;
}

export function frameCore(): void {
  const core = findCoreBox(terrain.cells, terrain.width, terrain.height);
  const cx = (core?.x ?? Math.floor(terrain.width / 2)) + CORE_BOX_W / 2;
  const cy = (core?.y ?? Math.floor(terrain.height / 2)) + CORE_BOX_H / 2;
  const c = iso.tileToIso(cx, cy);
  camera.setCenter(c.x, c.y);
  camera.setZoom(clampZoom(MAX_ZOOM));
  markOpeningFramed();
}

export function showTown(mode: GameMode = "cozy"): void {
  newGameMirror?.update(null);
  btnSave.disabled = false;
  updateModeLabel();
  keepTown(mode);
}

export function showLoadedTown(mode: GameMode): void {
  newGameModal?.close();
  if (!openingFramed) frameCore();
  markTownLoaded();
  showTown(mode);
}

export function setTownLoading(loading: boolean): void {
  btnLoad.disabled = loading;
  if (newGameModal !== undefined) newGameModal.loading = loading;
}

/** Called every frame. Between a loaded town's snapshot and the worker's answer, the ruleset is still the old town's. */
export function showLostTown(): void {
  if (newGameModal === undefined || newGameModal.isOpen() || newGameModal.loading || !townLost()) return;
  client.pause();
  dropLostTown();
  newGameDispatcher?.blur();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  newGameModal.showLost({ keepSacked, day: gameOverDay, onStartAgain: () => location.reload() });
}
