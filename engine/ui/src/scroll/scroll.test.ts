import { describe, expect, it, beforeEach } from "vitest";
import type { RendererLike, UIQuad } from "@engine/core/render";
import { UISurface } from "../render/ui-surface";
import { DEFAULT_THEME } from "../theme/theme";
import { label, resetNodeIds } from "../widget/node";
import { clampScroll, scroll, scrollBy, resetScrollNodeIds } from "./node";
import { computeScrollContent } from "./layout";
import { renderScrollViewport } from "./render";

class RecordingRenderer implements Partial<RendererLike> {
  quads: UIQuad[] = [];
  private open = false;
  beginUI(): void {
    this.open = true;
    this.quads = [];
  }
  pushUI(q: UIQuad): void {
    if (!this.open) throw new Error("pushUI outside begin/end");
    this.quads.push({ ...q });
  }
  endUI(): void {
    this.open = false;
  }
}

function makeSurface(): { surface: UISurface; rec: RecordingRenderer } {
  const rec = new RecordingRenderer();
  const surface = new UISurface(rec as unknown as RendererLike);
  return { surface, rec };
}

beforeEach(() => {
  resetNodeIds();
  resetScrollNodeIds();
});

describe("computeScrollContent — content sizing", () => {
  it("measures a single child and stores it as contentSize", () => {
    const child = label("A");
    const vp = scroll({ width: 200, height: 80 }, [child]);
    computeScrollContent(vp, DEFAULT_THEME);

    expect(vp.contentSize.width).toBe(8);
    expect(vp.contentSize.height).toBe(10);
    expect(child.rect.x).toBe(0);
    expect(child.rect.y).toBe(0);
  });

  it("stacks multiple children in a column and accumulates height", () => {
    const children = [label("A"), label("B"), label("C")];
    const vp = scroll({ width: 200, height: 20 }, children);
    computeScrollContent(vp, DEFAULT_THEME);

    expect(vp.contentSize.height).toBe(30);
    expect(children[0]!.rect.y).toBe(0);
    expect(children[1]!.rect.y).toBe(10);
    expect(children[2]!.rect.y).toBe(20);
  });

  it("returns zero contentSize for an empty viewport", () => {
    const vp = scroll({ width: 100, height: 100 });
    computeScrollContent(vp, DEFAULT_THEME);
    expect(vp.contentSize).toEqual({ width: 0, height: 0 });
  });
});

describe("clampScroll — prevents overscroll", () => {
  it("clamps offset to zero when content fits within viewport", () => {
    const vp = scroll({ width: 200, height: 100 });
    vp.rect = { x: 0, y: 0, width: 200, height: 100 };
    vp.contentSize = { width: 200, height: 100 };
    vp.scrollOffset = { x: 50, y: 50 };
    clampScroll(vp);
    expect(vp.scrollOffset.x).toBe(0);
    expect(vp.scrollOffset.y).toBe(0);
  });

  it("clamps to max when offset exceeds content overflow", () => {
    const vp = scroll({ width: 100, height: 50 });
    vp.rect = { x: 0, y: 0, width: 100, height: 50 };
    vp.contentSize = { width: 100, height: 200 };
    vp.scrollOffset = { x: 0, y: 999 };
    clampScroll(vp);
    expect(vp.scrollOffset.y).toBe(150);
  });

  it("allows partial scroll within range", () => {
    const vp = scroll({ width: 100, height: 50 });
    vp.rect = { x: 0, y: 0, width: 100, height: 50 };
    vp.contentSize = { width: 100, height: 200 };
    vp.scrollOffset = { x: 0, y: 80 };
    clampScroll(vp);
    expect(vp.scrollOffset.y).toBe(80);
  });
});

describe("scrollBy — adjusts offset and clamps", () => {
  it("adds delta and clamps at once", () => {
    const vp = scroll({ width: 100, height: 50 });
    vp.rect = { x: 0, y: 0, width: 100, height: 50 };
    vp.contentSize = { width: 100, height: 200 };
    vp.scrollOffset = { x: 0, y: 0 };

    scrollBy(vp, 0, 60);
    expect(vp.scrollOffset.y).toBe(60);

    scrollBy(vp, 0, 999);
    expect(vp.scrollOffset.y).toBe(150);

    scrollBy(vp, 0, -999);
    expect(vp.scrollOffset.y).toBe(0);
  });
});

describe("renderScrollViewport — child culling and translation", () => {
  function buildTallViewport(scrollOffsetY: number): {
    surface: UISurface;
    rec: RecordingRenderer;
    vp: ReturnType<typeof scroll>;
    children: ReturnType<typeof label>[];
  } {
    const children = [label("A"), label("B"), label("C"), label("D"), label("E"), label("F")];

    const vp = scroll({ width: 100, height: 50 }, children);
    for (let i = 0; i < children.length; i++) {
      children[i]!.rect = { x: 0, y: i * 20, width: 50, height: 20 };
    }
    vp.contentSize = { width: 50, height: 120 };
    vp.rect = { x: 10, y: 10, width: 100, height: 50 };
    vp.scrollOffset = { x: 0, y: scrollOffsetY };

    const { surface, rec } = makeSurface();
    return { surface, rec, vp, children };
  }

  it("at offset 0: renders children whose content-y is within [0,50)", () => {
    const { surface, rec, vp } = buildTallViewport(0);

    surface.begin();
    renderScrollViewport(surface, vp, DEFAULT_THEME);
    surface.end();

    const glyphFrames = rec.quads.filter((q) => q.atlasId !== undefined).map((q) => q.frame);
    expect(glyphFrames.length).toBe(3);
  });

  it("at offset 40: children A,B are scrolled out; D,E enter view", () => {
    const { surface, rec, vp } = buildTallViewport(40);

    surface.begin();
    renderScrollViewport(surface, vp, DEFAULT_THEME);
    surface.end();

    const glyphCount = rec.quads.filter((q) => q.atlasId !== undefined).length;
    expect(glyphCount).toBe(3);
  });

  it("content-space rects are restored after render (frame-safe)", () => {
    const { surface, vp, children } = buildTallViewport(0);
    const originalY = children.map((c) => c.rect.y);

    surface.begin();
    renderScrollViewport(surface, vp, DEFAULT_THEME);
    surface.end();

    for (let i = 0; i < children.length; i++) {
      expect(children[i]!.rect.y).toBe(originalY[i]);
    }
  });

  it("translated rects during render are offset by (vpX - scrollX, vpY - scrollY)", () => {
    const children = [label("A")];
    const vp = scroll({ width: 100, height: 50 }, children);
    children[0]!.rect = { x: 0, y: 0, width: 50, height: 20 };
    vp.contentSize = { width: 50, height: 20 };
    vp.rect = { x: 20, y: 30, width: 100, height: 50 };
    vp.scrollOffset = { x: 0, y: 0 };

    const { surface, rec } = makeSurface();
    surface.begin();
    renderScrollViewport(surface, vp, DEFAULT_THEME);
    surface.end();

    const glyphs = rec.quads.filter((q) => q.atlasId !== undefined);
    expect(glyphs.length).toBeGreaterThan(0);
    expect(glyphs[0]!.x).toBe(20);
    expect(glyphs[0]!.y).toBe(30);
  });
});
