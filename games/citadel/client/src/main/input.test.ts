/**
 * Todo 2026-07-16 (citadel-ui-pass-tab-reachability): input.ts's window keydown listener
 * forwarded Tab/Enter to uiDispatcher/inspectDispatcher/buildBarDispatcher/settingsDispatcher
 * but NOT siegeDispatcher — so the collapsible "Status" toggle (status-panel.ts) could be
 * focused/activated by mouse and by the a11y-mirror screen-reader path, but NOT by keyboard
 * alone on the canvas. This test pins the fix: siegeDispatcher is now in the same forwarding
 * chain as the others.
 *
 * input.ts pulls in a large module graph (renderer, sim client, terrain, every canvas UI
 * root…) purely for its OTHER event handlers (pointer/wheel/click), none of which this test
 * exercises. Everything except the keydown chain under test is stubbed out — every other
 * dispatcher is a `stubDispatcher()` that never consumes, so the ONLY thing that can make an
 * assertion below pass is siegeDispatcher's own forwarding. siegeDispatcher itself is NOT
 * faked: it's the real `createInputDispatcher` from `@engine/ui` wired to a real
 * `createStatusPanel()` tree (status-panel.ts's own doc explains it's built to be unit-tested
 * this way, without dragging in sim-client.ts's live WebSocket/Worker — see that file).
 */
