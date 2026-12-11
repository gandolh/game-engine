import { UISurface, createInputDispatcher, createA11yMirror, createPanelPrefs, safeLocalStorage } from "@engine/ui";
import type { InputDispatcher, A11yMirror } from "@engine/ui";
import { createResourceHud } from "../ui/resource-hud";
import type { ResourceHud } from "../ui/resource-hud";
import type { SiegeHud } from "../ui/siege-hud";
import { createStatusPanel } from "./status-panel";
import type { PanelId } from "./panel-id";
import { renderer } from "./renderer-state";
import { a11yMount, siegeA11yMount } from "./dom";
import { togglePause, setSpeedAndResume } from "./sim-client";

export let hud: ResourceHud | undefined;
export let uiSurface: UISurface | undefined;
export let uiDispatcher: InputDispatcher | undefined;
export let a11yMirror: A11yMirror | undefined;

export function initResourceHud(): void {
  hud = createResourceHud({ togglePause, setSpeed: setSpeedAndResume });
  uiSurface = new UISurface(renderer);
  uiDispatcher = createInputDispatcher(() => hud?.root ?? null);
  if (a11yMount !== null) {
    a11yMirror = createA11yMirror(a11yMount, {
      rootLabel: "Settlement HUD",
      onFocusNode: (id) => {
        if (uiDispatcher === undefined) return;
        if (id === null) uiDispatcher.blur();
        else uiDispatcher.focus(id);
      },
    });
  }
}

export let siegeHud: SiegeHud | undefined;
export let siegeDispatcher: InputDispatcher | undefined;
export let siegeMirror: A11yMirror | undefined;

const PANEL_IDS: readonly PanelId[] = ["status"];
const PANEL_DEFAULTS: Record<PanelId, boolean> = { status: true };
const PANEL_STORAGE_KEY = "citadel.ui.panels.v1";

const panelPrefs = createPanelPrefs<PanelId>({
  storageKey: PANEL_STORAGE_KEY,
  ids: PANEL_IDS,
  defaults: PANEL_DEFAULTS,
  storage: safeLocalStorage(),
});

export function initSiegeHud(): void {
  siegeHud = createStatusPanel(panelPrefs);
  siegeDispatcher = createInputDispatcher(() => siegeHud?.root ?? null);
  if (siegeA11yMount !== null) {
    siegeMirror = createA11yMirror(siegeA11yMount, { rootLabel: "Siege & hazards" });
  }
}
