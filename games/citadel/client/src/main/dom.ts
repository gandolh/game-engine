export const canvas = document.getElementById("canvas") as HTMLCanvasElement;

function pageElement(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (el === null) throw new Error(`index.html has no #${id}`);
  return el;
}

export const btnSave = pageElement("btn-save") as HTMLButtonElement;
export const btnLoad = pageElement("btn-load") as HTMLButtonElement;
export const loadFileInput = pageElement("load-file-input") as HTMLInputElement;

export const toastLiveEl = document.getElementById("toast-live");

export const a11yMount = document.getElementById("ui-a11y-mirror");
export const siegeA11yMount = document.getElementById("ui-a11y-siege");
export const inspectA11yMount = document.getElementById("ui-a11y-inspect");
export const villagerA11yMount = document.getElementById("ui-a11y-villager");
export const buildBarA11yMount = document.getElementById("ui-a11y-buildbar");
export const settingsA11yMount = document.getElementById("ui-a11y-settings");
export const newGameA11yMount = document.getElementById("ui-a11y-newgame");

export const btnSettings = pageElement("btn-settings");