import { describe, it, expect, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { createInputDispatcher, button, panel, computeLayout } from "@engine/ui";
import type { InputDispatcher, A11yMirror, ConsumeResult, ButtonNode } from "@engine/ui";
import { createStatusPanel } from "./status-panel";
import { pendingPlacements } from "./pending-placements";
import type { PanelPrefs } from "@engine/ui";
import type { PanelId } from "./hud-panels";

// ---------------------------------------------------------------------------
// Fakes shared by every OTHER canvas UI root (uiDispatcher/inspect/buildBar/settings/
// newGame/villager) — always "not consumed", so they never interfere with the assertions
// below. Declared as `function`s (not `const`s) so they're safely referenceable from the
// `vi.mock` factories despite Vitest's hoisting of `vi.mock` calls above these declarations
// (function declarations are hoisted independently of that transform).
// ---------------------------------------------------------------------------
function stubDispatcher(): InputDispatcher {
  return {
    pointerMove: (): ConsumeResult => ({ consumed: false }),
    pointerDown: (): ConsumeResult => ({ consumed: false }),
    pointerUp: (): ConsumeResult => ({ consumed: false }),
    wheel: (): ConsumeResult => ({ consumed: false }),
    key: (): ConsumeResult => ({ consumed: false }),
    focus: (): void => {},
    blur: (): void => {},
    cancelPointer: (): void => {},
    focused: () => null,
    hitTest: () => null,
  };
}

function stubMirror(): A11yMirror {
  return { update: () => {}, setFocus: () => {}, destroy: () => {} };
}

/** Same shape as status-panel.test.ts's fake — an in-memory PanelPrefs with toggle calls recorded. */
function makeFakePrefs(defaults: Partial<Record<PanelId, boolean>> = { status: true }): PanelPrefs<PanelId> & {
  readonly toggleCalls: PanelId[];
} {
  const state = new Map<PanelId, boolean>(Object.entries(defaults) as Array<[PanelId, boolean]>);
  const toggleCalls: PanelId[] = [];
  return {
    toggleCalls,
    isOpen(id) {
      return state.get(id) === true;
    },
    setOpen(id, open) {
      state.set(id, open);
    },
    toggle(id) {
      toggleCalls.push(id);
      const next = !(state.get(id) === true);
      state.set(id, next);
      return next;
    },
  };
}

// Mutable box the "./hud-panels" mock reads through getters, so each test can rebind a FRESH
// real siegeDispatcher (built from a fresh createStatusPanel + fake prefs) without re-importing
// input.ts (its module-level `window.addEventListener` registrations must only happen once).
const refs = vi.hoisted(() => ({
  siegeDispatcher: undefined as InputDispatcher | undefined,
  siegeMirror: undefined as A11yMirror | undefined,
  // audit-48: rebindable so a test can make the HUD genuinely CONSUME a press and put a real
  // pointer gesture in flight. Defaults to a never-consuming stub for every other test.
  uiDispatcher: undefined as InputDispatcher | undefined,
  // 2026-10-09 no-way-back-to-none: the WORLD pointer handlers bail until the camera exists
  // (`inputReady`), so the right-click tests flip this on; every other suite keeps it off.
  inputReady: false,
  // 2026-10-09 speed-keys spec: a REAL build-bar dispatcher for the focus cases (stub otherwise).
  buildBarDispatcher: undefined as InputDispatcher | undefined,
  settingsOpen: false,
  inspectOpen: false,
  newGameOpen: false,
}));

/**
 * The placement singleton + the build-bar setter, faked just far enough for input.ts: `setTool`
 * moves `mode` exactly as build-controls.ts's real one does, and the drag API records whether a
 * run was ended. Hoisted for the same reason as `refs`.
 */
const fakes = vi.hoisted(() => {
  const placement = {
    mode: "none" as string,
    selectedType: "house",
    isDraggingRoad: false,
    lastRouteBlocked: false,
    roadTiles: [] as Array<{ x: number; y: number }>,
    // A valid 2×2 ghost under the cursor wherever it is (brief 35's placements).
    ghost: vi.fn(() => (placement.mode === "place" ? { tileX: 5, tileY: 6, w: 2, h: 2, valid: true } : null)),
    cursorTile: vi.fn(() => ({ tx: 5, ty: 6 })),
    updateCursor: vi.fn(),
    startRoadDrag: vi.fn(() => {
      placement.isDraggingRoad = true;
      placement.roadTiles = [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ];
    }),
    endRoadDrag: vi.fn(() => {
      placement.isDraggingRoad = false;
      const tiles = placement.roadTiles;
      placement.roadTiles = [];
      return tiles;
    }),
  };
  return {
    placement,
    setTool: vi.fn((tool: string) => {
      placement.mode = tool;
    }),
    sendCommand: vi.fn(),
    togglePause: vi.fn(),
    setSpeedAndResume: vi.fn(),
    closeSettings: vi.fn(),
    closeInspect: vi.fn(),
    openInspectAtTile: vi.fn(() => false),
    camera: {
      centerX: 0,
      centerY: 0,
      zoom: 1,
      worldUnitsX: 100,
      worldUnitsY: 100,
      setCenter: vi.fn(),
      setZoom: vi.fn(),
    },
  };
});

vi.mock("./dom", () => ({
  canvas: document.createElement("canvas"),
  a11yMount: null,
  siegeA11yMount: null,
  inspectA11yMount: null,
  villagerA11yMount: null,
  // A real (detached) element so the mirror-<button> keyboard branch is reachable: the speed-key
  // suite appends it to the document and focuses a button inside it.
  buildBarA11yMount: document.createElement("div"),
  settingsA11yMount: null,
  newGameA11yMount: null,
}));

vi.mock("../render/citadel-renderer", () => ({
  fitCameraToCanvas: vi.fn(),
  clampZoom: vi.fn(),
  eventToDevicePx: vi.fn(() => ({ sx: 0, sy: 0 })),
  screenToWorld: vi.fn(() => ({ worldX: 0, worldY: 0 })),
  transformOf: vi.fn(),
  screenToTile: vi.fn(() => ({ tx: 0, ty: 0 })),
}));

vi.mock("../render/citadel-fx", () => ({
  nearestVillager: vi.fn(() => null),
}));

vi.mock("../render/coverage", () => ({
  COVERAGE_SERVICE: {},
  serviceRadius: vi.fn(() => 0),
  housesInRadius: vi.fn(() => 0),
}));

vi.mock("../ui/minimap", () => ({
  MINIMAP_FACE: 0,
}));

vi.mock("./renderer-state", () => ({
  camera: fakes.camera,
  iso: {},
  get inputReady() {
    return refs.inputReady;
  },
}));

// The clamp has its own test (camera-bounds.test.ts); the fake iso here has no projection to clamp with.
vi.mock("./camera-bounds", () => ({ clampCenterToMap: (_iso: unknown, x: number, y: number) => ({ x, y }) }));

vi.mock("./placement-wiring", () => ({
  placementState: fakes.placement,
}));

vi.mock("./terrain", () => ({ terrain: {} }));

vi.mock("./hud-wiring", () => ({ toasts: { push: vi.fn() } }));

vi.mock("./sim-client", () => ({
  currentBuildings: [],
  currentVillagers: [],
  localPlayerId: 0,
  client: { sendCommand: fakes.sendCommand },
  togglePause: fakes.togglePause,
  setSpeedAndResume: fakes.setSpeedAndResume,
}));

// The dispatcher/mirror under test: real @engine/ui plumbing over a real status-panel.ts tree,
// rebuilt per-test via `refs` (see beforeEach below).
vi.mock("./hud-panels", () => ({
  get uiDispatcher() {
    return refs.uiDispatcher ?? stubDispatcher();
  },
  a11yMirror: stubMirror(),
  get siegeDispatcher() {
    return refs.siegeDispatcher;
  },
  get siegeMirror() {
    return refs.siegeMirror;
  },
}));

vi.mock("./inspect", () => ({
  inspectDispatcher: stubDispatcher(),
  inspectMirror: stubMirror(),
  inspectOpen: () => refs.inspectOpen,
  closeInspect: fakes.closeInspect,
  openInspectAtTile: fakes.openInspectAtTile,
}));

vi.mock("./build-controls", () => ({
  villagerPanel: undefined,
  villagerDispatcher: stubDispatcher(),
  get buildBarDispatcher() {
    return refs.buildBarDispatcher ?? stubDispatcher();
  },
  buildBarMirror: stubMirror(),
  followId: null,
  setFollowId: vi.fn(),
  clearFollow: vi.fn(),
  updateModeLabel: vi.fn(),
  setTool: fakes.setTool,
}));

vi.mock("./settings", () => ({
  settingsDispatcher: stubDispatcher(),
  settingsMirror: stubMirror(),
  settingsModal: { isOpen: () => refs.settingsOpen },
  closeSettings: fakes.closeSettings,
}));

vi.mock("./new-game", () => ({
  newGameDispatcher: stubDispatcher(),
  newGameMirror: stubMirror(),
  newGameOpen: () => refs.newGameOpen,
}));

vi.mock("./minimap-wiring", () => ({ minimap: null }));

// Registers input.ts's window/canvas listeners exactly once (module singleton) — the getters in
// the "./hud-panels" mock above mean each keydown event still reads whatever `refs.siegeDispatcher`
// currently points to, so per-test rebinding in beforeEach works without re-importing this module.
//
// Loaded via a dynamic import (not a static top-level `import "./input"`) — with a static import,
// ESM evaluates the whole transitive import graph (module instantiation order) before this test
// file's own hoisted `vi.mock` registrations are guaranteed to have taken effect for every
// importer, and input.ts's REAL "./sim-client" ends up loading (which constructs a live
// `CitadelSimClient`/Worker and throws in jsdom). A dynamic import inside `beforeAll` runs after
// the module is fully evaluated, once all the mocks above are registered.
beforeAll(async () => {
  await import("./input");
});

function dispatchKeydown(key: string, shiftKey = false): KeyboardEvent {
  const evt = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true });
  window.dispatchEvent(evt);
  return evt;
}

