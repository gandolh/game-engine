/**
 * Free orbit/pan/zoom "god-cam" pointer wiring (chunk hollow-09a) — extracted
 * from `render3d-demo.ts`'s inline event handlers so `app.ts` doesn't repeat
 * them. Drag = orbit, shift-drag or right-drag = pan, wheel = zoom. Pure DOM
 * plumbing over the engine's `OrbitCamera` (camera3d.ts) — no sim coupling.
 * Its click-vs-drag rule is tested in `camera-input.test.ts` (brief 35).
 *
 * Chunk hollow-09c additions: `onClick` (click-to-inspect's ray-pick trigger)
 * and `onPan` (cancels follow-cam — see `app.ts`'s `setFollow` doc). Both
 * are natural extensions of the pointer bookkeeping this module already
 * does, not new concerns — `onClick` reuses `render3d-demo.ts`'s own
 * drag-distance-below-threshold "was this a click, not a drag" heuristic.
 *
 * Brief 35 (a click on the canvas acts, at once): a press only becomes an
 * orbit or a pan once it moves past the click slop, measured straight from
 * where it went down — before, the camera turned from the first pixel and a
 * click had to stay under 4 px of accumulated movement, so a click's own
 * wobble swung the view and a finger's tap was lost as a drag. A finger gets
 * more room than a mouse, and the canvas has `touch-action: none`
 * (`style.css`) so the browser never takes a touch to scroll the page; a
 * `pointercancel` (the browser took the pointer anyway) ends the gesture
 * without a click.
 */
import type { OrbitCamera } from "@engine/core/render3d";

export interface CameraInputCallbacks {
  /** Fired on pointerup when the drag distance stayed below the
   *  click-vs-drag threshold — `sx`/`sy` are canvas-local CSS pixel
   *  coordinates (relative to `canvas.getBoundingClientRect()`), the same
   *  space `rayFromScreen` expects when paired with the CSS-pixel rect
   *  width/height. */
  onClick?(sx: number, sy: number): void;
  /** Fired whenever a pan (shift-drag or right-drag) actually moves the
   *  camera target — the signal `app.ts` uses to cancel an active
   *  follow-cam (a manual pan means the player wants to look somewhere
   *  else, per the brief). Not fired for orbit/zoom (those stay usable
   *  while following). */
  onPan?(): void;
}

export interface CameraInputHandle {
  /** Removes every listener this call added — call on teardown/hot-reload. */
  dispose(): void;
}

/**
 * The click slop, in CSS px: how far a press may move from where it went down
 * and still be a click. The same values as `@engine/ui`'s `CLICK_SLOP_PX` and
 * `TOUCH_SLOP_PX` (Hollow does not use `@engine/ui`): a mouse holds still to a
 * pixel or two; a fingertip rolls as it lifts.
 */
const CLICK_SLOP_PX = 5;
const TOUCH_SLOP_PX = 10;

export function wireOrbitCameraInput(
  canvas: HTMLCanvasElement,
  camera: OrbitCamera,
  callbacks: CameraInputCallbacks = {},
): CameraInputHandle {
  let dragButton: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let slop = CLICK_SLOP_PX;
  /** Past the slop: this press is an orbit/pan, and its release is no click. */
  let dragging = false;

  const onContextMenu = (e: MouseEvent): void => e.preventDefault();

  const onPointerDown = (e: PointerEvent): void => {
    dragButton = e.button;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    slop = e.pointerType === "touch" ? TOUCH_SLOP_PX : CLICK_SLOP_PX;
    dragging = false;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Not an active pointer (a synthetic event): nothing to capture.
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (dragButton === null) return;
    if (!dragging) {
      const ox = e.clientX - startX;
      const oy = e.clientY - startY;
      if (ox * ox + oy * oy <= slop * slop) return; // still a click: the camera holds still
      dragging = true; // from here on a drag; its first step covers the slop it took to get here
    }
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    const isPan = dragButton === 2 || e.shiftKey;
    if (isPan) {
      const panScale = camera.distance * 0.0015;
      camera.pan(-dx * panScale, dy * panScale);
      callbacks.onPan?.();
    } else {
      camera.orbit(-dx * 0.005, dy * 0.005);
    }
  };

  const onPointerUp = (e: PointerEvent): void => {
    const wasClick = dragButton !== null && !dragging;
    dragButton = null;
    dragging = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Never captured (a synthetic event).
    }
    if (wasClick && callbacks.onClick) {
      const rect = canvas.getBoundingClientRect();
      callbacks.onClick(e.clientX - rect.left, e.clientY - rect.top);
    }
  };

  // The browser took the pointer away: the gesture ends where it is, with no click.
  const onPointerCancel = (): void => {
    dragButton = null;
    dragging = false;
  };

  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    camera.zoom(Math.exp(e.deltaY * 0.001));
  };

  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  return {
    dispose(): void {
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("wheel", onWheel);
    },
  };
}
