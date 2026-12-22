import type { CitadelSave } from "@citadel/sim-core";
import { btnSave, btnLoad, loadFileInput } from "./dom";
import { toasts } from "./hud-wiring";
import { showLoadedTown } from "./new-game";
import { client } from "./sim-client";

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

function versionOf(content: unknown): unknown {
  return typeof content === "object" && content !== null && "version" in content ? content.version : undefined;
}

async function loadTown(file: File): Promise<string | null> {
  let content: unknown;
  try {
    content = JSON.parse(await file.text());
  } catch {
    return "That file isn't a Citadel save.";
  }
  const version = versionOf(content);
  if (typeof version !== "number") return "That file isn't a Citadel save.";
  if (version !== 1) return "That save is from another version of Citadel.";

  const loaded = await new Promise<boolean>((resolve) => client.loadSave(content as CitadelSave, resolve));
  if (!loaded) return "That save can't be loaded.";
  showLoadedTown();
  return null;
}

loadFileInput.addEventListener("change", () => {
  const file = loadFileInput.files?.[0];
  if (file === undefined) return;
  loadFileInput.value = "";
  btnLoad.disabled = true;
  const release = toasts.hold("Loading the town…", performance.now());
  void loadTown(file).then((failure) => {
    release();
    btnLoad.disabled = false;
    if (failure !== null) toasts.push(failure, performance.now());
  });
});