/** `PointerEvent.buttons` bit for a `PointerEvent.button`. */
const BIT: Record<number, number> = { 0: 1, 1: 4, 2: 2 };

/**
 * A mouse pointer event as a browser sends it (brief 35: the games listen to pointer events, not
 * mouse events). A press carries its button in `button` and `buttons`; a release has none left
 * down; a plain move has `button` -1 and whatever is still `held` in `buttons`.
 */
function pointer(type: string, x: number, y: number, button = 0, held = 0): PointerEvent {
  const isMove = type === "pointermove";
  const buttons = type === "pointerdown" ? (BIT[button] ?? 0) : type === "pointerup" ? 0 : held;
  return new PointerEvent(type, {
    clientX: x,
    clientY: y,
    button: isMove ? -1 : button,
    buttons,
    pointerId: 1,
    pointerType: "mouse",
    bubbles: true,
    cancelable: true,
  });
}

describe("input.ts keydown chain — siege/status dispatcher forwarding", () => {
  let prefs: PanelPrefs<PanelId> & { toggleCalls: PanelId[] };
  let panel: ReturnType<typeof createStatusPanel>;
  let siegeMirrorSetFocus: ReturnType<typeof vi.fn<(id: number | null) => void>>;

  beforeEach(() => {
    prefs = makeFakePrefs({ status: true });
    panel = createStatusPanel(prefs);
    refs.siegeDispatcher = createInputDispatcher(() => panel.root);
    siegeMirrorSetFocus = vi.fn<(id: number | null) => void>();
    refs.siegeMirror = { update: vi.fn(), setFocus: siegeMirrorSetFocus, destroy: vi.fn() };
  });

  it("Tab reaches and focuses the Status toggle button via siegeDispatcher", () => {
    const toggleBtn = panel.root.children[0];
    expect(toggleBtn?.kind).toBe("button");
    expect(refs.siegeDispatcher?.focused()).toBeNull(); // nothing focused yet

    const evt = dispatchKeydown("Tab");

    expect(refs.siegeDispatcher?.focused()?.id).toBe(toggleBtn?.id);
    expect(evt.defaultPrevented).toBe(true); // the chain preventDefault'd because siege consumed it
    expect(siegeMirrorSetFocus).toHaveBeenCalledWith(toggleBtn?.id);
  });

  it("Enter activates the focused Status toggle, reaching prefs.toggle('status')", () => {
    dispatchKeydown("Tab"); // focus the toggle first, same as a real Tab/Enter sequence
    expect(prefs.toggleCalls).toEqual([]);

    const evt = dispatchKeydown("Enter");

    expect(prefs.toggleCalls).toEqual(["status"]);
    expect(evt.defaultPrevented).toBe(true);
  });

  it("a key the siege panel does not consume falls through untouched (no false-positive forwarding)", () => {
    const evt = dispatchKeydown("a");
    expect(evt.defaultPrevented).toBe(false);
  });
});

/**
 * audit-48 — gesture ownership must always be RELEASABLE (Citadel half).
 *
 * `uiPressActive` was claimed on a UI-consumed `mousedown` and cleared only from a CANVAS-bound
 * `mouseup`. Release outside the viewport and the flag stuck `true`, after which the capture-phase
 * `mousemove` stopImmediatePropagation()'d everything: world hover frozen, camera pan dead, build
 * drags impossible, until a full press+release back inside the canvas happened to clear it.
 *
 * Farm's `ui/canvas/ui-host.ts` had the identical bug — the two drifted into it by copying, which
 * is why both are fixed and both are tested. These probe the observable symptom (does a later
 * `mousemove` still reach the world?) rather than the private flag.
 */
