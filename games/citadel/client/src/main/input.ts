import { effectiveDpr } from "@engine/core/render";
import { clickSlopPx, pastSlop } from "@engine/ui";
import type { BuildingSnapshot } from "@citadel/sim-core";
import {
  fitCameraToCanvas,
  clampZoom,
  eventToDevicePx,
  screenToWorld,
  transformOf,
  screenToTile,
  drawnVillagerAt,
} from "../render/citadel-renderer";
import { nearestVillager } from "../render/citadel-fx";
import { COVERAGE_SERVICE, serviceRadius, housesInRadius } from "../render/coverage";
import { MINIMAP_FACE } from "../ui/minimap";
import {
  canvas,
  a11yMount,
  siegeA11yMount,
  inspectA11yMount,
  buildBarA11yMount,
  settingsA11yMount,
  newGameA11yMount,
} from "./dom";
import { camera, iso, inputReady } from "./renderer-state";
import { villagerDrawContext } from "./fx";
import { placementState } from "./placement-wiring";
import { terrain } from "./terrain";
import { toasts } from "./hud-wiring";
import {
  currentBuildings,
  currentVillagers,
  client,
  localPlayerId,
  togglePause,
  setSpeedAndResume,
} from "./sim-client";
import { pendingPlacements } from "./pending-placements";
import { uiDispatcher, a11yMirror, siegeDispatcher, siegeMirror } from "./hud-panels";
import { inspectDispatcher, inspectMirror, inspectOpen, closeInspect, openInspectAtTile } from "./inspect";
import { buildBarDispatcher, buildBarMirror, updateModeLabel, setTool } from "./build-controls";
import { villagerPanel, villagerDispatcher, followId, setFollowId, clearFollow } from "./follow";
import { settingsDispatcher, settingsMirror, settingsModal, closeSettings } from "./settings";
import { newGameDispatcher, newGameMirror, newGameOpen } from "./new-game";
import { minimap } from "./minimap-wiring";
import { clampCenterToMap } from "./camera-bounds";

