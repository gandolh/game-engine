import { describe, it, expect, beforeEach } from "vitest";
import { lookAt, multiply, perspective, type Mat4 } from "@engine/core/render3d";
import { HOLLOW_PAL } from "../render/hollow-palette";
import { OVERLAY_ICON_NAMES } from "./glyphs";
import {
  mostDepletedNeed,
  needBarColorRole,
  occupationColorRole,
  drawAgentOverlay,
  bakeOverlayIcons,
  createOverlayCanvas,
  resizeOverlayCanvas,
  type OverlayCtx,
  type OverlayAgentInput,
  type OverlayDrawOptions,
  type OverlayIcons,
} from "./overlay";

describe("mostDepletedNeed", () => {
  it("picks the lowest-fraction need", () => {
    const worst = mostDepletedNeed({ food: 80, rest: 10, wealth: 100 });
    expect(worst?.kind).toBe("rest");
    expect(worst?.fraction).toBeCloseTo(0.1);
  });

  it("returns null for an empty needs record", () => {
    expect(mostDepletedNeed({})).toBeNull();
  });

  it("is pure/deterministic", () => {
    const needs = { food: 50, rest: 50 };
    expect(mostDepletedNeed(needs)).toEqual(mostDepletedNeed(needs));
  });
});

describe("needBarColorRole", () => {
  it("starving always forces the alarm role regardless of fraction", () => {
    expect(needBarColorRole(0.95, true)).toBe("red");
    expect(needBarColorRole(0.0, true)).toBe("red");
  });

  it("tiers by fraction when not starving", () => {
    expect(needBarColorRole(0.1, false)).toBe("orange");
    expect(needBarColorRole(0.45, false)).toBe("gold");
    expect(needBarColorRole(0.9, false)).toBe("green");
  });
});

describe("occupationColorRole", () => {
  it("gives every real job role a distinct color role", () => {
    const roles = [
      "food-gatherer",
      "material-gatherer",
      "crafter",
      "teacher",
      "caretaker",
      "grave-digger",
      "medic",
    ].map((r) => occupationColorRole(r));
    expect(new Set(roles).size).toBe(roles.length);
  });

  it("falls back to a neutral role for unassigned/unrecognized", () => {
    expect(occupationColorRole("unassigned")).toBe("steel");
    expect(occupationColorRole("not-a-real-role")).toBe("steel");
  });

  it("is pure — repeated calls return the same result", () => {
    expect(occupationColorRole("crafter")).toBe(occupationColorRole("crafter"));
  });
});

function overheadViewProj(width: number, height: number): Mat4 {
  const view = lookAt([0, 0, 10], [0, 0, 0], [0, 1, 0]);
  const proj = perspective(Math.PI / 3, width / height, 0.1, 100);
  return multiply(proj, view);
}

interface DrawnImage {
  readonly image: CanvasImageSource;
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
  readonly dx: number;
  readonly dy: number;
  readonly dw: number;
  readonly dh: number;
  readonly smoothing: boolean;
}

class RecordingCtx implements OverlayCtx {
  fillStyle = "";
  strokeStyle = "";
  lineWidth = 1;
  font = "";
  textAlign = "";
  textBaseline = "";
  imageSmoothingEnabled = true;
  readonly calls: string[] = [];
  readonly fillTexts: string[] = [];
  readonly fillRectFills: string[] = [];
  readonly images: DrawnImage[] = [];

  drawImage(
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void {
    this.calls.push("drawImage");
    this.images.push({ image, sx, sy, sw, sh, dx, dy, dw, dh, smoothing: this.imageSmoothingEnabled });
  }

  clearRect(): void {
    this.calls.push("clearRect");
  }
  fillRect(): void {
    this.calls.push("fillRect");
    this.fillRectFills.push(this.fillStyle);
  }
  fillText(text: string): void {
    this.calls.push("fillText");
    this.fillTexts.push(text);
  }
  beginPath(): void {
    this.calls.push("beginPath");
  }
  arc(): void {
    this.calls.push("arc");
  }
  stroke(): void {
    this.calls.push("stroke");
  }
}

const WIDTH = 800;
const HEIGHT = 600;
const EMOJI = /\p{Extended_Pictographic}/u;

interface PaintedRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly fill: string;
}

class PaintCtx {
  fillStyle = "";
  readonly rects: PaintedRect[] = [];
  fillRect(x: number, y: number, w: number, h: number): void {
    this.rects.push({ x, y, w, h, fill: this.fillStyle });
  }
}

function sheetWith(paint: PaintCtx | null): HTMLCanvasElement {
  const sheet = document.createElement("canvas");
  Object.defineProperty(sheet, "getContext", { value: () => paint });
  return sheet;
}

function bakeFixture(): { readonly icons: OverlayIcons; readonly paint: PaintCtx } {
  const paint = new PaintCtx();
  const icons = bakeOverlayIcons(sheetWith(paint));
  if (!icons) throw new Error("the bake returned null with a 2D context present");
  return { icons, paint };
}