describe("input.ts pointer ownership survives a release outside the canvas (audit-48)", () => {
  let canvas: HTMLCanvasElement;
  let worldSawMove: boolean;

  /** A dispatcher that consumes presses — stands in for a real HUD slider under the cursor. */
  function consumingDispatcher(): InputDispatcher {
    return { ...stubDispatcher(), pointerDown: (): ConsumeResult => ({ consumed: true }) };
  }

  beforeEach(async () => {
    const dom = await import("./dom");
    canvas = dom.canvas;
    canvas.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON() {},
    });
    refs.uiDispatcher = consumingDispatcher();
    worldSawMove = false;
  });

  afterEach(() => {
    refs.uiDispatcher = undefined;
    // Leave no gesture in flight for the next test — a wedged flag is precisely the bug.
    window.dispatchEvent(pointer("pointerup", 900, 700));
  });

  function probeWorldMove(): () => void {
    // Bubble phase on the canvas: a capture-phase stopImmediatePropagation() hides the event from
    // it exactly as it hides it from the real world/camera handlers.
    const onMove = (): void => {
      worldSawMove = true;
    };
    canvas.addEventListener("pointermove", onMove);
    return () => {
      canvas.removeEventListener("pointermove", onMove);
    };
  }

  it("a UI-consumed press blocks world moves WHILE the gesture is live", () => {
    const undo = probeWorldMove();
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointermove", 20, 20));
    expect(worldSawMove).toBe(false); // intended during a real UI drag
    undo();
  });

  it("releasing on the WINDOW ends the gesture and unblocks the world", () => {
    const undo = probeWorldMove();
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointermove", 20, 20));
    expect(worldSawMove).toBe(false);

    // Dragged onto the browser chrome and let go there, with no pointer capture — the canvas never sees it.
    window.dispatchEvent(pointer("pointerup", 900, 700));

    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true); // was `false` before the fix — the wedge
    undo();
  });

  it("a window blur mid-drag also ends the gesture", () => {
    const undo = probeWorldMove();
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));

    window.dispatchEvent(new Event("blur"));

    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true);
    undo();
  });

  it("the next world CLICK is not eaten after an outside release", () => {
    // The world acts on the release (brief 35); a bubble-phase listener sees what the world sees.
    let worldSawRelease = false;
    const onUp = (): void => {
      worldSawRelease = true;
    };
    canvas.addEventListener("pointerup", onUp);

    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    window.dispatchEvent(pointer("pointerup", 900, 700));

    // That gesture ended off the canvas, so ownership must not be left armed to swallow the
    // player's NEXT real click.
    refs.uiDispatcher = stubDispatcher();
    canvas.dispatchEvent(pointer("pointerdown", 400, 400));
    canvas.dispatchEvent(pointer("pointerup", 400, 400));
    expect(worldSawRelease).toBe(true);
    canvas.removeEventListener("pointerup", onUp);
  });

  it("THE NORMAL PATH IS UNCHANGED: press + release both inside the canvas stay UI-owned", () => {
    let worldSawRelease = false;
    const onUp = (): void => {
      worldSawRelease = true;
    };
    canvas.addEventListener("pointerup", onUp);

    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));

    // The UI-owned release never reaches the world.
    expect(worldSawRelease).toBe(false);
    canvas.removeEventListener("pointerup", onUp);
  });

  it("a pointercancel ends a UI-owned gesture, and the world sees moves again", () => {
    const undo = probeWorldMove();
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointercancel", 10, 10));

    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true);
    undo();
  });

  it("a WORLD-owned press released outside the canvas leaves the world alone", () => {
    refs.uiDispatcher = stubDispatcher(); // nothing consumes the press
    const undo = probeWorldMove();

    canvas.dispatchEvent(pointer("pointerdown", 500, 500));
    window.dispatchEvent(pointer("pointerup", 900, 700));

    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true);
    undo();
  });
});

/**
 * sweep-03 — Citadel converges onto `dispatcher.cancelPointer()` (the primitive MateQuest was
 * fixed onto 2026-09-19), replacing `endUiGestureOutsideCanvas`'s hand-rolled replay of the
 * release as a `pointerUp` at a coordinate that might not correspond to anything real. Unlike the
 * `audit-48` suite above (which only needs to observe whether the WORLD sees events again), these
 * probe the WIDGET side directly: a real button behind a real dispatcher, so "click fires" and
 * "nothing left rendering as pressed" are checked on the actual node, not inferred.
 */
