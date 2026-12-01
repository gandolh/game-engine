/**
 * MateQuest's canvas pointer input (corpus brief 35), moved out of `main.ts` so it can be tested.
 *
 * Pointer events, not mouse events: one path for a mouse, a pen and a finger (the owner plays on an Android phone),
 * and `setPointerCapture` on every press, so its release comes back to the canvas wherever it lands. The canvas
 * has `touch-action: none` (`style.css`), so the browser never takes a touch away to scroll or zoom the page.
 *
 * Who owns a gesture is decided at the PRESS, by the mode then: in `"map"` mode the press belongs to the spatial
 * map (`ui/map-screen.ts`, custom-drawn, no widget tree); in every other mode to the widget `InputDispatcher`. The
 * moves and the release go to that owner even if a snapshot changes the mode mid-press, so no press is left
 * half-handled.
 *
 * A map press becomes a camera pan only once it moves past the click slop (`@engine/ui`'s `clickSlopPx`: 5 px for
 * a mouse, 10 for a finger), measured from where it went down; released before that, it is a click on a node or
 * on the RO | EN toggle. The widget dispatcher applies the same slop to its buttons: before brief 35 it had none,
 * so a 1 px wobble between press and release turned a keypad tap into a drag and the digit never arrived.
 *
 * Every press, like before, acts on its release, and the release is handled in its own event: a typed digit is in
 * the buffer before the next frame draws it, and a command is posted to the sim worker there and then.
 */
import { clickSlopPx, pastSlop } from "@engine/ui";
import type { InputDispatcher } from "@engine/ui";

/** What the canvas input drives. `main.ts` wires it to the latest snapshot, the dispatcher and the map screen. */
export interface CanvasInputHost {
  /** Is the map the current screen? (The latest snapshot's mode is `"map"`.) */
  inMap(): boolean;
  /** The widget screens' dispatcher (combat, level-up, loot, run over). */
  readonly dispatcher: InputDispatcher;
  /** Mirror the dispatcher's focus into the a11y DOM after a press moved it. */
  syncFocus(): void;
  /** A map press released inside the slop: a click at canvas CSS px (a node, or the locale toggle). */
  mapClick(x: number, y: number): void;
  /** A map drag past the slop moved by (dx, dy) CSS px: pan the map the other way. */
  mapPan(dx: number, dy: number): void;
  /** The pointer hovers the map at canvas CSS px, no press down. */
  mapHover(x: number, y: number): void;
}

export interface CanvasInput {
  /** Drop any press in flight without acting on it (the locale toggle re-inits the run). */
  reset(): void;
  /** Remove every listener. */
  dispose(): void;
}

interface MapPress {
  readonly startX: number;
  readonly startY: number;
  readonly slop: number;
  lastX: number;
  lastY: number;
  dragging: boolean;
}

export function attachCanvasInput(canvas: HTMLCanvasElement, host: CanvasInputHost): CanvasInput {
  /** Who owns the press in flight: the map, the widgets, or nobody. */
  let owner: "map" | "widgets" | null = null;
  let mapPress: MapPress | null = null;

  const cssPx = (e: MouseEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  /** Abandon the press in flight: nothing activates, nothing stays pressed. */
  function cancel(): void {
    if (owner === "widgets") host.dispatcher.cancelPointer();
    owner = null;
    mapPress = null;
  }

  const onDown = (e: PointerEvent): void => {
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Not an active pointer (a synthetic event): the window listeners below still end the press.
    }
    const { x, y } = cssPx(e);
    const slop = clickSlopPx(e.pointerType);
    if (host.inMap()) {
      owner = "map";
      mapPress = { startX: x, startY: y, slop, lastX: x, lastY: y, dragging: false };
      return;
    }
    owner = "widgets";
    host.dispatcher.pointerDown(x, y, "primary", slop);
    host.syncFocus();
  };

  const onMove = (e: PointerEvent): void => {
    const { x, y } = cssPx(e);
    if (owner === "map" && mapPress !== null) {
      if (!mapPress.dragging && pastSlop(x - mapPress.startX, y - mapPress.startY, mapPress.slop)) {
        mapPress.dragging = true;
      }
      if (mapPress.dragging) {
        // From the last point a pan saw — the press point at first, so the slop it took to get here is not lost.
        host.mapPan(mapPress.lastX - x, mapPress.lastY - y); // the world moves opposite the drag
        mapPress.lastX = x;
        mapPress.lastY = y;
      }
      return;
    }
    if (owner === null && host.inMap()) {
      host.mapHover(x, y);
      return;
    }
    host.dispatcher.pointerMove(x, y);
  };

  const onUp = (e: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const was = owner;
    const press = mapPress;
    owner = null;
    mapPress = null;
    if (was === "map") {
      // A press that never became a drag is a click — if the map is still the screen and the release is on it.
      const onCanvas = x >= 0 && y >= 0 && x < rect.width && y < rect.height;
      if (press !== null && !press.dragging && onCanvas && host.inMap()) host.mapClick(x, y);
      return;
    }
    host.dispatcher.pointerUp(x, y);
  };

  // The browser took the pointer away (a system gesture, a palm): the press ends without acting.
  const onCancel = (): void => cancel();

  // A press whose release the canvas never sees (no capture: a pointer the browser no longer tracks) ends on the
  // window instead; focus lost mid-press (Alt-Tab) ends it with no release at all. `ownerDocument.defaultView`, not
  // the global `window`: the canvas may live in another document (jsdom, an iframe).
  const hostWindow = canvas.ownerDocument.defaultView ?? window;
  const onWindowUp = (e: PointerEvent): void => {
    const target = e.target;
    if (target instanceof Node && canvas.contains(target)) return; // the canvas's own listener has it
    cancel();
  };
  const onBlur = (): void => cancel();

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  hostWindow.addEventListener("pointerup", onWindowUp);
  hostWindow.addEventListener("blur", onBlur);

  return {
    reset(): void {
      owner = null;
      mapPress = null;
    },
    dispose(): void {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      hostWindow.removeEventListener("pointerup", onWindowUp);
      hostWindow.removeEventListener("blur", onBlur);
    },
  };
}