function fillAt(rects: readonly PaintedRect[], x: number, y: number): string | null {
  const hits = rects.filter((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  if (hits.length > 1) throw new Error(`pixel ${x},${y} painted ${hits.length} times`);
  return hits[0]?.fill ?? null;
}

describe("bakeOverlayIcons", () => {
  it("lays every overlay icon side by side on one 16 px tall sheet", () => {
    const { icons } = bakeFixture();
    expect(icons.sheet).toBeInstanceOf(HTMLCanvasElement);
    const sheet = icons.sheet as HTMLCanvasElement;
    expect(sheet.width).toBe(OVERLAY_ICON_NAMES.length * 16);
    expect(sheet.height).toBe(16);
    const xs = OVERLAY_ICON_NAMES.map((name) => icons.frameX.get(name));
    for (const x of xs) {
      expect(x).toBeDefined();
      expect((x ?? -1) % 16).toBe(0);
    }
    expect(new Set(xs).size).toBe(OVERLAY_ICON_NAMES.length);
  });

  it("paints with the ink, cream and white of HOLLOW_PAL only, inside the sheet", () => {
    const { icons, paint } = bakeFixture();
    const sheet = icons.sheet as HTMLCanvasElement;
    expect(paint.rects.length).toBeGreaterThan(0);
    for (const r of paint.rects) {
      expect([HOLLOW_PAL.ink, HOLLOW_PAL.cream, HOLLOW_PAL.white]).toContain(r.fill);
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(sheet.width);
      expect(r.y + r.h).toBeLessThanOrEqual(16);
    }
  });

  it("paints bread's dark shade in ink, its mid in cream and its light in white, and leaves gaps clear", () => {
    const { icons, paint } = bakeFixture();
    const bx = icons.frameX.get("bread");
    if (bx === undefined) throw new Error("bread is not on the sheet");
    expect(fillAt(paint.rects, bx + 0, 0)).toBeNull();
    expect(fillAt(paint.rects, bx + 3, 2)).toBeNull();
    expect(fillAt(paint.rects, bx + 4, 2)).toBe(HOLLOW_PAL.ink);
    expect(fillAt(paint.rects, bx + 0, 5)).toBe(HOLLOW_PAL.ink);
    expect(fillAt(paint.rects, bx + 1, 5)).toBe(HOLLOW_PAL.white);
    expect(fillAt(paint.rects, bx + 4, 5)).toBe(HOLLOW_PAL.ink);
    expect(fillAt(paint.rects, bx + 1, 10)).toBe(HOLLOW_PAL.cream);
    expect(fillAt(paint.rects, bx + 15, 10)).toBe(HOLLOW_PAL.ink);
  });

  it("returns null when the sheet has no 2D context", () => {
    expect(bakeOverlayIcons(sheetWith(null))).toBeNull();
  });
});

function makeAgent(overrides: Partial<OverlayAgentInput> = {}): OverlayAgentInput {
  return {
    id: 1,
    headWorld: [0, 0, 0],
    action: "idle",
    needs: { food: 80, rest: 90 },
    starving: false,
    occupation: "unassigned",
    ...overrides,
  };
}

describe("drawAgentOverlay", () => {
  let ctx: RecordingCtx;
  let icons: OverlayIcons;
  beforeEach(() => {
    ctx = new RecordingCtx();
    icons = bakeFixture().icons;
  });

  function drawOpts(overrides: Partial<OverlayDrawOptions> = {}): OverlayDrawOptions {
    return {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: false,
      showJobs: false,
      selectedAgentId: null,
      icons,
      ...overrides,
    };
  }

  it("always clears the canvas first", () => {
    drawAgentOverlay(ctx, [], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: false,
      showJobs: false,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.calls[0]).toBe("clearRect");
  });

  it("draws no glyph for an idle/walking agent in default (tags-off) mode", () => {
    drawAgentOverlay(ctx, [makeAgent({ action: "idle" })], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: false,
      showJobs: false,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.fillTexts).toHaveLength(0);
    expect(ctx.images).toHaveLength(0);
  });

  it("draws a notable action's icon from the sheet, bottom at the glyph line, even with tags off", () => {
    drawAgentOverlay(ctx, [makeAgent({ action: "gift" })], drawOpts());
    expect(ctx.fillTexts).toHaveLength(0);
    expect(ctx.images).toHaveLength(1);
    const drawn = ctx.images[0];
    expect(drawn?.image).toBe(icons.sheet);
    expect(drawn).toMatchObject({ sx: icons.frameX.get("gift"), sy: 0, sw: 16, sh: 16 });
    expect(drawn).toMatchObject({ dx: 392, dy: 268, dw: 16, dh: 16 });
  });

  it("draws icons with image smoothing off, so no blended colour leaves the palette", () => {
    drawAgentOverlay(ctx, [makeAgent({ action: "attack" })], drawOpts());
    expect(ctx.images).toHaveLength(1);
    expect(ctx.images[0]?.smoothing).toBe(false);
  });

  it("draws no icon and throws nothing when the icons could not be baked", () => {
    const agent = makeAgent({ action: "gift", occupation: "grave-digger" });
    drawAgentOverlay(ctx, [agent], drawOpts({ icons: null, showJobs: true }));
    expect(ctx.images).toHaveLength(0);
    expect(ctx.fillTexts).toHaveLength(0);
  });

  it("draws the grave-digger's spade inside its job tile, and no text for it", () => {
    drawAgentOverlay(ctx, [makeAgent({ occupation: "grave-digger" })], drawOpts({ showJobs: true }));
    expect(ctx.fillTexts).toHaveLength(0);
    expect(ctx.fillRectFills).toEqual([HOLLOW_PAL.woodDark]);
    expect(ctx.images).toHaveLength(1);
    expect(ctx.images[0]).toMatchObject({ sx: icons.frameX.get("spade"), dx: 407, dy: 268, dw: 16, dh: 16 });
  });

  it("writes no emoji as text for any action or job", () => {
    const actions = ["idle", "walk", "work", "eat", "gift", "share", "help", "teach", "trade", "steal", "sabotage"];
    const more = ["rumor", "attack"];
    const roles = ["food-gatherer", "material-gatherer", "crafter", "teacher", "caretaker", "grave-digger", "medic"];
    const agents = [...actions, ...more].map((action, i) =>
      makeAgent({ id: i + 1, action, occupation: roles[i % roles.length] ?? "unassigned" }),
    );
    drawAgentOverlay(ctx, agents, drawOpts({ showTags: true, showJobs: true }));
    expect(ctx.images.length).toBeGreaterThan(0);
    for (const text of ctx.fillTexts) expect(text).not.toMatch(EMOJI);
  });

  it("draws name + need bar only when tags are ON", () => {
    const agent = makeAgent({ id: 7, action: "idle", needs: { food: 20, rest: 90 } });
    drawAgentOverlay(ctx, [agent], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: true,
      showJobs: false,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.fillTexts.length).toBe(1);
    expect(ctx.calls.filter((c) => c === "fillRect")).toHaveLength(2);
  });

  it("draws a selection ring only for the selected agent", () => {
    drawAgentOverlay(ctx, [makeAgent({ id: 3 })], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: false,
      showJobs: false,
      selectedAgentId: 3,
      icons,
    });
    expect(ctx.calls).toContain("arc");
    expect(ctx.calls).toContain("stroke");
  });

  it("skips an agent whose head projects off-screen (not visible)", () => {
    drawAgentOverlay(ctx, [makeAgent({ headWorld: [1e6, 1e6, 0] })], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: true,
      showJobs: false,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.fillTexts).toHaveLength(0);
    expect(ctx.calls.filter((c) => c === "fillRect")).toHaveLength(0);
  });

  it("draws no job-cue badge when showJobs is off, even for an agent with a real job", () => {
    drawAgentOverlay(ctx, [makeAgent({ occupation: "crafter" })], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: false,
      showJobs: false,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.fillTexts).not.toContain("C");
  });

  it("draws a job-cue badge (colored square + letter) when showJobs is on", () => {
    drawAgentOverlay(ctx, [makeAgent({ occupation: "crafter" })], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: false,
      showJobs: true,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.fillTexts).toContain("C");
    expect(ctx.calls.filter((c) => c === "fillRect").length).toBeGreaterThan(0);
  });

  it("draws no job-cue badge for an unassigned agent even with showJobs on", () => {
    drawAgentOverlay(ctx, [makeAgent({ occupation: "unassigned" })], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: false,
      showJobs: true,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.fillTexts).toHaveLength(0);
    expect(ctx.calls.filter((c) => c === "fillRect")).toHaveLength(0);
  });

  it("draws a job-cue badge for the hollow-15 grave-digger/medic roles too", () => {
    drawAgentOverlay(ctx, [makeAgent({ id: 11, occupation: "medic" })], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: false,
      showJobs: true,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.fillTexts).toContain("+");
  });

  it("showJobs and showTags are independent — both can render together without clobbering each other", () => {
    drawAgentOverlay(ctx, [makeAgent({ id: 9, occupation: "teacher", needs: { food: 20, rest: 90 } })], {
      viewProj: overheadViewProj(WIDTH, HEIGHT),
      width: WIDTH,
      height: HEIGHT,
      showTags: true,
      showJobs: true,
      selectedAgentId: null,
      icons,
    });
    expect(ctx.fillTexts).toContain("T");
    expect(ctx.fillTexts.length).toBe(2);
  });
});

describe("createOverlayCanvas / resizeOverlayCanvas", () => {
  it("creates an absolutely-positioned, click-through canvas appended to the container", () => {
    const container = document.createElement("div");
    const canvas = createOverlayCanvas(container);
    expect(container.contains(canvas)).toBe(true);
    expect(canvas.style.position).toBe("absolute");
    expect(canvas.style.pointerEvents).toBe("none");
  });

  it("resizes the backing buffer only when the size actually changes", () => {
    const canvas = document.createElement("canvas");
    expect(resizeOverlayCanvas(canvas, 400, 300, 2)).toBe(true);
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
    expect(resizeOverlayCanvas(canvas, 400, 300, 2)).toBe(false);
  });
});