describe("input.ts pointer gestures that end off-canvas — the four acceptance behaviours (sweep-03)", () => {
  let canvas: HTMLCanvasElement;
  let btn: ButtonNode;
  let activations: number;

  beforeEach(async () => {
    const dom = await import("./dom");
    canvas = dom.canvas;
    canvas.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON() {},
    });
    activations = 0;
    btn = button("go", {
      layout: { width: 200, height: 60 },
      onActivate: () => {
        activations++;
      },
    });
    const tree = panel({ width: 200, height: 60 }, [btn]);
    computeLayout(tree, 0, 0);
    refs.uiDispatcher = createInputDispatcher(() => tree);
  });

  afterEach(() => {
    refs.uiDispatcher = undefined;
    // Leave no gesture in flight for the next test — a wedged flag is precisely the bug.
    window.dispatchEvent(pointer("pointerup", 900, 700));
  });

  it("press-and-release INSIDE the canvas on the same widget activates it (click fires)", () => {
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));

    expect(activations).toBe(1);
    expect(btn.state).toBe("hover"); // released while still over it — never "active"
  });

  it("press-and-release OUTSIDE the canvas: no click, and nothing left rendering as pressed", () => {
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    window.dispatchEvent(pointer("pointerup", 900, 700));

    expect(activations).toBe(0);
    expect(btn.state).toBe("normal");
  });

  it("alt-tab mid-press (window blur): no click, and nothing left rendering as pressed", () => {
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    window.dispatchEvent(new Event("blur"));

    expect(activations).toBe(0);
    expect(btn.state).toBe("normal");
  });

  it("drag-out-then-back-in: pointer leaves the canvas mid-press without releasing, returns, and a release over the original widget still activates it", () => {
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    // The pointer leaves the canvas element entirely — with no capture set, a real browser simply
    // stops delivering mousemove to the canvas; nothing here should cancel the gesture (only an
    // outside mouseup or a blur does that). Dispatched on `window` (not a descendant of canvas) so
    // it never reaches the canvas's own capture-phase listener, mirroring that.
    window.dispatchEvent(pointer("pointermove", 900, 700));

    // The pointer comes back over the canvas and over the SAME widget, then releases there.
    canvas.dispatchEvent(pointer("pointermove", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));

    expect(activations).toBe(1);
    expect(btn.state).toBe("hover");
  });
});

/**
 * 2026-10-09 citadel-no-way-back-to-no-mode: once a build tool was picked, only the build bar's
 * Cancel (X) returned to "Mode: None". Escape and a still right-click now both leave the tool
 * through the same `setTool("none")` the Cancel button calls (faked here to move `mode` exactly as
 * the real one does, so "the mode label/highlight follow" reduces to `mode === "none"`).
 */
