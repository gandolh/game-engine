import { UISurface, clickSlopPx, createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror, UINode } from "@engine/ui";
import type { RendererLike } from "@engine/core";

export interface UIRootHandle {
  readonly getRoot: () => UINode | null;
  readonly dispatcher: InputDispatcher;
  readonly mirror: A11yMirror | null;
  readonly a11yMount: HTMLElement | null;
}

export interface RegisterRootOptions {
  getRoot: () => UINode | null;
  a11yMount?: HTMLElement | null;
  a11yLabel?: string;
}

export interface UIHost {
  readonly surface: UISurface;
  registerRoot(opts: RegisterRootOptions): UIRootHandle;
  readonly roots: readonly UIRootHandle[];
  isPressActive(): boolean;
}

function eventToCssPx(canvas: HTMLCanvasElement, e: MouseEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function pointerButtonOf(e: MouseEvent): "primary" | "secondary" | "auxiliary" {
  return e.button === 2 ? "secondary" : e.button === 1 ? "auxiliary" : "primary";
}

export function createUIHost(renderer: RendererLike, canvas: HTMLCanvasElement): UIHost {
  const surface = new UISurface(renderer);
  const roots: UIRootHandle[] = [];

  let uiPressActive = false;

  function syncFocusToMirrors(): void {
    for (const r of roots) r.mirror?.setFocus(r.dispatcher.focused()?.id ?? null);
  }

  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (roots.length === 0) return;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Not an active pointer (a synthetic event): the window listeners below still end it.
      }
      const { x, y } = eventToCssPx(canvas, e);
      const btn = pointerButtonOf(e);
      const slop = clickSlopPx(e.pointerType);
      let consumed = false;
      for (const r of roots) {
        if (r.dispatcher.pointerDown(x, y, btn, slop).consumed) consumed = true;
      }
      if (consumed) {
        uiPressActive = true;
        e.stopImmediatePropagation();
        syncFocusToMirrors();
      }
    },
    { capture: true },
  );

  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (roots.length === 0) return;
      const { x, y } = eventToCssPx(canvas, e);
      const btn = pointerButtonOf(e);
      for (const r of roots) r.dispatcher.pointerUp(x, y, btn);
      if (uiPressActive) e.stopImmediatePropagation();
      uiPressActive = false;
    },
    { capture: true },
  );

  canvas.addEventListener(
    "pointercancel",
    (e) => {
      if (roots.length === 0 || !uiPressActive) return;
      endGesture();
      e.stopImmediatePropagation();
    },
    { capture: true },
  );

  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (roots.length === 0) return;
      const { x, y } = eventToCssPx(canvas, e);
      const btn = pointerButtonOf(e);
      for (const r of roots) r.dispatcher.pointerMove(x, y, btn);
      if (uiPressActive) e.stopImmediatePropagation();
    },
    { capture: true },
  );

  const hostWindow = canvas.ownerDocument.defaultView ?? window;

  function endGesture(): void {
    if (!uiPressActive) return;
    for (const r of roots) r.dispatcher.cancelPointer();
    uiPressActive = false;
  }

  hostWindow.addEventListener("pointerup", (e) => {
    if (roots.length === 0) return;
    const target = e.target;
    if (target instanceof Node && (target === canvas || canvas.contains(target))) return;
    endGesture();
  });

  hostWindow.addEventListener("blur", () => {
    if (roots.length === 0) return;
    endGesture();
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (roots.length === 0) return;
      const { x, y } = eventToCssPx(canvas, e);
      let consumed = false;
      for (const r of roots) {
        if (r.dispatcher.wheel(x, y, e.deltaY).consumed) consumed = true;
      }
      if (consumed) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    { capture: true, passive: false },
  );

  window.addEventListener(
    "keydown",
    (e) => {
      if (roots.length === 0) return;
      const active = document.activeElement as HTMLElement | null;
      if (active !== null) {
        if (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable) {
          return;
        }
        for (const r of roots) {
          if (r.a11yMount !== null && r.a11yMount.contains(active)) return;
        }
      }
      let consumed = false;
      for (const r of roots) {
        if (r.dispatcher.key({ key: e.key, shiftKey: e.shiftKey }).consumed) consumed = true;
      }
      if (consumed) {
        e.preventDefault();
        e.stopImmediatePropagation();
        syncFocusToMirrors();
      }
    },
    { capture: true },
  );

  function registerRoot(opts: RegisterRootOptions): UIRootHandle {
    const getRoot = opts.getRoot;
    const dispatcher = createInputDispatcher(getRoot);
    const a11yMount = opts.a11yMount ?? null;
    let mirror: A11yMirror | null = null;
    if (a11yMount !== null) {
      mirror = createA11yMirror(a11yMount, {
        rootLabel: opts.a11yLabel ?? "User interface",
        onFocusNode: (id) => {
          if (id === null) dispatcher.blur();
          else dispatcher.focus(id);
        },
      });
    }
    const handle: UIRootHandle = { getRoot, dispatcher, mirror, a11yMount };
    roots.push(handle);
    return handle;
  }

  return {
    surface,
    registerRoot,
    roots,
    isPressActive: () => uiPressActive,
  };
}
