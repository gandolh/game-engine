import { clickSlopPx, pastSlop } from "@engine/ui";
import type { InputDispatcher } from "@engine/ui";

export interface CanvasInputHost {
  inMap(): boolean;
  readonly dispatcher: InputDispatcher;
  syncFocus(): void;
  mapClick(x: number, y: number): void;
  mapPan(dx: number, dy: number): void;
  mapHover(x: number, y: number): void;
}

export interface CanvasInput {
  reset(): void;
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
  let owner: "map" | "widgets" | null = null;
  let mapPress: MapPress | null = null;

  const cssPx = (e: MouseEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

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
        host.mapPan(mapPress.lastX - x, mapPress.lastY - y);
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
      const onCanvas = x >= 0 && y >= 0 && x < rect.width && y < rect.height;
      if (press !== null && !press.dragging && onCanvas && host.inMap()) host.mapClick(x, y);
      return;
    }
    host.dispatcher.pointerUp(x, y);
  };

  const onCancel = (): void => cancel();

  const hostWindow = canvas.ownerDocument.defaultView ?? window;
  const onWindowUp = (e: PointerEvent): void => {
    const target = e.target;
    if (target instanceof Node && canvas.contains(target)) return;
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