describe("input.ts — Escape and a still right-click leave the placement tool", () => {
  let canvas: HTMLCanvasElement;
  const TOOLS = ["place", "road", "wall", "demolish", "upgrade"] as const;

  beforeEach(async () => {
    const dom = await import("./dom");
    canvas = dom.canvas;
    canvas.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON() {},
    });
    refs.inputReady = true;
    fakes.placement.mode = "none";
    fakes.placement.isDraggingRoad = false;
    fakes.placement.roadTiles = [];
    vi.clearAllMocks();
  });

  afterEach(() => {
    refs.inputReady = false;
    refs.settingsOpen = false;
    refs.inspectOpen = false;
    refs.newGameOpen = false;
    fakes.placement.mode = "none";
    canvas.dispatchEvent(new PointerEvent("pointerleave")); // drop any right press left in flight
  });

  it.each(TOOLS)("Escape in %s mode returns to none through setTool('none')", (tool) => {
    fakes.placement.mode = tool;
    dispatchKeydown("Escape");
    expect(fakes.setTool).toHaveBeenCalledWith("none");
    expect(fakes.placement.mode).toBe("none");
  });

  it("Escape mid road drag drops the run: nothing is placed, then or on the release", () => {
    fakes.placement.mode = "road";
    canvas.dispatchEvent(pointer("pointerdown", 100, 100)); // starts the drag
    expect(fakes.placement.isDraggingRoad).toBe(true);

    dispatchKeydown("Escape");
    expect(fakes.placement.endRoadDrag).toHaveBeenCalledTimes(1);
    expect(fakes.placement.isDraggingRoad).toBe(false);
    expect(fakes.placement.mode).toBe("none");

    canvas.dispatchEvent(pointer("pointerup", 140, 100));
    expect(fakes.sendCommand).not.toHaveBeenCalled();
    // The cancelled press's release lands in "none" mode; it must not inspect what is under it.
    expect(fakes.openInspectAtTile).not.toHaveBeenCalled();
  });

  it.each(TOOLS)("a still right-click in %s mode returns to none", (tool) => {
    fakes.placement.mode = tool;
    canvas.dispatchEvent(pointer("pointerdown", 200, 200, 2));
    canvas.dispatchEvent(pointer("pointerup", 202, 201, 2)); // within the slop
    expect(fakes.setTool).toHaveBeenCalledWith("none");
    expect(fakes.placement.mode).toBe("none");
  });

  it("a right-DRAG still pans and keeps the tool", () => {
    fakes.placement.mode = "road";
    canvas.dispatchEvent(pointer("pointerdown", 200, 200, 2));
    canvas.dispatchEvent(pointer("pointermove", 260, 230, 2, BIT[2]));
    canvas.dispatchEvent(pointer("pointerup", 260, 230, 2));
    expect(fakes.camera.setCenter).toHaveBeenCalled(); // it panned
    expect(fakes.setTool).not.toHaveBeenCalled();
    expect(fakes.placement.mode).toBe("road");
  });

  it("a right-drag that wanders back to its start is still a pan, not a click", () => {
    fakes.placement.mode = "demolish";
    canvas.dispatchEvent(pointer("pointerdown", 200, 200, 2));
    canvas.dispatchEvent(pointer("pointermove", 240, 200, 2, BIT[2]));
    canvas.dispatchEvent(pointer("pointermove", 201, 200, 2, BIT[2]));
    canvas.dispatchEvent(pointer("pointerup", 201, 200, 2));
    expect(fakes.placement.mode).toBe("demolish");
  });

  it("a right release mid left road drag never commits the run", () => {
    fakes.placement.mode = "road";
    canvas.dispatchEvent(pointer("pointerdown", 100, 100)); // left: drag starts
    // A second button mid-gesture is a pointermove with `button` set (pointer events send one
    // pointerdown per gesture): the right goes down, drags, and comes up while the left holds.
    canvas.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: 150,
        clientY: 100,
        button: 2,
        buttons: 3,
        pointerId: 1,
        pointerType: "mouse",
        bubbles: true,
      }),
    );
    canvas.dispatchEvent(pointer("pointermove", 220, 100, 0, 3)); // right-drag pans
    canvas.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: 220,
        clientY: 100,
        button: 2,
        buttons: 1,
        pointerId: 1,
        pointerType: "mouse",
        bubbles: true,
      }),
    );
    expect(fakes.camera.setCenter).toHaveBeenCalled(); // it panned
    expect(fakes.sendCommand).not.toHaveBeenCalled();
    expect(fakes.placement.isDraggingRoad).toBe(true); // the left drag is still live
    canvas.dispatchEvent(pointer("pointerup", 220, 100)); // the left release commits it, as before
    expect(fakes.sendCommand).toHaveBeenCalledWith(expect.objectContaining({ type: "placeRoad" }));
  });

  it("Escape with the settings modal open closes ONLY the modal", () => {
    fakes.placement.mode = "road";
    refs.settingsOpen = true;
    refs.inspectOpen = true;
    dispatchKeydown("Escape");
    expect(fakes.closeSettings).toHaveBeenCalledTimes(1);
    expect(fakes.setTool).not.toHaveBeenCalled();
    expect(fakes.closeInspect).not.toHaveBeenCalled();
    expect(fakes.placement.mode).toBe("road");
  });

  it("Escape with the new-game picker up does nothing", () => {
    fakes.placement.mode = "road";
    refs.newGameOpen = true;
    refs.inspectOpen = true;
    dispatchKeydown("Escape");
    expect(fakes.setTool).not.toHaveBeenCalled();
    expect(fakes.closeSettings).not.toHaveBeenCalled();
    expect(fakes.closeInspect).not.toHaveBeenCalled();
  });

  it("precedence: the tool goes first, the inspect panel on the next Escape", () => {
    fakes.placement.mode = "demolish";
    refs.inspectOpen = true;
    dispatchKeydown("Escape");
    expect(fakes.placement.mode).toBe("none");
    expect(fakes.closeInspect).not.toHaveBeenCalled();
    dispatchKeydown("Escape");
    expect(fakes.closeInspect).toHaveBeenCalledTimes(1);
  });
});

/**
 * 2026-10-09 citadel-speed-keys-ignored-with-build-bar-focus. Reproduced in Chromium: after one Tab,
 * 1/2/4 and Space did nothing. The Tab is forwarded to EVERY root's dispatcher, so it focuses the
 * Status toggle too, and the Status mirror has no focus bridge back to its dispatcher — that focus
 * never clears, and the sim-key handler stood down whenever the HUD or Status dispatcher had one.
 * These tests use REAL dispatchers for the build bar and the Status panel, so that trap is live.
 */
