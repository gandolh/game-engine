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
import {
  villagerPanel,
  villagerDispatcher,
  buildBarDispatcher,
  buildBarMirror,
  followId,
  setFollowId,
  clearFollow,
  updateModeLabel,
  setTool,
} from "./build-controls";
import { settingsDispatcher, settingsMirror, settingsModal, closeSettings } from "./settings";
import { newGameDispatcher, newGameMirror, newGameOpen } from "./new-game";
import { minimap } from "./minimap-wiring";
import { clampCenterToMap } from "./camera-bounds";

// engine-ui chunk 7: the in-canvas HUD gets first dibs on pointer/wheel/key events. These
// CAPTURE-phase listeners run before the world (bubble-phase) handlers below; if the UI
// dispatcher consumes the event we stopImmediatePropagation so the world never also acts
// (e.g. clicking a HUD button must NOT also place a building / pick a villager).
//
// Pointer events, not mouse events (brief 35): one path for a mouse, a pen and a finger, and
// `setPointerCapture` so every press's release comes back to the canvas, wherever it lands.
//
// Coordinates: the UISurface + computeLayout work in CSS LOGICAL px (canvas-relative,
// top-left origin) — the same space the renderer's UI seam uses (NOT device px). So we
// convert with clientX − rect.left and DO NOT multiply by dpr.
function eventToCssPx(e: MouseEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}
function pointerButtonOf(e: MouseEvent): "primary" | "secondary" | "auxiliary" {
  return e.button === 2 ? "secondary" : e.button === 1 ? "auxiliary" : "primary";
}
/** Is the pointer over the canvas? A captured pointer keeps reporting after it leaves. */
function overCanvas(e: MouseEvent): boolean {
  const rect = canvas.getBoundingClientRect();
  return e.clientX >= rect.left && e.clientX < rect.right && e.clientY >= rect.top && e.clientY < rect.bottom;
}
// Pointer "capture" semantics: the OWNER of a pointer gesture is decided at PRESS, not
// per-event. `uiPressActive` is true while a gesture whose press the UI consumed is in
// flight; it (not a per-event hit-test) decides whether the world is blocked for the move/
// release of THAT gesture. This fixes three bugs the old hit-test-per-event logic caused:
//   - pan stutter when the cursor merely hovered the HUD mid-pan,
//   - lost road/wall drags released over the HUD,
//   - clicks mis-routed because the release point (not the press) was hit-tested.
// The world acts on the release itself (brief 35), not on a later `click`, so ownership ends
// with the gesture: every release and every cancel clears it, and nothing carries over into the
// player's next press.
let uiPressActive = false;
// Inspect chunk 2: the inspect panel is a THIRD UI root. We forward every pointer/key event
// to BOTH dispatchers (HUD + inspect) and treat the gesture as UI-owned if EITHER consumed it,
// so a click on the inspect panel (e.g. its ✕) never falls through to place/demolish in the
// world. The inspect dispatcher returns null root while closed → it reports `consumed: false`,
// so this is inert when no building is selected.
canvas.addEventListener(
  "pointerdown",
  (e) => {
    if (uiDispatcher === undefined) return;
    // The release, the moves and a cancel of this press all come back to the canvas, even off it.
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Not an active pointer (a synthetic event): the window listeners below still end it.
    }
    const { x, y } = eventToCssPx(e);
    const btn = pointerButtonOf(e);
    // A finger gets more room than a mouse before its press stops being a click.
    const slop = clickSlopPx(e.pointerType);
    // Brief 103: the new-game picker outranks every other root. While it is up the sim has not been
    // inited (no snapshot, no world to act on), so it takes the press and NOTHING else sees it — not
    // the HUD, not the build bar, not the world. Same "truly modal" swallow the settings modal does,
    // but total: no other dispatcher is even forwarded to.
    if (newGameOpen()) {
      newGameDispatcher?.pointerDown(x, y, btn, slop);
      newGameMirror?.setFocus(newGameDispatcher?.focused()?.id ?? null);
      uiPressActive = true; // the release belongs to this gesture too (activates the pressed button)
      e.stopImmediatePropagation();
      return;
    }
    // Settings modal: while open it overlays everything, so it gets first refusal on a press —
    // and a press anywhere while it's open should not fall through to the world (it's modal).
    const settingsC = settingsDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    const hudC = uiDispatcher.pointerDown(x, y, btn, slop).consumed;
    const inspectC = inspectDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    // FIX B: forward to the villager-panel dispatcher too (inert while not following). A press on
    // its rect is UI-owned so the world doesn't start a placement/drag underneath the panel.
    const villagerC = villagerDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    // Chunk 1A: forward to the siege-HUD dispatcher too (mirrors FIX B) — it has no buttons, but a
    // press on its rect must still be UI-owned so it doesn't fall through to world build/pan.
    const siegeC = siegeDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    // Build bar: a press on a toolbar button is UI-owned (selects a tool, never a world placement).
    const barC = buildBarDispatcher?.pointerDown(x, y, btn, slop).consumed ?? false;
    // Minimap (top-right): a press inside its face seeks the camera and is UI-owned. Checked only
    // when the settings modal isn't intercepting (the modal can overlap the minimap corner).
    const minimapC =
      !settingsModal.isOpen() && btn === "primary" && minimap !== null
        ? minimap.trySeek(x, y, canvas.clientWidth - MINIMAP_FACE - 8, 8)
        : false;
    // Fix 1: while the settings modal is open, ALL canvas presses are UI-owned regardless of hit-
    // test result. This makes the modal truly modal — presses on the backdrop (outside the panel
    // rect but inside the canvas) can no longer pan/interact with the world, and a first-frame press
    // (before the layout pass fills node rects, so hit-test returns false) is also swallowed. We
    // still forward to settingsDispatcher FIRST (above) so modal buttons/sliders still activate.
    if (settingsC || hudC || inspectC || villagerC || siegeC || barC || minimapC || settingsModal.isOpen()) {
      // Press landed on a UI widget (or the modal is open): the UI owns this gesture. Block the
      // world so it doesn't start a placement/drag, and remember the ownership for this gesture's
      // moves and release.
      uiPressActive = true;
      e.stopImmediatePropagation();
      // After a pointer press moves focus, mirror it into the a11y DOM of whichever root owns it.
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
    // Brief 103: the picker's release ACTIVATES the pressed mode button, which calls startGame() and
    // closes the picker — so `newGameOpen()` flips to false inside this very call. Capture it first,
    // and keep the release from the world.
    if (newGameOpen()) {
      newGameDispatcher?.pointerUp(x, y, btn);
      e.stopImmediatePropagation();
      uiPressActive = false;
      return;
    }
    // Always forward to both so a UI press completes/activates, but only block the world when the
    // UI owns this gesture (uiPressActive). A world-owned release — even over the HUD — must reach
    // the world handler so road/wall drags commit. A captured release off the canvas reaches here
    // too: no widget is under it, so it activates nothing, and the press still ends.
    uiDispatcher.pointerUp(x, y, btn);
    inspectDispatcher?.pointerUp(x, y, btn);
    villagerDispatcher?.pointerUp(x, y, btn); // FIX B: complete any UI-owned gesture on the panel
    siegeDispatcher?.pointerUp(x, y, btn); // chunk 1A: complete any UI-owned gesture on the siege HUD
    buildBarDispatcher?.pointerUp(x, y, btn); // activate the pressed toolbar button on release
    settingsDispatcher?.pointerUp(x, y, btn); // activate a pressed modal control on release
    // Fix 1: while the modal is open every canvas release is UI-owned (mirrors the press gate).
    if (uiPressActive || settingsModal.isOpen()) e.stopImmediatePropagation();
    // The gesture ends here, and its ownership with it.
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
    // Brief 103: picker up → it owns hover (its buttons still light up), the world sees nothing.
    if (newGameOpen()) {
      newGameDispatcher?.pointerMove(x, y, btn);
      e.stopImmediatePropagation();
      return;
    }
    // ALWAYS forward to both so hover visuals update, but only block the world (pan/drag) when the
    // UI owns the active gesture. Mere hover must NOT block world pan/drag.
    uiDispatcher.pointerMove(x, y, btn);
    inspectDispatcher?.pointerMove(x, y, btn);
    villagerDispatcher?.pointerMove(x, y, btn); // FIX B
    siegeDispatcher?.pointerMove(x, y, btn); // chunk 1A
    buildBarDispatcher?.pointerMove(x, y, btn);
    settingsDispatcher?.pointerMove(x, y, btn); // hover visuals + slider drag while the modal is open
    lastUiX = x;
    lastUiY = y; // track for the build-bar hover-info hit-test (render loop)
    // Fix 1: while the modal is open every canvas move is UI-owned so a right/middle-drag started
    // when the modal was already open cannot pan the world behind it.
    if (uiPressActive || settingsModal.isOpen()) e.stopImmediatePropagation();
  },
  { capture: true },
);
// The browser took the pointer away (a system gesture, a palm, the window losing it): the UI-owned
// gesture ends without activating anything. A world-owned one goes on to the world's own cancel.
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
// audit-48 / sweep-03 — THE INVARIANT: a gesture that can START must always be able to END.
//
// With pointer capture the release of every press comes back to the canvas, even when it lands on
// the browser chrome or a second monitor. Capture can fail, though (a pointer the browser no
// longer tracks), and focus can go with no release at all (Alt-Tab). Before audit-48, either left
// `uiPressActive` set forever: the capture-phase move then stopImmediatePropagation()'d every event,
// so world hover, camera pan and build drags all went dead. To the player the game just stopped
// responding.
//
// Farm had the identical bug in `ui/canvas/ui-host.ts` (the two drifted into it by copying) and was
// fixed in the same pass (audit-48). sweep-03 converged both hosts onto `@engine/ui`'s
// `cancelPointer()` (added when MateQuest hit the same gap, `games/mathquest/client/src/main.ts`):
// it abandons every root's in-flight press without activating anything and needs no coordinates —
// a drag in flight still gets its "end" event, with `cancelled: true`, reported at the press origin,
// so a road/wall drag settles rather than sticking.
//
// The capture-phase canvas listener keeps owning DISPATCH; this is only about ownership-clearing.
//
// ORDERING: this is a BUBBLE-phase window listener, so for a release inside the canvas the canvas
// capture listener has already run. When it owned the gesture it also called
// stopImmediatePropagation(), so the event never reaches here at all. The containment guard
// makes that independent of the propagation detail rather than reliant on it.
function endUiGesture(): void {
  if (uiDispatcher === undefined) return;
  if (!uiPressActive) return;
  // Abandon each root's in-flight press rather than replaying it as a pointerUp at a coordinate
  // that may not correspond to anything (outside the canvas, or absent entirely on a blur).
  newGameDispatcher?.cancelPointer();
  uiDispatcher.cancelPointer();
  inspectDispatcher?.cancelPointer();
  villagerDispatcher?.cancelPointer();
  siegeDispatcher?.cancelPointer();
  buildBarDispatcher?.cancelPointer();
  settingsDispatcher?.cancelPointer();
  // Leaving ownership set would eat the player's NEXT world press.
  uiPressActive = false;
}

