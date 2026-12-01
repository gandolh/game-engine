import type { OrbitCamera } from "@engine/core/render3d";

export interface CameraInputCallbacks {
  onClick?(sx: number, sy: number): void;
  onPan?(): void;
}

export interface CameraInputHandle {
  dispose(): void;
}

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
      if (ox * ox + oy * oy <= slop * slop) return;
      dragging = true;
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
