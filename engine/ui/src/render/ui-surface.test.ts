import { describe, expect, it } from "vitest";
import { drawUIQuad, EDG } from "@engine/core/render";
import type { RendererLike, UIQuad } from "@engine/core/render";
import type { LoadedAtlasImage } from "@engine/core/assets";
import { UISurface } from "./ui-surface";

interface RectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
  alpha: number;
  /** The transform matrix in effect when this rect was filled. */
  m: [number, number, number, number, number, number];
}

function makeStubContext(rects: RectCall[]): CanvasRenderingContext2D {
  let m: [number, number, number, number, number, number] = [1, 0, 0, 1, 0, 0];
  const ctx = {
    imageSmoothingEnabled: false,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "#000000",
    setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
      m = [a, b, c, d, e, f];
    },
    fillRect(x: number, y: number, w: number, h: number): void {
      rects.push({ x, y, w, h, fillStyle: String(ctx.fillStyle), alpha: ctx.globalAlpha, m: [...m] });
    },
    drawImage(): void {},
    beginPath(): void {},
    ellipse(): void {},
    fill(): void {},
    createPattern(): null {
      return null;
    },
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

function stubAtlas(): LoadedAtlasImage {
  return {
    manifest: { id: "ui", imageUrl: "", frames: {}, image: { width: 1, height: 1 } } as never,
    bitmap: {} as ImageBitmap,
    frameRect: () => ({ x: 0, y: 0, w: 1, h: 1 }),
  };
}

function makeRecordingRenderer(): { renderer: RendererLike; quads: UIQuad[]; active: () => boolean } {
  const quads: UIQuad[] = [];
  let uiActive = false;
  const partial = {
    beginUI(): void {
      uiActive = true;
      quads.length = 0;
    },
    pushUI(quad: UIQuad): void {
      if (uiActive) quads.push(quad);
    },
    endUI(): void {
      uiActive = false;
    },
  };
  return {
    renderer: partial as unknown as RendererLike,
    quads,
    active: () => uiActive,
  };
}

describe("UISurface screen-space draw", () => {
  it("submits a solid UI quad with the exact screen-pixel rect, colour and alpha it was given", () => {
    const { renderer, quads } = makeRecordingRenderer();
    const surface = new UISurface(renderer);

    surface.begin();
    surface.rect(40, 24, 120, 32, EDG.black, 0.5);
    surface.end();

    expect(quads).toHaveLength(1);
    const q = quads[0]!;
    expect(q.x).toBe(40);
    expect(q.y).toBe(24);
    expect(q.width).toBe(120);
    expect(q.height).toBe(32);
    expect(q.color).toBe(EDG.black);
    expect(q.alpha).toBeCloseTo(0.5);
    expect(q.atlasId).toBeUndefined();
    expect(q.frame).toBeUndefined();
  });

  it("lands that quad at its screen-pixel rect under an identity transform (real drawUIQuad)", () => {
    const { renderer, quads } = makeRecordingRenderer();
    const surface = new UISurface(renderer);

    surface.begin();
    surface.rect(40, 24, 120, 32, EDG.black, 0.5);
    surface.end();

    const rects: RectCall[] = [];
    const ctx = makeStubContext(rects);
    const atlases = new Map<string, LoadedAtlasImage>([["ui", stubAtlas()]]);
    drawUIQuad(ctx, atlases, quads[0]!, 1);

    const ui = rects.find((r) => r.w === 120 && r.h === 32);
    expect(ui).toBeDefined();
    expect(ui!.x).toBe(40);
    expect(ui!.y).toBe(24);
    expect(ui!.alpha).toBeCloseTo(0.5);
    expect(ui!.fillStyle).toBe(EDG.black);
    expect(ui!.m).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it("submits nothing when begin() was not called (layer inert)", () => {
    const { renderer, quads } = makeRecordingRenderer();
    const surface = new UISurface(renderer);

    surface.rect(40, 24, 120, 32, EDG.black);

    expect(quads).toHaveLength(0);
  });

  it("clears the previous draw-list on each begin() so stale quads cannot accumulate", () => {
    const { renderer, quads } = makeRecordingRenderer();
    const surface = new UISurface(renderer);

    surface.begin();
    surface.rect(40, 24, 120, 32, EDG.black);
    surface.end();
    expect(quads).toHaveLength(1);

    surface.begin();
    surface.rect(0, 0, 8, 8, EDG.black);
    surface.end();
    expect(quads).toHaveLength(1);
    expect(quads[0]!.width).toBe(8);
  });

  it("closes the layer on end(), so a later stray rect() is dropped", () => {
    const { renderer, quads, active } = makeRecordingRenderer();
    const surface = new UISurface(renderer);

    surface.begin();
    surface.end();
    expect(active()).toBe(false);

    surface.rect(40, 24, 120, 32, EDG.black);
    expect(quads).toHaveLength(0);
  });
});
