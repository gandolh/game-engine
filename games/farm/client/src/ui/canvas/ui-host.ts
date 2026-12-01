/**
 * Farm Valley in-canvas UI host — the shared `@engine/ui` plumbing for the Farm client.
 *
 * This is the foundation the "render ALL Farm UI in-canvas" work builds on (chunk 1). It owns:
 *  - a single {@link UISurface} over the game renderer (the screen-space UI draw seam),
 *  - an ORDERED list of UI roots, each with its own {@link InputDispatcher} + optional a11y
 *    mirror (Citadel's per-root pattern — one dispatcher/mirror per panel so their Tab orders
 *    and click-consumption stay independent),
 *  - the CAPTURE-PHASE pointer/wheel/key listeners on the canvas that give the UI first dibs on
 *    every gesture before the world's own (bubble-phase) handlers act.
 *
 * ## Coordinates
 * The UISurface + `computeLayout` work in CSS **logical** px (canvas-relative, top-left origin) —
 * the same space the renderer's UI seam uses, NOT device px. `eventToCssPx` converts a pointer
 * event with `clientX/Y − rect.left/top` and does NOT multiply by devicePixelRatio.
 *
 * ## Pointer events (brief 35)
 * `pointerdown`/`pointermove`/`pointerup`/`pointercancel`, not mouse events: one path for a mouse,
 * a pen and a finger. Every press takes `setPointerCapture`, so its release comes back to the
 * canvas wherever it lands, and each press hands the dispatchers the click slop for its pointer
 * (`clickSlopPx`: a finger gets more room than a mouse before a press stops being a click).
 *
 * ## Gesture ownership (pointer "capture")
 * The OWNER of a pointer gesture is decided at PRESS, not per-event. `uiPressActive` is true while
 * a gesture whose press the UI consumed is in flight; it (not a per-event hit-test) decides
 * whether the world is blocked for that gesture's moves and release. This copies Citadel's fix for
 * pan stutter / lost drags / release-point mis-routing (see citadel `main/input.ts`). Ownership ends
 * with the release or a cancel, so nothing carries over into the next press.
 *
 * ## Gestures that end off-canvas
 * With capture, a release off the canvas still comes back to it (no widget under it, so nothing
 * activates). When capture fails, or focus goes with no release at all (Alt-Tab), the press would
 * leave a dispatcher's `active` node rendering pressed forever. This host abandons such a gesture
 * via `dispatcher.cancelPointer()` (`@engine/ui`, see corpus/wiki/engine-ui.md → "Pointer gestures
 * that end off-canvas") from a window-level `pointerup` outside the canvas and from `blur`,
 * converged 2026-09-19 onto the same primitive MateQuest uses (sweep-03).
 *
 * ## Extensibility
 * Later chunks register their own panels via {@link UIHost.registerRoot}, which wires a dispatcher
 * (fed the panel's live-or-null root) and, when a mount is given, an a11y mirror with a focus
 * bridge. The host forwards every canvas pointer/key event to ALL registered dispatchers in order
 * and treats the gesture as UI-owned if ANY consumed it. A root whose `getRoot()` returns `null`
 * (a hidden/closed panel) is inert — its dispatcher reports `consumed: false`.
 *
 * EDG32: this module emits NO colours (it only wires plumbing); panels own their palette.
 */
import { UISurface, clickSlopPx, createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror, UINode } from "@engine/ui";
import type { RendererLike } from "@engine/core";

/** A registered UI root: its live tree source + its dispatcher/mirror + a11y mount bookkeeping. */
export interface UIRootHandle {
  /** Returns the current laid-out root each frame, or `null` while the panel is hidden/closed. */
  readonly getRoot: () => UINode | null;
  /** The canvas-space input dispatcher bound to this root (inert while `getRoot()` is null). */
  readonly dispatcher: InputDispatcher;
  /** The hidden-DOM a11y mirror for this root, or `null` if no mount was supplied. */
  readonly mirror: A11yMirror | null;
  /** The a11y mount element (used by the keydown guard to detect DOM focus inside it), or `null`. */
  readonly a11yMount: HTMLElement | null;
}

/** Options for {@link UIHost.registerRoot}. */
export interface RegisterRootOptions {
  /** Returns the current laid-out root each frame, or `null` while hidden/closed. */
  getRoot: () => UINode | null;
  /** Optional hidden-DOM a11y mount. When present, an {@link A11yMirror} is created + focus-bridged. */
  a11yMount?: HTMLElement | null;
  /** Accessible landmark label for the a11y mirror (ignored without a mount). */
  a11yLabel?: string;
}

/**
 * The in-canvas UI host. Create ONE per client (in boot, after the renderer + font atlas exist),
 * register panels into it, and drive its per-frame surface begin/end around the panels' render.
 */
export interface UIHost {
  /** The shared screen-space UI surface — wrap panel `renderTree` calls between begin()/end(). */
  readonly surface: UISurface;
  /**
   * Register a UI root. Wires an {@link InputDispatcher} over `getRoot` and, when `a11yMount` is
   * given, an {@link A11yMirror} with the focus bridge. The root joins the ordered dispatch list
   * (registration order = event-forwarding + ownership-resolution order). Returns its handle so
   * the caller can drive `mirror.update` / `mirror.setFocus`.
   */
  registerRoot(opts: RegisterRootOptions): UIRootHandle;
  /** Every registered root, in registration order. */
  readonly roots: readonly UIRootHandle[];
  /** Whether a UI-owned pointer gesture is currently in flight (press → release). */
  isPressActive(): boolean;
}

