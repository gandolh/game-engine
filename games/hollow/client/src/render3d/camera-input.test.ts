/**
 * Brief 35: a click on the scene acts, and a click's own wobble never moves the camera. Before, the camera orbited
 * from the first pixel and a click had to stay under 4 px of accumulated movement, so a finger's tap was lost as a
 * drag and a mouse click nudged the view on its way to the inspect panel.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { OrbitCamera } from "@engine/core/render3d";
import { wireOrbitCameraInput, type CameraInputHandle } from "./camera-input";

function pointer(type: string, x: number, y: number, pointerType = "mouse", button = 0): PointerEvent {
  return new PointerEvent(type, {
    clientX: x,
    clientY: y,
    button: type === "pointermove" ? -1 : button,
    buttons: type === "pointerup" ? 0 : 1,
    pointerId: 1,
    pointerType,
    bubbles: true,
    cancelable: true,
  });
}

describe("wireOrbitCameraInput — click vs drag (brief 35)", () => {
  let canvas: HTMLCanvasElement;
  let camera: {
    distance: number;
    orbit: ReturnType<typeof vi.fn>;
    pan: ReturnType<typeof vi.fn>;
    zoom: ReturnType<typeof vi.fn>;
  };
  let onClick: ReturnType<typeof vi.fn<(sx: number, sy: number) => void>>;
  let handle: CameraInputHandle;

  beforeEach(() => {
    canvas = document.createElement("canvas");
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
    camera = { distance: 10, orbit: vi.fn(), pan: vi.fn(), zoom: vi.fn() };
    onClick = vi.fn<(sx: number, sy: number) => void>();
    handle = wireOrbitCameraInput(canvas, camera as unknown as OrbitCamera, { onClick });
  });

  afterEach(() => handle.dispose());

  it("a press, a 3 px wobble and a release is a click, and the camera holds still", () => {
    canvas.dispatchEvent(pointer("pointerdown", 100, 100));
    canvas.dispatchEvent(pointer("pointermove", 102, 101));
    canvas.dispatchEvent(pointer("pointermove", 100, 103));
    canvas.dispatchEvent(pointer("pointerup", 100, 103));
    expect(onClick).toHaveBeenCalledWith(100, 103);
    expect(camera.orbit).not.toHaveBeenCalled();
  });

  it("a finger may wobble 8 px and still click; a mouse that moves that far orbits instead", () => {
    canvas.dispatchEvent(pointer("pointerdown", 100, 100, "touch"));
    canvas.dispatchEvent(pointer("pointermove", 108, 100, "touch"));
    canvas.dispatchEvent(pointer("pointerup", 108, 100, "touch"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(camera.orbit).not.toHaveBeenCalled();

    canvas.dispatchEvent(pointer("pointerdown", 100, 100));
    canvas.dispatchEvent(pointer("pointermove", 108, 100));
    canvas.dispatchEvent(pointer("pointerup", 108, 100));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(camera.orbit).toHaveBeenCalledTimes(1);
  });

  it("a drag orbits from the press point: the first step covers the slop it took to get there", () => {
    canvas.dispatchEvent(pointer("pointerdown", 100, 100));
    canvas.dispatchEvent(pointer("pointermove", 120, 100));
    expect(camera.orbit).toHaveBeenCalledWith(-20 * 0.005, 0);
    canvas.dispatchEvent(pointer("pointerup", 120, 100));
    expect(onClick).not.toHaveBeenCalled();
  });

  it("a pointercancel ends the gesture with no click", () => {
    canvas.dispatchEvent(pointer("pointerdown", 100, 100));
    canvas.dispatchEvent(pointer("pointercancel", 100, 100));
    canvas.dispatchEvent(pointer("pointerup", 100, 100));
    expect(onClick).not.toHaveBeenCalled();
  });
});
