import { box, button } from "@engine/ui";
import { createSiegeHud } from "../ui/siege-hud";
import type { SiegeHud, SiegeHudState } from "../ui/siege-hud";
import type { PanelPrefs } from "@engine/ui";
import type { PanelId } from "./hud-panels";

const STATUS_PANEL_ID: PanelId = "status";

export function createStatusPanel(prefs: PanelPrefs<PanelId>): SiegeHud {
  const inner = createSiegeHud();
  const toggleBtn = button("Status", {
    onActivate: () => {
      prefs.toggle(STATUS_PANEL_ID);
      sync();
      structureDirty = true;
    },
  });
  const sectionBox = box({ direction: "column", gap: 8, align: "stretch" }, [toggleBtn]);

  function sync(): void {
    sectionBox.children = prefs.isOpen(STATUS_PANEL_ID) ? [toggleBtn, inner.root] : [toggleBtn];
  }
  sync();

  let structureDirty = false;

  function refresh(state: SiegeHudState): boolean {
    const dirty = structureDirty;
    structureDirty = false;
    const contentChanged = prefs.isOpen(STATUS_PANEL_ID) ? inner.refresh(state) : false;
    return dirty || contentChanged;
  }

  return { root: sectionBox, refresh };
}
