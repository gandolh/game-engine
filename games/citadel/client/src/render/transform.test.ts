import { describe, it, expect, afterEach } from "vitest";
import { Camera2D } from "@engine/core";
import { effectiveDpr } from "@engine/core/render";
import { makeIso } from "./iso";
import { eventToDevicePx, fitCameraToCanvas, screenToTile, transformOf } from "./transform";

function setDpr(value: number): void {
  Object.defineProperty(window, "devicePixelRatio", { value, configurable: true });
}

afterEach(() => {
  setDpr(1);
});

describe("Citadel pointer mapping is DPR-invariant (sweep-06)", () => {
  it("maps a known screen point to the same tile at DPR 1 and a simulated DPR 2", () => {
    const iso = makeIso(16, 16);
    const cssWidth = 800;
    const cssHeight = 600;

    const fakeCanvas = { getBoundingClientRect: () => ({ left: 0, top: 0 }) } as unknown as HTMLCanvasElement;
    const clickEvent = { clientX: 480, clientY: 360 };

    function resolveTile(dpr: number): { tx: number; ty: number } {
      setDpr(dpr);
      const camera = new Camera2D({ worldUnitsX: 1, worldUnitsY: 1, centerX: 0, centerY: 0 });
      const canvasW = Math.floor(cssWidth * effectiveDpr());
      const canvasH = Math.floor(cssHeight * effectiveDpr());
      fitCameraToCanvas(camera, canvasW, canvasH, iso);
      const transform = transformOf(camera, canvasW, canvasH);
      const { sx, sy } = eventToDevicePx(clickEvent, fakeCanvas);
      return screenToTile(iso, transform, sx, sy);
    }

    const tileAtDpr1 = resolveTile(1);
    const tileAtDpr2 = resolveTile(2);

    expect(tileAtDpr2).toEqual(tileAtDpr1);
  });

  it("stays DPR-invariant even above the MAX_DEVICE_PIXEL_RATIO clamp (DPR 3 behaves like DPR 2)", () => {
    const iso = makeIso(16, 16);
    const cssWidth = 800;
    const cssHeight = 600;
    const fakeCanvas = { getBoundingClientRect: () => ({ left: 0, top: 0 }) } as unknown as HTMLCanvasElement;
    const clickEvent = { clientX: 200, clientY: 550 };

    function resolveTile(dpr: number): { tx: number; ty: number } {
      setDpr(dpr);
      const camera = new Camera2D({ worldUnitsX: 1, worldUnitsY: 1, centerX: 0, centerY: 0 });
      const canvasW = Math.floor(cssWidth * effectiveDpr());
      const canvasH = Math.floor(cssHeight * effectiveDpr());
      fitCameraToCanvas(camera, canvasW, canvasH, iso);
      const transform = transformOf(camera, canvasW, canvasH);
      const { sx, sy } = eventToDevicePx(clickEvent, fakeCanvas);
      return screenToTile(iso, transform, sx, sy);
    }

    expect(resolveTile(3)).toEqual(resolveTile(2));
  });
});
