import type { CitadelSave } from "@citadel/sim-core";
import type { CitadelTown } from "@citadel/sim-core/snapshot";
import { btnSave, btnLoad, loadFileInput } from "./dom";
import { toasts } from "./hud-wiring";
import { forgetLastTown, rulesetOf, versionOf } from "./last-town";
import { newGameModal, setTownLoading, showLoadedTown } from "./new-game";
import { client } from "./sim-client";

const CHANGED_STAYS_MS = 10_000;
let clearChangedWarning = (): void => undefined;

btnSave.addEventListener("click", () => {
  client.requestSave((save: CitadelSave) => {
    const json = JSON.stringify(save, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `citadel-save-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
});

btnLoad.addEventListener("click", () => {
  loadFileInput.click();
});

function sizeOf(town: unknown): CitadelTown | null {
  if (typeof town !== "object" || town === null || !("people" in town) || !("buildings" in town)) return null;
  const { people, buildings } = town;
  return typeof people === "number" && typeof buildings === "number" ? { people, buildings } : null;
}

function warnIfChanged(saved: CitadelTown, now: CitadelTown): void {
  if (saved.people === now.people && saved.buildings === now.buildings) return;
  const release = toasts.hold(
    `Citadel has changed since this save. People: ${saved.people}, now ${now.people}. Buildings: ${saved.buildings}, now ${now.buildings}.`,
    performance.now(),
  );
  const timer = window.setTimeout(release, CHANGED_STAYS_MS);
  clearChangedWarning = () => {
    window.clearTimeout(timer);
    release();
  };
}

async function loadSave(save: CitadelSave): Promise<string | null> {
  const now = await new Promise<CitadelTown | null>((resolve) => client.loadSave(save, resolve));
  if (now === null) return "That save can't be loaded.";
  showLoadedTown(rulesetOf(save));
  const saved = sizeOf(save.town);
  if (saved !== null) warnIfChanged(saved, now);
  return null;
}

async function loadFile(file: File): Promise<string | null> {
  let content: unknown;
  try {
    content = JSON.parse(await file.text());
  } catch {
    return "That file isn't a Citadel save.";
  }
  const version = versionOf(content);
  if (typeof version !== "number") return "That file isn't a Citadel save.";
  if (version !== 1) return "That save is from another version of Citadel.";
  return loadSave(content as CitadelSave);
}

async function loadTown(load: () => Promise<string | null>): Promise<boolean> {
  setTownLoading(true);
  clearChangedWarning();
  const release = toasts.hold("Loading the town…", performance.now());
  const failure = await load();
  release();
  setTownLoading(false);
  if (failure !== null) toasts.push(failure, performance.now());
  return failure === null;
}

loadFileInput.addEventListener("change", () => {
  const file = loadFileInput.files?.[0];
  if (file === undefined) return;
  loadFileInput.value = "";
  void loadTown(() => loadFile(file));
});

export async function continueLastTown(save: CitadelSave): Promise<void> {
  if (await loadTown(() => loadSave(save))) return;
  forgetLastTown();
  newGameModal?.dropKeptTown();
}
