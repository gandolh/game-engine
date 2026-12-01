import { describe, it, expect, beforeEach } from "vitest";
import { computeLayout, panel, button } from "@engine/ui";
import type { ContainerNode, ButtonNode } from "@engine/ui";
import type { RendererLike } from "@engine/core/render";
import { createUIHost } from "./ui-host";

function makeRenderer(): RendererLike {
  return { beginUI() {}, pushUI() {}, endUI() {}, addAtlas() {} } as unknown as RendererLike;
}

function makeCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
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
  document.body.appendChild(canvas);
  return canvas;
}

function makePanel(onActivate: () => void = () => {}): { tree: ContainerNode; btn: ButtonNode } {
  const btn = button("drag me", { layout: { width: 200, height: 60 }, onActivate });
  const tree = panel({ width: 200, height: 60 }, [btn]);
  computeLayout(tree, 0, 0);
  return { tree, btn };
}

function pointer(type: string, x: number, y: number, pointerType = "mouse"): PointerEvent {
  return new PointerEvent(type, {
    clientX: x,
    clientY: y,
    button: type === "pointermove" ? -1 : 0,
    buttons: type === "pointerup" ? 0 : 1,
    pointerId: 1,
    pointerType,
    bubbles: true,
    cancelable: true,
  });
}

describe("ui-host gesture ownership survives a release outside the canvas", () => {
  let canvas: HTMLCanvasElement;
  let worldSawMove: boolean;

  beforeEach(() => {
    document.body.innerHTML = "";
    canvas = makeCanvas();
    worldSawMove = false;
    canvas.addEventListener("pointermove", () => {
      worldSawMove = true;
    });
  });

  function host(onActivate: () => void = () => {}): { h: ReturnType<typeof createUIHost>; btn: ButtonNode } {
    const h = createUIHost(makeRenderer(), canvas);
    const { tree, btn } = makePanel(onActivate);
    h.registerRoot({ getRoot: () => tree });
    return { h, btn };
  }

  it("a press consumed by the UI blocks world moves WHILE the gesture is live", () => {
    const { h } = host();
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    expect(h.isPressActive()).toBe(true);

    canvas.dispatchEvent(pointer("pointermove", 20, 20));
    expect(worldSawMove).toBe(false);
  });

  it("press-and-release INSIDE the canvas on the same widget activates it (click fires)", () => {
    let activations = 0;
    const { h, btn } = host(() => {
      activations++;
    });

    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));

    expect(activations).toBe(1);
    expect(btn.state).toBe("hover");
    expect(h.isPressActive()).toBe(false);
  });

  it("releasing on the WINDOW (outside the canvas) ends the gesture and unblocks the world", () => {
    let activations = 0;
    const { h, btn } = host(() => {
      activations++;
    });
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointermove", 20, 20));

    window.dispatchEvent(pointer("pointerup", 900, 700));

    expect(h.isPressActive()).toBe(false);
    expect(activations).toBe(0);
    expect(btn.state).toBe("normal");
    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true);
  });

  it("drag-out-then-back-in: pointer leaves the canvas mid-press without releasing, returns, and a release over the original widget still activates it", () => {
    let activations = 0;
    const { h, btn } = host(() => {
      activations++;
    });

    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    expect(h.isPressActive()).toBe(true);
    window.dispatchEvent(pointer("pointermove", 900, 700));
    expect(h.isPressActive()).toBe(true);

    canvas.dispatchEvent(pointer("pointermove", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));

    expect(activations).toBe(1);
    expect(btn.state).toBe("hover");
    expect(h.isPressActive()).toBe(false);
  });

  it("the next world CLICK is not eaten after an outside release", () => {
    const { h } = host();
    let worldSawRelease = false;
    canvas.addEventListener("pointerup", () => {
      worldSawRelease = true;
    });

    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    window.dispatchEvent(pointer("pointerup", 900, 700));

    canvas.dispatchEvent(pointer("pointerdown", 400, 400));
    canvas.dispatchEvent(pointer("pointerup", 400, 400));
    expect(worldSawRelease).toBe(true);
    expect(h.isPressActive()).toBe(false);
  });

  it("a pointercancel ends a UI-owned gesture: nothing activates, nothing stays pressed", () => {
    let activations = 0;
    const { h, btn } = host(() => {
      activations++;
    });
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointercancel", 10, 10));
    expect(h.isPressActive()).toBe(false);
    expect(activations).toBe(0);
    expect(btn.state).toBe("normal");
  });

  it("brief 35: a press, a 2 px move and a release on a panel button activates it; a finger gets more room", () => {
    let activations = 0;
    host(() => {
      activations++;
    });
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointermove", 12, 11));
    canvas.dispatchEvent(pointer("pointerup", 12, 11));
    expect(activations).toBe(1);

    canvas.dispatchEvent(pointer("pointerdown", 10, 10, "touch"));
    canvas.dispatchEvent(pointer("pointermove", 18, 10, "touch"));
    canvas.dispatchEvent(pointer("pointerup", 18, 10, "touch"));
    expect(activations).toBe(2);
  });

  it("a window blur mid-drag also ends the gesture (alt-tab: no click, nothing stuck pressed)", () => {
    let activations = 0;
    const { h, btn } = host(() => {
      activations++;
    });
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    expect(h.isPressActive()).toBe(true);

    window.dispatchEvent(new Event("blur"));

    expect(h.isPressActive()).toBe(false);
    expect(activations).toBe(0);
    expect(btn.state).toBe("normal");
    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true);
  });

  it("THE NORMAL PATH IS UNCHANGED: press + release both inside the canvas stay UI-owned", () => {
    let activations = 0;
    const { h, btn } = host(() => {
      activations++;
    });
    let worldSawRelease = false;
    canvas.addEventListener("pointerup", () => {
      worldSawRelease = true;
    });

    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));

    expect(worldSawRelease).toBe(false);
    expect(h.isPressActive()).toBe(false);
    expect(activations).toBe(1);
    expect(btn.state).toBe("hover");
  });

  it("a WORLD-owned press released outside the canvas leaves the world alone", () => {
    const { h } = host();
    canvas.dispatchEvent(pointer("pointerdown", 500, 500));
    expect(h.isPressActive()).toBe(false);

    window.dispatchEvent(pointer("pointerup", 900, 700));

    worldSawMove = false;
    canvas.dispatchEvent(pointer("pointermove", 30, 30));
    expect(worldSawMove).toBe(true);
  });

  it("a release inside the canvas is not double-handled by the window listener", () => {
    const { h } = host();
    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    canvas.dispatchEvent(pointer("pointerup", 10, 10));
    expect(h.isPressActive()).toBe(false);

    canvas.dispatchEvent(pointer("pointerdown", 10, 10));
    expect(h.isPressActive()).toBe(true);
  });
});