/** Map a pointer event to canvas-relative CSS-logical px (NO devicePixelRatio multiply). */
function eventToCssPx(canvas: HTMLCanvasElement, e: MouseEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

/** Logical pointer button for the dispatcher (only `primary`/left activates). */
function pointerButtonOf(e: MouseEvent): "primary" | "secondary" | "auxiliary" {
  return e.button === 2 ? "secondary" : e.button === 1 ? "auxiliary" : "primary";
}

/**
 * Create the in-canvas UI host over `renderer`, attaching the capture-phase input listeners to
 * `canvas`. The listeners run in capture phase so they precede the world's bubble-phase handlers;
 * when the UI consumes an event they `stopImmediatePropagation()` so the world never also acts.
 */
export function createUIHost(renderer: RendererLike, canvas: HTMLCanvasElement): UIHost {
  const surface = new UISurface(renderer);
  const roots: UIRootHandle[] = [];

  // Gesture ownership: decided at PRESS (see module doc). `uiPressActive` is live between a
  // UI-consumed press and its release (or cancel).
  let uiPressActive = false;

  /** After a focus-moving event, mirror each root's dispatcher focus into its a11y DOM. */
  function syncFocusToMirrors(): void {
    for (const r of roots) r.mirror?.setFocus(r.dispatcher.focused()?.id ?? null);
  }

  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (roots.length === 0) return;
      // The release, the moves and a cancel of this press all come back to the canvas, even off it.
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Not an active pointer (a synthetic event): the window listeners below still end it.
      }
      const { x, y } = eventToCssPx(canvas, e);
      const btn = pointerButtonOf(e);
      const slop = clickSlopPx(e.pointerType);
      let consumed = false;
      // Forward to every root (inert while its getRoot() is null); the gesture is UI-owned if ANY
      // consumed the press.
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
      // Always forward so a UI-owned press completes/activates, but only block the world when the
      // UI owns this gesture. A world-owned release — even over a panel — must reach the world.
      for (const r of roots) r.dispatcher.pointerUp(x, y, btn);
      if (uiPressActive) e.stopImmediatePropagation();
      // The gesture ends here, and its ownership with it.
      uiPressActive = false;
    },
    { capture: true },
  );

  // The browser took the pointer away (a system gesture, a palm): a UI-owned press ends without
  // activating anything, and the world never hears of it.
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
      // Always forward so hover visuals update; only block the world (pan/drag) while the UI owns
      // the active gesture. Mere hover must NOT block world pan/drag.
      for (const r of roots) r.dispatcher.pointerMove(x, y, btn);
      if (uiPressActive) e.stopImmediatePropagation();
    },
    { capture: true },
  );

  // audit-48 / sweep-03 — THE INVARIANT: a gesture that can START must always be able to END.
  //
  // With pointer capture the release of every press comes back to the canvas. Capture can fail,
  // though (a pointer the browser no longer tracks), and before audit-48 a press released off the
  // canvas left `uiPressActive` set forever — from then on the capture-phase move
  // stopImmediatePropagation()d every event, so world hover, camera drag and pan all went dead
  // until a full press+release back inside the canvas happened to clear it. To the player the game
  // simply stopped responding.
  //
  // Farm's own camera drag already solved this three files over (`main/camera.ts` releases on
  // `window`); this brings the UI host in line. The capture-phase canvas listener keeps owning
  // DISPATCH — this is only about ownership-clearing.
  //
  // Originally (audit-48) this replayed the release as a real `pointerUp(x, y, btn)` at whatever
  // CSS px the outside event mapped to (clamped to nothing — it could land anywhere, including a
  // blur, which has no coordinates at all and fell back to the last-seen pointer position). That
  // predates `@engine/ui`'s `cancelPointer()` primitive; sweep-03 converges onto it, as MateQuest
  // already does (`games/mathquest/client/src/main.ts`). `cancelPointer()` abandons the press
  // without activating anything and needs no coordinates — a drag in flight still gets its "end"
  // event, with `cancelled: true`, reported at the press origin, so it settles rather than sticking.
  //
  // ORDERING: the window listener is BUBBLE phase, so for a release inside the canvas the canvas
  // capture listener has already run. When it owned the gesture it also called
  // stopImmediatePropagation(), so the event never even reaches here. The containment guard makes
  // that independent of the propagation detail rather than reliant on it.
  const hostWindow = canvas.ownerDocument.defaultView ?? window;

  function endGesture(): void {
    if (!uiPressActive) return;
    // Abandon the press in every root rather than replaying it as a pointerUp at a coordinate that
    // may not even correspond to anything (outside the canvas, or absent entirely on a blur).
    for (const r of roots) r.dispatcher.cancelPointer();
    // Leaving ownership set would eat the player's NEXT world press.
    uiPressActive = false;
  }

  hostWindow.addEventListener("pointerup", (e) => {
    if (roots.length === 0) return;
    const target = e.target;
    // Released on the canvas (or captured to it) → the capture-phase listener above already did it.
    if (target instanceof Node && (target === canvas || canvas.contains(target))) return;
    endGesture();
  });

  // Belt and braces: focus can be lost mid-drag with no release delivered anywhere (Alt-Tab, a
  // native context menu, an OS-level window switch). Twin of audit-47's keyboard reset.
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

  // Keyboard: the UI consumes Tab (focus traversal) + Enter/Space (activate focused control) when
  // a UI widget is focused, so world key handlers don't double-fire. Runs in capture so it precedes
  // the window-level world keydown listeners. When a real mirror control already holds DOM focus,
  // native Tab/Enter + the mirror's own listeners drive things — don't fight that, so we skip the
  // dispatcher path while focus is inside any root's a11y mount (or a text input).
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