function eventToCssPx(e: MouseEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}
function pointerButtonOf(e: MouseEvent): "primary" | "secondary" | "auxiliary" {
  return e.button === 2 ? "secondary" : e.button === 1 ? "auxiliary" : "primary";
}
function overCanvas(e: MouseEvent): boolean {
  const rect = canvas.getBoundingClientRect();
  return e.clientX >= rect.left && e.clientX < rect.right && e.clientY >= rect.top && e.clientY < rect.bottom;
}
let uiPressActive = false;
canvas.addEventListener(
  "pointerdown",
  (e) => {
    if (uiDispatcher === undefined) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Not an active pointer (a synthetic event): the window listeners below still end it.
    }
    const { x, y } = eventToCssPx(e);
    const btn = pointerButtonOf(e);
    const slop = clickSlopPx(e.pointerType);
    if (newGameOpen()) {
      newGameDispatcher?.pointerDown(x, y, btn, slop);
      newGameMirror?.setFocus(newGameDispatcher?.focused()?.id ?? null);
      uiPressActive = true;
      e.stopImmediatePropagation();
      return;
    }
    const settingsC = settingsDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    const hudC = uiDispatcher.pointerDown(x, y, btn, slop).consumed;
    const inspectC = inspectDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    const villagerC = villagerDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    const siegeC = siegeDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    const barC = buildBarDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    const minimapC =
      !settingsModal.isOpen() && btn === "primary" && minimap !== null
        ? minimap.trySeek(x, y, canvas.clientWidth - MINIMAP_FACE - 8, 8)
        : false;
    if (settingsC || hudC || inspectC || villagerC || siegeC || barC || minimapC || settingsModal.isOpen()) {
      uiPressActive = true;
      e.stopImmediatePropagation();
      a11yMirror?.setFocus(uiDispatcher.focused()?.id ?? null);
      inspectMirror?.setFocus(inspectDispatcher?.focused()?.id ?? null);
      buildBarMirror?.setFocus(buildBarDispatcher?.focused()?.id ?? null);
      settingsMirror?.setFocus(settingsDispatcher?.focused()?.id ?? null);
    }
  },
  { capture: true },
);
canvas.addEventListener(
  "pointerup",
  (e) => {
    if (uiDispatcher === undefined) return;
    const { x, y } = eventToCssPx(e);
    const btn = pointerButtonOf(e);
    if (newGameOpen()) {
      newGameDispatcher?.pointerUp(x, y, btn);
      e.stopImmediatePropagation();
      uiPressActive = false;
      return;
    }
    uiDispatcher.pointerUp(x, y, btn);
    inspectDispatcher?.pointerUp(x, y, btn);
    villagerDispatcher?.pointerUp(x, y, btn);
    siegeDispatcher?.pointerUp(x, y, btn);
    buildBarDispatcher?.pointerUp(x, y, btn);
    settingsDispatcher?.pointerUp(x, y, btn);
    if (uiPressActive || settingsModal.isOpen()) e.stopImmediatePropagation();
    uiPressActive = false;
  },
  { capture: true },
);
canvas.addEventListener(
  "pointermove",
  (e) => {
    if (uiDispatcher === undefined) return;
    const { x, y } = eventToCssPx(e);
    const btn = pointerButtonOf(e);
    if (newGameOpen()) {
      newGameDispatcher?.pointerMove(x, y, btn);
      e.stopImmediatePropagation();
      return;
    }
    uiDispatcher.pointerMove(x, y, btn);
    inspectDispatcher?.pointerMove(x, y, btn);
    villagerDispatcher?.pointerMove(x, y, btn);
    siegeDispatcher?.pointerMove(x, y, btn);
    buildBarDispatcher?.pointerMove(x, y, btn);
    settingsDispatcher?.pointerMove(x, y, btn);
    lastUiX = x;
    lastUiY = y;
    if (uiPressActive || settingsModal.isOpen()) e.stopImmediatePropagation();
  },
  { capture: true },
);
canvas.addEventListener(
  "pointercancel",
  (e) => {
    if (uiDispatcher === undefined) return;
    if (!uiPressActive) return;
    endUiGesture();
    e.stopImmediatePropagation();
  },
  { capture: true },
);
function endUiGesture(): void {
  if (uiDispatcher === undefined) return;
  if (!uiPressActive) return;
  newGameDispatcher?.cancelPointer();
  uiDispatcher.cancelPointer();
  inspectDispatcher?.cancelPointer();
  villagerDispatcher?.cancelPointer();
  siegeDispatcher?.cancelPointer();
  buildBarDispatcher?.cancelPointer();
  settingsDispatcher?.cancelPointer();
  uiPressActive = false;
}

const hostWindow = canvas.ownerDocument.defaultView ?? window;

hostWindow.addEventListener("pointerup", (e) => {
  const target = e.target;
  if (target instanceof Node && (target === canvas || canvas.contains(target))) return;
  endUiGesture();
});