describe("input.ts — speed keys and Space whichever root holds focus", () => {
  let canvas: HTMLCanvasElement;
  let mount: HTMLElement;
  let activations: number;
  function keyOn(target: EventTarget, key: string): KeyboardEvent {
    const evt = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    target.dispatchEvent(evt);
    return evt;
  }

  beforeEach(async () => {
    const dom = await import("./dom");
    canvas = dom.canvas;
    mount = dom.buildBarA11yMount as HTMLElement;
    canvas.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON() {},
    });
    activations = 0;
    const house = button("House", {
      layout: { width: 100, height: 40 },
      onActivate: () => {
        activations++;
      },
    });
    const road = button("Road", { layout: { width: 100, height: 40 } });
    const bar = panel({ width: 220, height: 50, direction: "row" }, [house, road]);
    computeLayout(bar, 0, 0);
    refs.buildBarDispatcher = createInputDispatcher(() => bar);
    const status = createStatusPanel(makeFakePrefs({ status: true }));
    refs.siegeDispatcher = createInputDispatcher(() => status.root);
    vi.clearAllMocks();
  });

  afterEach(() => {
    refs.buildBarDispatcher = undefined;
    refs.siegeDispatcher = undefined;
    refs.settingsOpen = false;
    (document.activeElement as HTMLElement | null)?.blur();
    mount.replaceChildren();
    mount.remove();
    document.body.replaceChildren();
    window.dispatchEvent(pointer("pointerup", 900, 700));
  });

  it("dispatcher path, bar focused by Tab: 1, 2 and 4 change the speed", () => {
    dispatchKeydown("Tab");
    expect(refs.buildBarDispatcher?.focused()).not.toBeNull();
    expect(refs.siegeDispatcher?.focused()).not.toBeNull(); // the same Tab focused Status too — the trap
    dispatchKeydown("1");
    dispatchKeydown("2");
    dispatchKeydown("4");
    expect(fakes.setSpeedAndResume.mock.calls).toEqual([[1], [2], [4]]);
  });

  it("dispatcher path, bar focused by a click: 2 changes the speed", () => {
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));
    expect(refs.buildBarDispatcher?.focused()).not.toBeNull();
    const evt = dispatchKeydown("2");
    expect(fakes.setSpeedAndResume).toHaveBeenCalledWith(2);
    expect(evt.defaultPrevented).toBe(true);
  });

  it("dispatcher path: Space pauses and does NOT activate the focused button (the decision)", () => {
    dispatchKeydown("Tab");
    const evt = dispatchKeydown(" ");
    expect(fakes.togglePause).toHaveBeenCalledTimes(1);
    expect(activations).toBe(0);
    expect(evt.defaultPrevented).toBe(true);
  });

  it("Enter still activates the focused build-bar button, and does not pause", () => {
    dispatchKeydown("Tab");
    dispatchKeydown("Enter");
    expect(activations).toBe(1);
    expect(fakes.togglePause).not.toHaveBeenCalled();
  });

  it("mirror-button path: with a real toolbar <button> focused, 2 sets the speed and Space pauses", () => {
    dispatchKeydown("Tab"); // leaves Status with stale dispatcher focus, as in the browser
    document.body.append(mount);
    const btn = document.createElement("button");
    btn.textContent = "House";
    mount.append(btn);
    btn.focus();
    expect(document.activeElement).toBe(btn);

    keyOn(btn, "2");
    const space = keyOn(btn, " ");
    expect(fakes.setSpeedAndResume).toHaveBeenCalledWith(2);
    expect(fakes.togglePause).toHaveBeenCalledTimes(1);
    // Default prevented on keydown, so the native button does not also take Space as a click.
    expect(space.defaultPrevented).toBe(true);
  });

  it("typing in a text input blocks the keys", () => {
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    keyOn(input, "2");
    keyOn(input, " ");
    expect(fakes.setSpeedAndResume).not.toHaveBeenCalled();
    expect(fakes.togglePause).not.toHaveBeenCalled();
  });

  it("the open settings modal blocks the keys", () => {
    refs.settingsOpen = true;
    dispatchKeydown("Tab");
    dispatchKeydown("2");
    dispatchKeydown(" ");
    expect(fakes.setSpeedAndResume).not.toHaveBeenCalled();
    expect(fakes.togglePause).not.toHaveBeenCalled();
  });
});

/**
 * Brief 35 — "a click shows but doesn't act, and lags" (the owner, 2026-11-29). The Playwright loop in
 * corpus/verify/2026-12-01-click-acts-at-once/ found it on the built game: a press, a 2 px move and a
 * release on a build-bar button pressed the button and did nothing (the dispatcher took any movement for
 * a drag), so the next world click placed nothing either; and a placement showed nothing until the sim's
 * tick, then eased in from nothing. These are the loop's gestures, kept as the regression: a REAL
 * build-bar dispatcher, the world on the release, and the stamp that shows before the sim answers.
 */