const hostWindow = canvas.ownerDocument.defaultView ?? window;

hostWindow.addEventListener("pointerup", (e) => {
  const target = e.target;
  // Released on the canvas (or captured to it) → the capture-phase listener above already did it.
  if (target instanceof Node && (target === canvas || canvas.contains(target))) return;
  endUiGesture();
});

// Belt and braces: focus can be lost mid-drag with no release delivered anywhere (Alt-Tab, a
// native context menu, an OS window switch). Twin of audit-47's keyboard reset.
hostWindow.addEventListener("blur", () => {
  endUiGesture();
});
canvas.addEventListener(
  "wheel",
  (e) => {
    if (uiDispatcher === undefined) return;
    const { x, y } = eventToCssPx(e);
    // Brief 103: picker up → no zooming the (empty) world behind the founding choice.
    if (newGameOpen()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    const hudC = uiDispatcher.wheel(x, y, e.deltaY).consumed;
    const inspectC = inspectDispatcher?.wheel(x, y, e.deltaY).consumed ?? false;
    const villagerC = villagerDispatcher?.wheel(x, y, e.deltaY).consumed ?? false; // FIX B
    const siegeC = siegeDispatcher?.wheel(x, y, e.deltaY).consumed ?? false; // chunk 1A
    const barC = buildBarDispatcher?.wheel(x, y, e.deltaY).consumed ?? false;
    // Modal open: swallow wheel over its rect (don't zoom the world under the dialog).
    const settingsC = settingsDispatcher?.wheel(x, y, e.deltaY).consumed ?? false;
    // Fix 1: while the modal is open ALL canvas wheel events are swallowed regardless of whether
    // the pointer lands on a modal widget — the backdrop must not zoom the world underneath.
    if (hudC || inspectC || villagerC || siegeC || barC || settingsC || settingsModal.isOpen()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  { capture: true, passive: false },
);
// Keyboard: the UI consumes Tab (focus traversal) + Enter/Space (activate focused button)
// when a HUD widget is focused, so world key handlers (Escape/C) don't double-fire. Run in
// capture so it precedes the window-level world keydown listeners. The sim keys (Space, 1/2/4)
// are the exception outside the settings modal: they are never offered to the dispatchers, so
// Space pauses whichever root holds focus — see the sim-key handler at the bottom of this file.
//
// IMPORTANT: when a real mirror <button> already holds DOM focus, NATIVE Tab/Enter +
// the mirror's own listeners drive things (mirror focusin → onFocusNode → dispatcher.focus,
// and the <button>'s click → node.onActivate). Intercepting here would fight that, so we
// only run the dispatcher's keyboard path when focus is NOT inside the mirror DOM (the
// canvas-focused path). Other typing targets are also skipped.
window.addEventListener(
  "keydown",
  (e) => {
    if (uiDispatcher === undefined) return;
    const active = document.activeElement as HTMLElement | null;
    // Brief 103: while the picker is up it is the ONLY keyboard target — every world/HUD key handler
    // is blocked (there is no sim to drive yet). When one of its mirror <button>s holds DOM focus,
    // native Tab/Enter + the mirror's own listeners drive it, so don't fight them (same guard the
    // other mirrors get); either way the event stops here. No Escape wiring: it is not dismissable.
    if (newGameOpen()) {
      const inMirror = active !== null && newGameA11yMount !== null && newGameA11yMount.contains(active);
      if (!inMirror) {
        newGameDispatcher?.key({ key: e.key, shiftKey: e.shiftKey });
        newGameMirror?.setFocus(newGameDispatcher?.focused()?.id ?? null);
      }
      e.stopImmediatePropagation();
      return;
    }
    if (active !== null && a11yMount !== null && a11yMount.contains(active)) return;
    // Same mirror-focus guard for the siege/status panel's own a11y mount: when a real siege mirror
    // <button> (the "Status" toggle) holds DOM focus, native Tab/Enter + the mirror's listeners
    // drive it — don't fight them. (This is the todo-2026-07-16 fix: siegeDispatcher was missing
    // from this whole chain, so the collapsible Status toggle was unreachable by keyboard alone.)
    if (active !== null && siegeA11yMount !== null && siegeA11yMount.contains(active)) return;
    // Same mirror-focus guard for the inspect panel's own a11y mount: when a real inspect mirror
    // <button> holds DOM focus, native Tab/Enter + the mirror's listeners drive it — don't fight.
    if (active !== null && inspectA11yMount !== null && inspectA11yMount.contains(active)) return;
    // Same guard for the build bar's a11y mount: when a real toolbar mirror <button> holds DOM
    // focus, native Tab/Enter + the mirror's listeners drive it — don't fight them.
    if (active !== null && buildBarA11yMount !== null && buildBarA11yMount.contains(active)) return;
    // Same guard for the settings modal's a11y mount: when a real modal mirror control (button /
    // checkbox / range) holds DOM focus, native Tab/Enter/Arrow + the mirror's listeners drive it.
    if (active !== null && settingsA11yMount !== null && settingsA11yMount.contains(active)) return;
    if (active !== null && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return;
    // Outside the modal, the sim keys skip the widget dispatchers and reach the sim-key handler:
    // no widget acts on a digit, and Space pauses rather than activating a focused button.
    if (isSimKey(e) && !settingsModal.isOpen()) return;
    const hudConsumed = uiDispatcher.key({ key: e.key, shiftKey: e.shiftKey }).consumed;
    // Todo 2026-07-16: forward to the siege/status dispatcher too, consistent with every other
    // in-canvas root below — this is what makes the collapsible "Status" toggle Tab-reachable.
    const siegeConsumed = siegeDispatcher?.key({ key: e.key, shiftKey: e.shiftKey }).consumed ?? false;
    // Forward to the inspect dispatcher too (inert/null root while closed → not consumed).
    const inspectConsumed = inspectDispatcher?.key({ key: e.key, shiftKey: e.shiftKey }).consumed ?? false;
    const barConsumed = buildBarDispatcher?.key({ key: e.key, shiftKey: e.shiftKey }).consumed ?? false;
    // Settings modal: route Tab/Enter/Space/Arrow into the modal while it's open (null root → inert).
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

/**
 * A right press released within the click slop of where it went down is a CLICK, and leaves the
 * placement tool; one that moves past the slop is a pan drag and keeps the tool. Measured as the
 * pointer's furthest excursion during the press (not just press-vs-release), so a pan that wanders
 * back to its start is still a pan. The pan itself only starts past the slop too (brief 35), so a
 * still right-click never nudges the camera.
 */
interface RightPress {
  readonly x: number;
  readonly y: number;
  readonly slop: number;
  moved: boolean;
}
/** The world-owned right press in flight (null when none), for the still-click test above. */
let rightPress: RightPress | null = null;
/** A world-owned left press is down (its press seen, its release not yet). */
let primaryPressInFlight = false;
/**
 * Set when the tool was left (Escape / still right-click) while a left press was down: that
 * press's release lands in "none" mode, and must not open inspect or pick a villager under the
 * cursor. Cleared by the release it swallows, or by the next left press.
 */
let swallowIdleClick = false;

/**
 * Leave any placement tool for "none" — the same `setTool("none")` the build bar's Cancel (X)
 * calls, so the mode label and the bar highlight follow. An in-progress road/wall drag is ended
 * and its tiles DROPPED (nothing is sent), so a cancelled run never lands half-placed.
 * Returns whether there was a tool to leave.
 */
function leavePlacementTool(): boolean {
  if (placementState.mode === "none") return false;
  if (placementState.isDraggingRoad) placementState.endRoadDrag(); // discard the run
  if (primaryPressInFlight) swallowIdleClick = true;
  setTool("none");
  return true;
}

/** The buildings the cursor ghost is checked against: the town, plus what the player has placed and the sim not yet answered. */
function cursorBuildings(): readonly BuildingSnapshot[] {
  return pendingPlacements.withPending(currentBuildings);
}

/** `PointerEvent.buttons` bit for a `PointerEvent.button` (left 1, right 2, middle 4). */
function buttonBit(button: number): number {
  return button === 1 ? 4 : button === 2 ? 2 : button === 0 ? 1 : 0;
}

function worldPress(e: PointerEvent, button: number): void {
  // Right button (2) pans the camera; left button (0) interacts/builds. A right press that never
  // moves past the slop is a click instead: it leaves the placement tool on release.
  if (button === 2) {
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    rightPress = { x: e.clientX, y: e.clientY, slop: clickSlopPx(e.pointerType), moved: false };
    return;
  }
  if (button !== 0) return;
  primaryPressInFlight = true;
  swallowIdleClick = false; // a fresh press: any earlier swallow is stale
  placementState.updateCursor(e, canvas, camera, iso, terrain, cursorBuildings());
  if (placementState.mode === "road" || placementState.mode === "wall") {
    placementState.startRoadDrag();
    updateModeLabel(); // show the initial drag length readout
  }
}

function worldRelease(e: PointerEvent, button: number): void {
  if (button === 2) {
    // End of a right press: a pan ends here; a still one is a click and leaves the tool. Either
    // way it never commits a road/wall run a left drag has in progress (only the left release does).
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
        // Roads are drawn freehand; if the trail crosses an un-roadable tile the
        // sim will gap it there — tell the player why.
        if (routeBlocked) toasts.push("No clear road route — blocked", performance.now());
        client.sendCommand({ type: "placeRoad", payload: { tiles } });
      }
    }
    updateModeLabel(); // drag ended → drop the length readout from the label
    return;
  }
  // The rest is a CLICK: a world-owned left press released over the canvas. It acts here, on the
  // release itself (brief 35), not on a `click` the browser may or may not send after it.
  if (!pressed || !overCanvas(e)) return;
  worldClick(e);
}

/** A left click on the world, in the current tool: place, demolish, upgrade, or (no tool) inspect/follow. */
function worldClick(e: PointerEvent): void {
  if (swallowIdleClick) {
    // This press began in a placement tool that Escape / a still right-click left mid-press: its
    // release is not an idle click on whatever happens to be under the cursor.
    swallowIdleClick = false;
    return;
  }
  if (isPanning) return; // a left release mid right-drag pan is the tail of the pan, not a click
  placementState.updateCursor(e, canvas, camera, iso, terrain, cursorBuildings());

  if (placementState.mode === "place") {
    const ghost = placementState.ghost();
    if (ghost !== null && ghost.valid) {
      const type = placementState.selectedType;
      client.sendCommand({
        type: "placeBuilding",
        payload: { buildingType: type, x: ghost.tileX, y: ghost.tileY },
      });
      // Brief 35: show it on this release's frame, before the sim's tick answers (pending-placements.ts),
      // and check the ghost against it at once, so it reads as taken.
      pendingPlacements.add(type, ghost.tileX, ghost.tileY, ghost.w, ghost.h, performance.now(), localPlayerId);
      placementState.updateCursor(e, canvas, camera, iso, terrain, cursorBuildings());
      // OpenTTD-influence: a service that reaches no homes is an invisible
      // no-op — say so. Reuses the same centre/radius the sim scores against.
      if (COVERAGE_SERVICE[type] !== undefined) {
        const cx = ghost.tileX + Math.floor(ghost.w / 2);
        const cy = ghost.tileY + Math.floor(ghost.h / 2);
        if (housesInRadius(currentBuildings, cx, cy, serviceRadius(type)) === 0) {
          toasts.push(`${type} covers 0 homes — move it closer`, performance.now());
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
  if (placementState.mode !== "none") return; // road/wall act on their drag, above

  // In idle ("none") mode, left-click resolves with this precedence (inspect chunk 2):
  //   1. BUILDING under the cursor → open/replace the inspect panel (and do NOT also pick a
  //      villager — a building takes precedence over a villager standing on it).
  //   2. otherwise a VILLAGER under the cursor → follow-cam lock (existing behaviour).
  //   3. otherwise EMPTY ground → close the inspect panel if open, else release any follow.
  // (Presses the UI consumed never reach here — the capture-phase handler stopped them.)
  const { tx, ty } = eventTile(e);
  if (openInspectAtTile(tx, ty)) return; // 1: building → inspect (precedence over villager)
  const picked = nearestVillager(currentVillagers, tx, ty);
  if (picked !== null) {
    setFollowId(picked); // 2: villager → follow-cam
    // Force a layout + a11y reconcile on this (re)open, even when following a villager whose
    // job/fsm/cargo happens to match the last one followed (firstRefresh is per-LIFETIME).
    villagerPanel?.markOpened();
  } else {
    // 3: empty ground → close inspect first (if open), else release any follow.
    if (inspectOpen()) closeInspect();
    else if (followId !== null) clearFollow();
  }
}

canvas.addEventListener("pointerdown", (e) => {
  if (!inputReady) return; // camera not yet created (async boot) — ignore early events
  worldPress(e, e.button);
});

canvas.addEventListener("pointerup", (e) => {
  if (!inputReady) return; // camera not yet created (async boot) — ignore early events
  worldRelease(e, e.button);
});

// The browser took the pointer away mid-gesture: nothing is committed. A pan stops, a road/wall run
// is dropped (as Escape drops it), and the press's release will never come.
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
  // A captured pointer only "leaves" once it is released; an uncaptured one mid-press ends its pan.
  isPanning = false;
  // A right press that leaves the canvas is not a still click, even if it is released back inside.
  rightPress = null;
});

canvas.addEventListener("pointermove", (e) => {
  if (!inputReady) return; // camera not yet created (async boot) — ignore early events
  // Pointer events send pointerdown only for the first button of a gesture and pointerup only for
  // the last: a second button going down or up mid-gesture (a right-drag pan during a left road
  // drag) arrives as a pointermove with `button` set to it.
  if (e.button >= 0) {
    if ((e.buttons & buttonBit(e.button)) !== 0) worldPress(e, e.button);
    else worldRelease(e, e.button);
  }
  if (
    rightPress !== null &&
    !rightPress.moved &&
    pastSlop(e.clientX - rightPress.x, e.clientY - rightPress.y, rightPress.slop)
  ) {
    rightPress.moved = true; // past the slop: this right press is a pan drag, not a click
    isPanning = true; // from the press point: the first step covers the slop it took to get here
  }
  if (isPanning) {
    // Convert CSS-px pointer delta to world-px using the live GPU scale.
    // sx = canvas.width (device px) / camera.worldUnitsX. dpr maps CSS→device.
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
  // Live upgrade hint: refresh the mode label as the cursor moves over buildings.
  if (placementState.mode === "upgrade") updateModeLabel();
  // Live road/wall length readout: refresh the label while a drag is in progress.
  if (placementState.isDraggingRoad) updateModeLabel();
});

canvas.addEventListener(
  "wheel",
  (e) => {
    if (!inputReady) return; // camera not yet created (async boot) — ignore early events
    e.preventDefault();
    // Zoom toward the cursor: keep the world point under the pointer fixed.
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

// ---------------------------------------------------------------------------
// Follow-cam (brief 19): left-click a villager to lock-follow; left-click on
// empty space or Escape releases. Release-on-despawn is handled in render-loop.ts.
// (Right-drag is the camera pan gesture.)
// ---------------------------------------------------------------------------

let isPanning = false;
let lastMouseX = 0;
let lastMouseY = 0;

/** Whether the service-coverage overlay (toggled with `C`) is on. Read by render-loop.ts. */
export let coverageOverlay = false;

/** Resolve a pointer event to the tile under the cursor (device-px → tile). */
function eventTile(e: MouseEvent): { tx: number; ty: number } {
  const { sx, sy } = eventToDevicePx(e, canvas);
  fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
  return screenToTile(iso, transformOf(camera, canvas.width, canvas.height), sx, sy);
}

// Right-click is the pan gesture, so suppress the browser context menu over
// the canvas (otherwise a right-drag pan pops the menu on release).
canvas.addEventListener("contextmenu", (e) => {
  e.preventDefault();
});

/**
 * Escape — ONE handler, so one press peels exactly ONE layer, most recently opened first:
 *
 *   0. new-game picker up → nothing. It is deliberately not dismissable; the capture-phase key
 *      handler above stops every key while it is up, so this never even sees the event.
 *   1. settings modal open → close it, and ONLY it (it is modal: nothing behind it reacts).
 *   2. a placement tool selected (place / road / wall / demolish / upgrade) → leave it for
 *      "none", dropping any road/wall run being dragged (`leavePlacementTool`).
 *   3. inspect panel open → close it.
 *   4. following a villager → release the follow-cam.
 *
 * Tool before inspect: the inspect panel only opens from a "none"-mode click, so when both are up
 * the tool was picked after it — and the tool is the layer that makes the next click do something
 * (demolish!). Follow can't coexist with a tool (picking one releases it), so 2 vs 4 never ties.
 * (These used to be two separate window listeners, so Escape with the modal open ALSO closed an
 * open inspect panel behind it.)
 */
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

// `C` toggles the service-coverage overlay (OpenTTD-influence brief). Ignore it
// while typing in a form control or with a modifier held (keeps Ctrl+C copy).
window.addEventListener("keydown", (e) => {
  if (e.key !== "c" && e.key !== "C") return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target as HTMLElement | null;
  if (t !== null && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
  coverageOverlay = !coverageOverlay;
  toasts.push(coverageOverlay ? "Coverage overlay ON — faith/safety/goods" : "Coverage overlay OFF", performance.now());
});

/** Space or 1/2/4 with no modifier held: the sim keys (pause, speed). */
function isSimKey(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  return e.key === " " || e.code === "Space" || e.key === "1" || e.key === "2" || e.key === "4";
}

/**
 * Sim controls on the keyboard: Space pauses, 1/2/4 pick a speed (playtest-02, 2026-09-20).
 *
 * These existed only as in-canvas buttons, and when the HUD overflowed its viewport the buttons
 * were positioned off-screen — leaving pausing a settlement sim reachable only by tabbing onto
 * something invisible. The layout bug is fixed, but a control this central should not have been
 * input-gated on layout in the first place: these are the genre-standard bindings and they route
 * through the SAME command path as the buttons (`sim-client`'s `togglePause`/`setSpeedAndResume`,
 * which already drop non-host commands), so host gating and snapshot-derived state are unchanged.
 *
 * They work WHICHEVER in-canvas root holds focus — HUD, Status, inspect, build bar — on the
 * dispatcher path and on the a11y-mirror `<button>` path alike (2026-10-28). Only three things
 * block them: typing in a text field, the settings modal (it owns the keyboard), and the new-game
 * picker (the capture handler stops every key while it is up).
 *
 * DECISION (2026-10-28): Space PAUSES even when a widget holds focus; Enter is the key that
 * activates a focused button. Until then this handler stood down whenever the HUD or Status
 * dispatcher had a focused node, and the dispatchers took Space as "activate". But dispatcher focus
 * is sticky and mostly invisible: one Tab focuses a node in EVERY root at once, a pointer press
 * moves focus without a miss ever clearing it, and the Status mirror has no focus bridge back to its
 * dispatcher, so after a single Tab its toggle stayed focused for the rest of the session. Space
 * then meant "re-press whatever was focused last" (re-pick a tool, collapse Status) instead of the
 * genre's pause. Inside the settings modal Space keeps toggling the focused control.
 */
window.addEventListener("keydown", (e) => {
  if (!isSimKey(e)) return;
  const t = e.target as HTMLElement | null;
  if (t !== null && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
  if (settingsModal.isOpen()) return; // the modal owns the keyboard while it is up

  // preventDefault also keeps a focused mirror <button> from treating Space as a click.
  e.preventDefault();
  if (e.key === " " || e.code === "Space") togglePause();
  else setSpeedAndResume(Number(e.key));
});