hostWindow.addEventListener("blur", () => {
  endUiGesture();
});
canvas.addEventListener(
  "wheel",
  (e) => {
    if (uiDispatcher === undefined) return;
    const { x, y } = eventToCssPx(e);
    if (newGameOpen()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    const hudC = uiDispatcher.wheel(x, y, e.deltaY).consumed;
    const inspectC = inspectDispatcher?.wheel(x, y, e.deltaY).consumed ?? false;
    const villagerC = villagerDispatcher?.wheel(x, y, e.deltaY).consumed ?? false;
    const siegeC = siegeDispatcher?.wheel(x, y, e.deltaY).consumed ?? false;
    const barC = buildBarDispatcher?.wheel(x, y, e.deltaY).consumed ?? false;
    const settingsC = settingsDispatcher?.wheel(x, y, e.deltaY).consumed ?? false;
    if (hudC || inspectC || villagerC || siegeC || barC || settingsC || settingsModal.isOpen()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  { capture: true, passive: false },
);
window.addEventListener(
  "keydown",
  (e) => {
    if (uiDispatcher === undefined) return;
    const active = document.activeElement as HTMLElement | null;
    if (newGameOpen()) {
      const inMirror = active !== null && newGameA11yMount !== null && newGameA11yMount.contains(active);
      if (!inMirror) {
        if (newGameDispatcher?.key({ key: e.key, shiftKey: e.shiftKey }).consumed) e.preventDefault();
        newGameMirror?.setFocus(newGameDispatcher?.focused()?.id ?? null);
      }
      e.stopImmediatePropagation();
      return;
    }
    if (active !== null && a11yMount !== null && a11yMount.contains(active)) return;
    if (active !== null && siegeA11yMount !== null && siegeA11yMount.contains(active)) return;
    if (active !== null && inspectA11yMount !== null && inspectA11yMount.contains(active)) return;
    if (active !== null && buildBarA11yMount !== null && buildBarA11yMount.contains(active)) return;
    if (active !== null && settingsA11yMount !== null && settingsA11yMount.contains(active)) return;
    if (active !== null && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return;
    if (isSimKey(e) && !settingsModal.isOpen()) return;
    const hudConsumed = uiDispatcher.key({ key: e.key, shiftKey: e.shiftKey }).consumed;
    const siegeConsumed = siegeDispatcher?.key({ key: e.key, shiftKey: e.shiftKey }).consumed ?? false;
    const inspectConsumed = inspectDispatcher?.key({ key: e.key, shiftKey: e.shiftKey }).consumed ?? false;
    const barConsumed = buildBarDispatcher?.key({ key: e.key, shiftKey: e.shiftKey }).consumed ?? false;
    const settingsConsumed = settingsDispatcher?.key({ key: e.key, shiftKey: e.shiftKey }).consumed ?? false;
    if (hudConsumed || siegeConsumed || inspectConsumed || barConsumed || settingsConsumed) {
      e.preventDefault();
      e.stopImmediatePropagation();
      a11yMirror?.setFocus(uiDispatcher.focused()?.id ?? null);
      siegeMirror?.setFocus(siegeDispatcher?.focused()?.id ?? null);
      inspectMirror?.setFocus(inspectDispatcher?.focused()?.id ?? null);
      buildBarMirror?.setFocus(buildBarDispatcher?.focused()?.id ?? null);
      settingsMirror?.setFocus(settingsDispatcher?.focused()?.id ?? null);
    }
  },
  { capture: true },
);

export let lastUiX = -1;
export let lastUiY = -1;

interface RightPress {
  readonly x: number;
  readonly y: number;
  readonly slop: number;
  moved: boolean;
}
let rightPress: RightPress | null = null;
let primaryPressInFlight = false;
let swallowIdleClick = false;

function leavePlacementTool(): boolean {
  if (placementState.mode === "none") return false;
  if (placementState.isDraggingRoad) placementState.endRoadDrag();
  if (primaryPressInFlight) swallowIdleClick = true;
  setTool("none");
  return true;
}

function cursorBuildings(): readonly BuildingSnapshot[] {
  return pendingPlacements.withPending(currentBuildings);
}

function buttonBit(button: number): number {
  return button === 1 ? 4 : button === 2 ? 2 : button === 0 ? 1 : 0;
}

function worldPress(e: PointerEvent, button: number): void {
  if (button === 2) {
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    rightPress = { x: e.clientX, y: e.clientY, slop: clickSlopPx(e.pointerType), moved: false };
    return;
  }
  if (button !== 0) return;
  primaryPressInFlight = true;
  swallowIdleClick = false;
  placementState.updateCursor(e, canvas, camera, iso, terrain, cursorBuildings());
  if (placementState.mode === "road" || placementState.mode === "wall") {
    placementState.startRoadDrag();
    updateModeLabel();
  }
}

function worldRelease(e: PointerEvent, button: number): void {
  if (button === 2) {
    const press = rightPress;
    rightPress = null;
    isPanning = false;
    if (press !== null && !press.moved && !pastSlop(e.clientX - press.x, e.clientY - press.y, press.slop)) {
      leavePlacementTool();
    }
    return;
  }
  if (button !== 0) return;
  const pressed = primaryPressInFlight;
  primaryPressInFlight = false;
  if ((placementState.mode === "road" || placementState.mode === "wall") && placementState.isDraggingRoad) {
    placementState.updateCursor(e, canvas, camera, iso, terrain, currentBuildings);
    const routeBlocked = placementState.lastRouteBlocked;
    const tiles = placementState.endRoadDrag();
    if (tiles.length > 0) {
      if (placementState.mode === "wall") {
        client.sendCommand({ type: "placeWall", payload: { tiles } });
      } else {
        if (routeBlocked) toasts.push("Road route blocked", performance.now());
        client.sendCommand({ type: "placeRoad", payload: { tiles } });
      }
    }
    updateModeLabel();
    return;
  }
  if (!pressed || !overCanvas(e)) return;
  worldClick(e);
}

function worldClick(e: PointerEvent): void {
  if (swallowIdleClick) {
    swallowIdleClick = false;
    return;
  }
  if (isPanning) return;
  placementState.updateCursor(e, canvas, camera, iso, terrain, cursorBuildings());

  if (placementState.mode === "place") {
    const ghost = placementState.ghost();
    if (ghost !== null && ghost.valid) {
      const type = placementState.selectedType;
      client.sendCommand({
        type: "placeBuilding",
        payload: { buildingType: type, x: ghost.tileX, y: ghost.tileY },
      });
      pendingPlacements.add(type, ghost.tileX, ghost.tileY, ghost.w, ghost.h, performance.now(), localPlayerId);
      placementState.updateCursor(e, canvas, camera, iso, terrain, cursorBuildings());
      if (COVERAGE_SERVICE[type] !== undefined) {
        const cx = ghost.tileX + Math.floor(ghost.w / 2);
        const cy = ghost.tileY + Math.floor(ghost.h / 2);
        if (housesInRadius(currentBuildings, cx, cy, serviceRadius(type)) === 0) {
          toasts.push(`${type} covers 0 homes. Move it closer.`, performance.now());
        }
      }
    }
    return;
  }
  if (placementState.mode === "demolish") {
    const { tx, ty } = placementState.cursorTile();
    client.sendCommand({ type: "demolish", payload: { x: tx, y: ty } });
    return;
  }
  if (placementState.mode === "upgrade") {
    const { tx, ty } = placementState.cursorTile();
    client.sendCommand({ type: "upgradeBuilding", payload: { x: tx, y: ty } });
    return;
  }
  if (placementState.mode !== "none") return;

  const { tx, ty } = eventTile(e);
  const [wx, wy] = eventWorld(e);
  const drawn = drawnVillagerAt(iso, currentVillagers, wx, wy, villagerDrawContext.fx, villagerDrawContext.nowMs);
  if (drawn !== null) {
    setFollowId(drawn);
    villagerPanel?.markOpened();
    return;
  }
  if (openInspectAtTile(tx, ty)) return;
  const picked = nearestVillager(currentVillagers, tx, ty);
  if (picked !== null) {
    setFollowId(picked);
    villagerPanel?.markOpened();
  } else {
    if (inspectOpen()) closeInspect();
    else if (followId !== null) clearFollow();
  }
}

canvas.addEventListener("pointerdown", (e) => {
  if (!inputReady) return;
  worldPress(e, e.button);
});

canvas.addEventListener("pointerup", (e) => {
  if (!inputReady) return;
  worldRelease(e, e.button);
});

canvas.addEventListener("pointercancel", () => {
  isPanning = false;
  rightPress = null;
  primaryPressInFlight = false;
  if (placementState.isDraggingRoad) {
    placementState.endRoadDrag();
    updateModeLabel();
  }
});

canvas.addEventListener("pointerleave", () => {
  isPanning = false;
  rightPress = null;
});

canvas.addEventListener("pointermove", (e) => {
  if (!inputReady) return;
  if (e.button >= 0) {
    if ((e.buttons & buttonBit(e.button)) !== 0) worldPress(e, e.button);
    else worldRelease(e, e.button);
  }
  if (
    rightPress !== null &&
    !rightPress.moved &&
    pastSlop(e.clientX - rightPress.x, e.clientY - rightPress.y, rightPress.slop)
  ) {
    rightPress.moved = true;
    isPanning = true;
  }
  if (isPanning) {
    const dpr = effectiveDpr();
    fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
    const sx = canvas.width / camera.worldUnitsX;
    const sy = canvas.height / camera.worldUnitsY;
    const dx = ((e.clientX - lastMouseX) * dpr) / sx;
    const dy = ((e.clientY - lastMouseY) * dpr) / sy;
    const panned = clampCenterToMap(iso, camera.centerX - dx, camera.centerY - dy);
    camera.setCenter(panned.x, panned.y);
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  }
  placementState.updateCursor(e, canvas, camera, iso, terrain, cursorBuildings());
  if (placementState.mode === "upgrade") updateModeLabel();
  if (placementState.isDraggingRoad) updateModeLabel();
});

canvas.addEventListener(
  "wheel",
  (e) => {
    if (!inputReady) return;
    e.preventDefault();
    fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
    const { sx, sy } = eventToDevicePx(e, canvas);
    const before = screenToWorld(transformOf(camera, canvas.width, canvas.height), sx, sy);
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    camera.setZoom(clampZoom(camera.zoom * factor));
    fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
    const after = screenToWorld(transformOf(camera, canvas.width, canvas.height), sx, sy);
    const zoomed = clampCenterToMap(
      iso,
      camera.centerX + (before.worldX - after.worldX),
      camera.centerY + (before.worldY - after.worldY),
    );
    camera.setCenter(zoomed.x, zoomed.y);
  },
  { passive: false },
);

let isPanning = false;
let lastMouseX = 0;
let lastMouseY = 0;

export let coverageOverlay = false;

function eventWorld(e: MouseEvent): [number, number] {
  const { sx, sy } = eventToDevicePx(e, canvas);
  fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
  const { worldX, worldY } = screenToWorld(transformOf(camera, canvas.width, canvas.height), sx, sy);
  return [worldX, worldY];
}

function eventTile(e: MouseEvent): { tx: number; ty: number } {
  const { sx, sy } = eventToDevicePx(e, canvas);
  fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
  return screenToTile(iso, transformOf(camera, canvas.width, canvas.height), sx, sy);
}

canvas.addEventListener("contextmenu", (e) => {
  e.preventDefault();
});

window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (settingsModal.isOpen()) {
    closeSettings();
    return;
  }
  if (leavePlacementTool()) return;
  if (inspectOpen()) closeInspect();
  else if (followId !== null) clearFollow();
});

window.addEventListener("keydown", (e) => {
  if (e.key !== "c" && e.key !== "C") return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target as HTMLElement | null;
  if (t !== null && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
  coverageOverlay = !coverageOverlay;
  toasts.push(
    coverageOverlay ? "Coverage overlay on: faith, safety, goods" : "Coverage overlay off",
    performance.now(),
  );
});

function isSimKey(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  return e.key === " " || e.code === "Space" || e.key === "1" || e.key === "2" || e.key === "4";
}

window.addEventListener("keydown", (e) => {
  if (!isSimKey(e)) return;
  const t = e.target as HTMLElement | null;
  if (t !== null && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
  if (settingsModal.isOpen()) return;

  e.preventDefault();
  if (e.key === " " || e.code === "Space") togglePause();
  else setSpeedAndResume(Number(e.key));
});
