import { createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror } from "@engine/ui";
import { createInspectPanel } from "../ui/inspect-panel";
import type { InspectPanel } from "../ui/inspect-panel";
import { buildingAtTile } from "../ui/selection";
import type { BuildingSelection } from "../ui/selection";
import { inspectA11yMount } from "./dom";
import { currentBuildings, client } from "./sim-client";
import { setFollowId, villagerPanel } from "./follow";

export let inspectPanel: InspectPanel | undefined;
export let inspectDispatcher: InputDispatcher | undefined;
export let inspectMirror: A11yMirror | undefined;
export let inspectSelection: BuildingSelection | null = null;

export function inspectOpen(): boolean {
  return inspectSelection !== null;
}

export function closeInspect(): void {
  inspectSelection = null;
  inspectMirror?.update(null);
}

export function openInspectAtTile(tx: number, ty: number): boolean {
  const b = buildingAtTile(currentBuildings, tx, ty);
  if (b === null) return false;
  inspectSelection = { x: b.x, y: b.y };
  inspectPanel?.markOpened();
  return true;
}

export function initInspectPanel(): void {
  inspectPanel = createInspectPanel({
    close: closeInspect,
    upgrade: () => {
      if (inspectSelection === null) return;
      client.sendCommand({
        type: "upgradeBuilding",
        payload: { x: inspectSelection.x, y: inspectSelection.y },
      });
    },
    trade: (offer) => {
      client.sendCommand({ type: "trade", payload: offer });
    },
    follow: (id) => {
      closeInspect();
      setFollowId(id);
      villagerPanel?.markOpened();
    },
  });
  inspectDispatcher = createInputDispatcher(() => (inspectOpen() ? (inspectPanel?.root ?? null) : null));
  if (inspectA11yMount !== null) {
    inspectMirror = createA11yMirror(inspectA11yMount, {
      rootLabel: "Building inspector",
      onFocusNode: (id) => {
        if (inspectDispatcher === undefined) return;
        if (id === null) inspectDispatcher.blur();
        else inspectDispatcher.focus(id);
      },
    });
  }
}