describe("input.ts — a click on the canvas acts, and acts at once (brief 35)", () => {
  let canvas: HTMLCanvasElement;
  let house: ButtonNode;
  /** The House button's centre, in the bar laid out at (0, 500). */
  const HX = 50;
  const HY = 520;

  beforeEach(async () => {
    const dom = await import("./dom");
    canvas = dom.canvas;
    canvas.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON() {},
    });
    refs.inputReady = true;
    fakes.placement.mode = "none";
    pendingPlacements.clear();
    vi.clearAllMocks();
    house = button("House", {
      layout: { width: 100, height: 40 },
      onActivate: () => {
        fakes.placement.mode = "place"; // what build-controls' selectBuild does to the mode
      },
    });
    const bar = panel({ width: 120, height: 50 }, [house]);
    computeLayout(bar, 0, 500);
    refs.buildBarDispatcher = createInputDispatcher(() => bar);
  });

  afterEach(() => {
    refs.buildBarDispatcher = undefined;
    refs.inputReady = false;
    fakes.placement.mode = "none";
    pendingPlacements.clear();
    window.dispatchEvent(pointer("pointerup", 900, 700));
  });

  function click(x: number, y: number, button = 0): void {
    canvas.dispatchEvent(pointer("pointerdown", x, y, button));
    canvas.dispatchEvent(pointer("pointerup", x, y, button));
  }
  const placements = (): unknown[] =>
    fakes.sendCommand.mock.calls.filter(([c]) => (c as { type: string }).type === "placeBuilding");

  it("jitter: a press, a 2 px move and a release on a build-bar button picks the tool", () => {
    canvas.dispatchEvent(pointer("pointerdown", HX, HY));
    canvas.dispatchEvent(pointer("pointermove", HX + 2, HY + 1, 0, BIT[0]));
    canvas.dispatchEvent(pointer("pointerup", HX + 2, HY + 1));
    expect(fakes.placement.mode).toBe("place");

    click(400, 300);
    expect(placements()).toHaveLength(1);
  });

  it("jitter: a press, a 2 px move and a release on the world places", () => {
    click(HX, HY);
    canvas.dispatchEvent(pointer("pointerdown", 400, 300));
    canvas.dispatchEvent(pointer("pointermove", 402, 301, 0, BIT[0]));
    canvas.dispatchEvent(pointer("pointerup", 402, 301));
    expect(placements()).toHaveLength(1);
  });

  it("the command goes on the release, and the placement shows on its frame: a stamp before the sim answers", () => {
    click(HX, HY);
    canvas.dispatchEvent(pointer("pointerdown", 400, 300));
    expect(placements()).toHaveLength(0); // nothing on the press
    canvas.dispatchEvent(pointer("pointerup", 400, 300));
    // Both happened inside the release's own handler: the next frame draws the stamp.
    expect(fakes.sendCommand).toHaveBeenCalledWith({
      type: "placeBuilding",
      payload: { buildingType: "house", x: 5, y: 6 },
    });
    expect(pendingPlacements.current.map((p) => [p.type, p.x, p.y])).toEqual([["house", 5, 6]]);
  });

  it("afterhud: a world click right after a HUD click places", () => {
    click(HX, HY);
    click(400, 300);
    expect(placements()).toHaveLength(1);
  });

  it("afterhud: a world click right after a right-click on the HUD places", () => {
    click(HX, HY);
    click(HX, HY, 2);
    expect(fakes.placement.mode).toBe("place"); // a right-click on the bar is the bar's, not a still world right-click
    click(400, 300);
    expect(placements()).toHaveLength(1);
  });

  it("touch: a finger's press may wobble past a mouse's slop and still pick the tool", () => {
    const touch = (type: string, x: number, y: number): PointerEvent =>
      new PointerEvent(type, {
        clientX: x,
        clientY: y,
        button: type === "pointermove" ? -1 : 0,
        buttons: type === "pointerup" ? 0 : 1,
        pointerId: 2,
        pointerType: "touch",
        bubbles: true,
        cancelable: true,
      });
    canvas.dispatchEvent(touch("pointerdown", HX, HY));
    canvas.dispatchEvent(touch("pointermove", HX + 8, HY));
    canvas.dispatchEvent(touch("pointerup", HX + 8, HY));
    expect(fakes.placement.mode).toBe("place");
  });

  it("a mouse press dragged well past the slop on a HUD button is a drag: no tool", () => {
    canvas.dispatchEvent(pointer("pointerdown", HX, HY));
    canvas.dispatchEvent(pointer("pointermove", HX + 30, HY, 0, BIT[0]));
    canvas.dispatchEvent(pointer("pointerup", HX + 30, HY));
    expect(fakes.placement.mode).toBe("none");
  });

  it("a world press released off the canvas (a captured pointer) places nothing", () => {
    click(HX, HY);
    canvas.dispatchEvent(pointer("pointerdown", 400, 300));
    canvas.dispatchEvent(pointer("pointerup", 900, 300)); // the capture brings it back to the canvas
    expect(placements()).toHaveLength(0);
  });

  it("a still right press does not move the camera; one past the slop pans", () => {
    canvas.dispatchEvent(pointer("pointerdown", 300, 300, 2));
    canvas.dispatchEvent(pointer("pointermove", 302, 301, 0, BIT[2]));
    expect(fakes.camera.setCenter).not.toHaveBeenCalled();
    canvas.dispatchEvent(pointer("pointermove", 340, 300, 0, BIT[2]));
    expect(fakes.camera.setCenter).toHaveBeenCalled();
    canvas.dispatchEvent(pointer("pointerup", 340, 300, 2));
  });
});
