import { MIN_ZOOM, MAX_ZOOM } from "@engine/core";
import type { Camera2D } from "@engine/core";
import { createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror } from "@engine/ui";
import { clampZoom } from "../render/citadel-renderer";
import { SettingsModal } from "../ui/settings-modal";
import { renderToggles } from "./fx";
import { camera } from "./renderer-state";
import { citadelAudio } from "./hud-wiring";
import { settingsA11yMount, btnSettings } from "./dom";
import { client } from "./sim-client";

export const settingsModal = new SettingsModal({
  toggles: [
    {
      id: "wash",
      label: "Day/night wash",
      keywords: "wash daynight tint colour color seasonal atmosphere lighting",
      get: () => renderToggles.wash,
      set: (v) => {
        renderToggles.wash = v;
      },
    },
    {
      id: "lightPool",
      label: "Night light pool",
      keywords: "light pool glow lamp night windows warm atmosphere",
      get: () => renderToggles.lightPool,
      set: (v) => {
        renderToggles.lightPool = v;
      },
    },
    {
      id: "clouds",
      label: "Cloud shadows / haze",
      keywords: "cloud shadow fog haze mist overcast fbm atmosphere weather sky",
      get: () => renderToggles.clouds,
      set: (v) => {
        renderToggles.clouds = v;
      },
    },
    {
      id: "weather",
      label: "Weather effects",
      keywords: "weather rain snow particles storm fx atmosphere",
      get: () => renderToggles.weather,
      set: (v) => {
        renderToggles.weather = v;
      },
    },
    {
      id: "ambientCrowd",
      label: "Ambient crowd",
      keywords: "crowd pedestrians villagers people ambient bustle atmosphere",
      get: () => renderToggles.ambientCrowd,
      set: (v) => {
        renderToggles.ambientCrowd = v;
      },
    },
    {
      id: "smoke",
      label: "Chimney smoke",
      keywords: "smoke chimney bakery smith woodcutter particles atmosphere",
      get: () => renderToggles.smoke,
      set: (v) => {
        renderToggles.smoke = v;
      },
    },
  ],
  setSpeed: (n) => client.setSpeed(n),
  getZoom: () => (camera as Camera2D | undefined)?.zoom ?? 1,
  setZoom: (z) => {
    (camera as Camera2D | undefined)?.setZoom(clampZoom(z));
  },
  minZoom: MIN_ZOOM,
  maxZoom: MAX_ZOOM,
  audioMuted: {
    get: () => citadelAudio.muted,
    set: (v) => {
      citadelAudio.muted = v;
    },
  },
});

export let settingsDispatcher: InputDispatcher | undefined;
export let settingsMirror: A11yMirror | undefined;
export function initSettingsDispatcher(): void {
  settingsDispatcher = createInputDispatcher(() => (settingsModal.isOpen() ? settingsModal.root : null));
  if (settingsA11yMount !== null) {
    settingsMirror = createA11yMirror(settingsA11yMount, {
      rootLabel: "Settings",
      onFocusNode: (id) => {
        if (settingsDispatcher === undefined) return;
        if (id === null) settingsDispatcher.blur();
        else settingsDispatcher.focus(id);
      },
    });
  }
}

export function openSettings(): void {
  settingsModal.show();
}
export function closeSettings(): void {
  settingsModal.close();
  settingsMirror?.update(null);
}
export function toggleSettings(): void {
  if (settingsModal.isOpen()) closeSettings();
  else openSettings();
}

btnSettings.addEventListener("click", () => toggleSettings());
