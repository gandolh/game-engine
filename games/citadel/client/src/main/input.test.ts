import { describe, it, expect, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { createInputDispatcher, button, panel, computeLayout } from "@engine/ui";
import type { InputDispatcher, A11yMirror, ConsumeResult, ButtonNode } from "@engine/ui";
import { createStatusPanel } from "./status-panel";
import { pendingPlacements } from "./pending-placements";
import type { PanelPrefs } from "@engine/ui";
import type { PanelId } from "./panel-id";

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

const refs = vi.hoisted(() => ({
  siegeDispatcher: undefined as InputDispatcher | undefined,
  siegeMirror: undefined as A11yMirror | undefined,
  uiDispatcher: undefined as InputDispatcher | undefined,
  inputReady: false,
  buildBarDispatcher: undefined as InputDispatcher | undefined,
  settingsOpen: false,
  inspectOpen: false,
  newGameOpen: false,
}));

const fakes = vi.hoisted(() => {
  const placement = {
    mode: "none" as string,
    selectedType: "house",
    isDraggingRoad: false,
    lastRouteBlocked: false,
    roadTiles: [] as Array<{ x: number; y: number }>,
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
  drawnVillagerAt: vi.fn((): number | null => null),
}));

vi.mock("./fx", () => ({ villagerDrawContext: { nowMs: 0, fx: {} } }));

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

vi.mock("./follow", () => ({
  villagerPanel: undefined,
  villagerDispatcher: stubDispatcher(),
  followId: null,
  setFollowId: vi.fn(),
  clearFollow: vi.fn(),
}));

vi.mock("./build-controls", () => ({
  get buildBarDispatcher() {
    return refs.buildBarDispatcher ?? stubDispatcher();
  },
  buildBarMirror: stubMirror(),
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

beforeAll(async () => {
  await import("./input");
});

function dispatchKeydown(key: string, shiftKey = false): KeyboardEvent {
  const evt = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true });
  window.dispatchEvent(evt);
  return evt;
}

const BIT: Record<number, number> = { 0: 1, 1: 4, 2: 2 };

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
    expect(refs.siegeDispatcher?.focused()).toBeNull();

    const evt = dispatchKeydown("Tab");

    expect(refs.siegeDispatcher?.focused()?.id).toBe(toggleBtn?.id);
    expect(evt.defaultPrevented).toBe(true);
    expect(siegeMirrorSetFocus).toHaveBeenCalledWith(toggleBtn?.id);
  });

  it("Enter activates the focused Status toggle, reaching prefs.toggle('status')", () => {
    dispatchKeydown("Tab");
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

describe("input.ts pointer ownership survives a release outside the canvas (audit-48)", () => {
  let canvas: HTMLCanvasElement;
  let worldSawMove: boolean;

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
    window.dispatchEvent(pointer("pointerup", 900, 700));
  });

  function probeWorldMove(): () => void {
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
    expect(worldSawMove).toBe(false);
    undo();
  });

  it("releasing on the WINDOW ends the gesture and unblocks the world", () => {
    const undo = probeWorldMove();
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointermove", 20, 20));
    expect(worldSawMove).toBe(false);

    window.dispatchEvent(pointer("pointerup", 900, 700));

    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true);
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
    let worldSawRelease = false;
    const onUp = (): void => {
      worldSawRelease = true;
    };
    canvas.addEventListener("pointerup", onUp);

    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    window.dispatchEvent(pointer("pointerup", 900, 700));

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
    refs.uiDispatcher = stubDispatcher();
    const undo = probeWorldMove();

    canvas.dispatchEvent(pointer("pointerdown", 500, 500));
    window.dispatchEvent(pointer("pointerup", 900, 700));

    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true);
    undo();
  });
});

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
    window.dispatchEvent(pointer("pointerup", 900, 700));
  });

  it("press-and-release INSIDE the canvas on the same widget activates it (click fires)", () => {
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));

    expect(activations).toBe(1);
    expect(btn.state).toBe("hover");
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
    window.dispatchEvent(pointer("pointermove", 900, 700));

    canvas.dispatchEvent(pointer("pointermove", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));

    expect(activations).toBe(1);
    expect(btn.state).toBe("hover");
  });
});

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
    canvas.dispatchEvent(new PointerEvent("pointerleave"));
  });

  it.each(TOOLS)("Escape in %s mode returns to none through setTool('none')", (tool) => {
    fakes.placement.mode = tool;
    dispatchKeydown("Escape");
    expect(fakes.setTool).toHaveBeenCalledWith("none");
    expect(fakes.placement.mode).toBe("none");
  });

  it("Escape mid road drag drops the run: nothing is placed, then or on the release", () => {
    fakes.placement.mode = "road";
    canvas.dispatchEvent(pointer("pointerdown", 100, 100));
    expect(fakes.placement.isDraggingRoad).toBe(true);

    dispatchKeydown("Escape");
    expect(fakes.placement.endRoadDrag).toHaveBeenCalledTimes(1);
    expect(fakes.placement.isDraggingRoad).toBe(false);
    expect(fakes.placement.mode).toBe("none");

    canvas.dispatchEvent(pointer("pointerup", 140, 100));
    expect(fakes.sendCommand).not.toHaveBeenCalled();
    expect(fakes.openInspectAtTile).not.toHaveBeenCalled();
  });

  it.each(TOOLS)("a still right-click in %s mode returns to none", (tool) => {
    fakes.placement.mode = tool;
    canvas.dispatchEvent(pointer("pointerdown", 200, 200, 2));
    canvas.dispatchEvent(pointer("pointerup", 202, 201, 2));
    expect(fakes.setTool).toHaveBeenCalledWith("none");
    expect(fakes.placement.mode).toBe("none");
  });

  it("a right-DRAG still pans and keeps the tool", () => {
    fakes.placement.mode = "road";
    canvas.dispatchEvent(pointer("pointerdown", 200, 200, 2));
    canvas.dispatchEvent(pointer("pointermove", 260, 230, 2, BIT[2]));
    canvas.dispatchEvent(pointer("pointerup", 260, 230, 2));
    expect(fakes.camera.setCenter).toHaveBeenCalled();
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
    canvas.dispatchEvent(pointer("pointerdown", 100, 100));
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
    canvas.dispatchEvent(pointer("pointermove", 220, 100, 0, 3));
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
    expect(fakes.camera.setCenter).toHaveBeenCalled();
    expect(fakes.sendCommand).not.toHaveBeenCalled();
    expect(fakes.placement.isDraggingRoad).toBe(true);
    canvas.dispatchEvent(pointer("pointerup", 220, 100));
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
    expect(refs.siegeDispatcher?.focused()).not.toBeNull();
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
    dispatchKeydown("Tab");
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

describe("input.ts — a click on the canvas acts, and acts at once (brief 35)", () => {
  let canvas: HTMLCanvasElement;
  let house: ButtonNode;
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
        fakes.placement.mode = "place";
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
    expect(placements()).toHaveLength(0);
    canvas.dispatchEvent(pointer("pointerup", 400, 300));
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
    expect(fakes.placement.mode).toBe("place");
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
    canvas.dispatchEvent(pointer("pointerup", 900, 300));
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

describe("input.ts — a plain click picks a drawn villager before a building (brief 68)", () => {
  let canvas: HTMLCanvasElement;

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
    refs.inspectOpen = false;
    vi.clearAllMocks();
  });

  afterEach(() => {
    refs.inputReady = false;
    refs.inspectOpen = false;
    window.dispatchEvent(pointer("pointerup", 900, 700));
  });

  function click(): void {
    canvas.dispatchEvent(pointer("pointerdown", 400, 300));
    canvas.dispatchEvent(pointer("pointerup", 400, 300));
  }

  it("a drawn villager under the click is followed, though a building stands on the tile", async () => {
    const { drawnVillagerAt } = await import("../render/citadel-renderer");
    const { setFollowId } = await import("./follow");
    vi.mocked(drawnVillagerAt).mockReturnValueOnce(12);
    fakes.openInspectAtTile.mockReturnValue(true);
    click();
    expect(setFollowId).toHaveBeenCalledWith(12);
    expect(fakes.openInspectAtTile).not.toHaveBeenCalled();
  });

  it("with no drawn villager under the click, the building on the tile opens and nobody is followed", async () => {
    const { setFollowId } = await import("./follow");
    const { nearestVillager } = await import("../render/citadel-fx");
    vi.mocked(nearestVillager).mockReturnValue(7);
    fakes.openInspectAtTile.mockReturnValue(true);
    click();
    expect(fakes.openInspectAtTile).toHaveBeenCalledWith(0, 0);
    expect(setFollowId).not.toHaveBeenCalled();
    vi.mocked(nearestVillager).mockReturnValue(null);
  });

  it("on open ground the nearest villager is followed, as before", async () => {
    const { setFollowId } = await import("./follow");
    const { nearestVillager } = await import("../render/citadel-fx");
    vi.mocked(nearestVillager).mockReturnValue(7);
    fakes.openInspectAtTile.mockReturnValue(false);
    click();
    expect(setFollowId).toHaveBeenCalledWith(7);
    vi.mocked(nearestVillager).mockReturnValue(null);
  });

  it("on empty ground an open inspect panel closes", () => {
    fakes.openInspectAtTile.mockReturnValue(false);
    refs.inspectOpen = true;
    click();
    expect(fakes.closeInspect).toHaveBeenCalledTimes(1);
  });
});
