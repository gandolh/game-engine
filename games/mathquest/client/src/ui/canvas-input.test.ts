/**
 * Brief 35 — "MateQuest doesn't take the input" (the owner, 2026-11-29). The Playwright loop in
 * corpus/verify/2026-12-01-click-acts-at-once/ found it on the built game: a press, a 2 px move and a release on
 * Atacă or on a keypad digit pressed the button and did nothing (the dispatcher took any movement for a drag).
 * These are the loop's gestures against a REAL `@engine/ui` dispatcher and button tree, kept as the regression.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { button, computeLayout, createInputDispatcher, panel } from "@engine/ui";
import type { ButtonNode, InputDispatcher } from "@engine/ui";
import { attachCanvasInput, type CanvasInput, type CanvasInputHost } from "./canvas-input";

/** A pointer event as a browser sends it: a move has `button` -1. */
function pointer(type: string, x: number, y: number, pointerType = "mouse"): PointerEvent {
  return new PointerEvent(type, {
    clientX: x,
    clientY: y,
    button: type === "pointermove" ? -1 : 0,
    buttons: type === "pointerup" ? 0 : 1,
    pointerId: pointerType === "touch" ? 2 : 1,
    pointerType,
    bubbles: true,
    cancelable: true,
  });
}

describe("canvas input — a tap acts (brief 35)", () => {
  let canvas: HTMLCanvasElement;
  let digit: ButtonNode;
  let typed: number;
  let dispatcher: InputDispatcher;
  let map: boolean;
  type At = (x: number, y: number) => void;
  let host: CanvasInputHost & {
    mapClick: ReturnType<typeof vi.fn<At>>;
    mapPan: ReturnType<typeof vi.fn<At>>;
    mapHover: ReturnType<typeof vi.fn<At>>;
  };
  let input: CanvasInput;
  /** The keypad digit's centre: the tree is laid out at (100, 100), the button 60×40. */
  const DX = 130;
  const DY = 120;

  beforeEach(() => {
    canvas = document.createElement("canvas");
    document.body.appendChild(canvas);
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
    typed = 0;
    digit = button("3", {
      layout: { width: 60, height: 40 },
      onActivate: () => {
        typed++;
      },
    });
    const tree = panel({ padding: 0 }, [digit]);
    computeLayout(tree, 100, 100);
    dispatcher = createInputDispatcher(() => (map ? null : tree));
    map = false;
    host = {
      inMap: () => map,
      dispatcher,
      syncFocus: () => {},
      mapClick: vi.fn<At>(),
      mapPan: vi.fn<At>(),
      mapHover: vi.fn<At>(),
    };
    input = attachCanvasInput(canvas, host);
  });

  afterEach(() => {
    input.dispose();
    canvas.remove();
  });

  function tap(x: number, y: number, wobble = 0, pointerType = "mouse"): void {
    canvas.dispatchEvent(pointer("pointerdown", x, y, pointerType));
    if (wobble !== 0) canvas.dispatchEvent(pointer("pointermove", x + wobble, y + 1, pointerType));
    canvas.dispatchEvent(pointer("pointerup", x + wobble, y + (wobble !== 0 ? 1 : 0), pointerType));
  }

  it("jitter: a press, a 2 px move and a release on a keypad digit types it", () => {
    tap(DX, DY, 2);
    expect(typed).toBe(1);
    expect(digit.state).toBe("hover"); // released over it, not left pressed
  });

  it("the digit is typed inside the release's own event, before any frame", () => {
    canvas.dispatchEvent(pointer("pointerdown", DX, DY));
    expect(typed).toBe(0); // a press shows (the button goes down) but does not act yet
    canvas.dispatchEvent(pointer("pointerup", DX, DY));
    expect(typed).toBe(1);
  });

  it("afterhud: a tap right after a tap acts too", () => {
    tap(DX, DY);
    tap(DX, DY, 2);
    expect(typed).toBe(2);
  });

  it("touch: a finger may wobble 8 px and still type; a mouse dragged that far does not", () => {
    tap(DX, DY, 8, "touch");
    expect(typed).toBe(1);
    tap(DX, DY, 8, "mouse");
    expect(typed).toBe(1);
  });

  it("a release off the canvas (no capture) types nothing and leaves nothing pressed", () => {
    canvas.dispatchEvent(pointer("pointerdown", DX, DY));
    window.dispatchEvent(pointer("pointerup", 900, 700));
    expect(typed).toBe(0);
    expect(digit.state).toBe("normal");
  });

  it("a pointercancel abandons the press", () => {
    canvas.dispatchEvent(pointer("pointerdown", DX, DY));
    canvas.dispatchEvent(pointer("pointercancel", DX, DY));
    canvas.dispatchEvent(pointer("pointerup", DX, DY));
    expect(typed).toBe(0);
    expect(digit.state).not.toBe("active");
  });

  it("map: a press, a 2 px move and a release is a click on the map, not a pan", () => {
    map = true;
    tap(300, 200, 2);
    expect(host.mapClick).toHaveBeenCalledTimes(1);
    expect(host.mapClick).toHaveBeenCalledWith(302, 201);
    expect(host.mapPan).not.toHaveBeenCalled();
  });

  it("map: a press moved past the slop pans from the press point, and clicks nothing", () => {
    map = true;
    canvas.dispatchEvent(pointer("pointerdown", 300, 200));
    canvas.dispatchEvent(pointer("pointermove", 330, 200));
    canvas.dispatchEvent(pointer("pointermove", 340, 210));
    canvas.dispatchEvent(pointer("pointerup", 340, 210));
    expect(host.mapPan.mock.calls).toEqual([
      [-30, 0],
      [-10, -10],
    ]);
    expect(host.mapClick).not.toHaveBeenCalled();
  });

  it("map: hovering with no press tracks the hovered node", () => {
    map = true;
    canvas.dispatchEvent(pointer("pointermove", 310, 220));
    expect(host.mapHover).toHaveBeenCalledWith(310, 220);
  });

  it("the press decides the owner: a map press whose screen changes before the release clicks nothing", () => {
    map = true;
    canvas.dispatchEvent(pointer("pointerdown", DX, DY));
    map = false; // the node's snapshot arrived mid-press: the fight is up
    canvas.dispatchEvent(pointer("pointerup", DX, DY));
    expect(host.mapClick).not.toHaveBeenCalled();
    expect(typed).toBe(0); // and the widgets never saw a press, so the release is not a tap on them
  });
});
