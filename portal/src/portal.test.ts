import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { PNG } from "pngjs";
import { JSDOM } from "jsdom";
import { GAMES, gameById } from "./games";
import { routeOf, playPath } from "./route";
import { canPlayHere, MIN_HEIGHT, MIN_WIDTH, WARNING } from "./fit";
import { pixelTextBitmap } from "./pixel-text";
import { CARD_PALETTES } from "./card-palettes";

const PUBLIC = join(fileURLToPath(new URL(".", import.meta.url)), "..", "public");

describe("the game list", () => {
  it("is the four engine games, each with a unique id, its own path and a card", () => {
    expect(GAMES.map((g) => g.id)).toEqual(["farm-valley", "citadel", "hollow", "mathquest"]);
    expect(new Set(GAMES.map((g) => g.path)).size).toBe(4);
    for (const g of GAMES) {
      expect(g.path).toBe(`/${g.id}/`);
      expect(g.card).toBe(`cards/${g.id}.png`);
      expect(g.pitch.length).toBeGreaterThan(10);
      expect(g.description.length).toBeGreaterThan(g.pitch.length);
    }
  });

  it("names no host: every path is relative to the site", () => {
    for (const g of GAMES) expect(g.path.startsWith("/") && !g.path.startsWith("//")).toBe(true);
  });
});

describe("routing", () => {
  const farm = gameById("farm-valley")!;

  it("reads the grid and the play pages under the base", () => {
    expect(routeOf("/games/", "/games/")).toEqual({ kind: "grid" });
    expect(routeOf("/games", "/games/")).toEqual({ kind: "grid" });
    expect(routeOf("/games/index.html", "/games/")).toEqual({ kind: "grid" });
    expect(routeOf("/games/farm-valley/", "/games/")).toEqual({ kind: "play", game: farm });
    expect(routeOf("/games/farm-valley", "/games/")).toEqual({ kind: "play", game: farm });
    expect(routeOf("/farm-valley/", "/")).toEqual({ kind: "play", game: farm });
  });

  it("calls anything else missing", () => {
    expect(routeOf("/games/nope/", "/games/").kind).toBe("missing");
    expect(routeOf("/games/farm-valley/extra", "/games/").kind).toBe("missing");
    expect(routeOf("/elsewhere/", "/games/").kind).toBe("missing");
  });

  it("builds a play page's path from the base", () => {
    expect(playPath("/games/", farm)).toBe("/games/farm-valley/");
    expect(playPath("/", farm)).toBe("/farm-valley/");
  });
});

describe("the phone and tablet warning", () => {
  it("shows under 1280×640 for a game that doesn't play on phones, by screen size only", () => {
    expect([MIN_WIDTH, MIN_HEIGHT]).toEqual([1280, 640]);
    expect(canPlayHere(false, 1280, 640)).toBe(true);
    expect(canPlayHere(false, 1279, 640)).toBe(false);
    expect(canPlayHere(false, 1280, 639)).toBe(false);
    expect(canPlayHere(false, 412, 915)).toBe(false);
    expect(canPlayHere(false, 1366, 1024)).toBe(true);
  });

  it("never shows for a game that plays on phones, and names the window a game needs", () => {
    expect(canPlayHere(true, 360, 640)).toBe(true);
    expect(WARNING).toBe("This game needs a window at least 1280 by 640 pixels.");
  });
});

describe("pixel headings", () => {
  it("lay the display font out at 9 px per character, 16 px tall, with lit pixels", () => {
    const { width, height, lit } = pixelTextBitmap("Games");
    expect([width, height]).toEqual([5 * 9 - 1, 16]);
    expect(lit.reduce((a, b) => a + b, 0)).toBeGreaterThan(20);
  });
});

describe("card art", () => {
  for (const g of GAMES) {
    it(`${g.id}'s card is 4:3 and on its game's palette`, () => {
      const png = PNG.sync.read(readFileSync(join(PUBLIC, g.card)));
      expect(png.width * 3).toBe(png.height * 4);
      const palette = new Set((CARD_PALETTES[g.id] ?? []).map((c) => c.toLowerCase()));
      expect(palette.size).toBeGreaterThan(0);
      const off = new Set<string>();
      for (let i = 0; i < png.data.length; i += 4) {
        const hex = `#${[png.data[i]!, png.data[i + 1]!, png.data[i + 2]!].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
        if (!palette.has(hex)) off.add(hex);
      }
      expect([...off].slice(0, 5)).toEqual([]);
    });
  }
});

describe("a play page and the window's size", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function openCitadel(width: number, height: number) {
    const { window } = new JSDOM('<div id="app"></div>');
    window.HTMLCanvasElement.prototype.getContext = () => null;
    vi.stubGlobal("document", window.document);
    vi.stubGlobal("location", { pathname: "/citadel/", search: "" });
    vi.stubGlobal("addEventListener", window.addEventListener.bind(window));
    const screen = (w: number, h: number): void => {
      vi.stubGlobal("screen", { width: w, height: h });
    };
    screen(1920, 1080);
    const resize = (w: number, h: number): void => {
      vi.stubGlobal("innerWidth", w);
      vi.stubGlobal("innerHeight", h);
      window.dispatchEvent(new window.Event("resize"));
    };
    resize(width, height);
    vi.resetModules();
    await import("./main");
    const removed: Node[] = [];
    const observer = new window.MutationObserver(() => undefined);
    observer.observe(window.document.body, { childList: true, subtree: true });
    const framesRemoved = (): number => {
      for (const record of observer.takeRecords()) removed.push(...record.removedNodes);
      return removed.filter((n) => (n as Element).querySelector?.("iframe") || n.nodeName === "IFRAME").length;
    };
    const focused: { node: Element; preventScroll: boolean }[] = [];
    const focus = window.HTMLElement.prototype.focus;
    window.HTMLElement.prototype.focus = function (this: HTMLElement, options?: FocusOptions) {
      focused.push({ node: this, preventScroll: options?.preventScroll === true });
      focus.call(this, options);
    };
    return { document: window.document, resize, screen, framesRemoved, focused };
  }

  it("keeps a started game's frame under the size, with the warning over it", async () => {
    const { document, resize, framesRemoved } = await openCitadel(1366, 700);
    const frame = document.querySelector("iframe")!;
    const shownText = (): string => document.querySelector("[role=alert]:not([hidden])")?.textContent ?? "";

    resize(1366, 630);
    expect(document.querySelector("iframe")).toBe(frame);
    expect(shownText()).toBe(`${WARNING}Your game is still here.`);
    expect(frame.hasAttribute("inert")).toBe(true);
    expect(document.activeElement).not.toBe(frame);

    resize(1366, 700);
    expect(document.querySelector("iframe")).toBe(frame);
    expect(shownText()).toBe("");
    expect(frame.hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(frame);
    expect(framesRemoved()).toBe(0);
  });

  it("moves focus to the warning and back without scrolling the page", async () => {
    const { document, resize, focused } = await openCitadel(1366, 700);
    const frame = document.querySelector("iframe")!;

    resize(1366, 630);
    resize(1366, 700);

    const warning = document.querySelector("[role=alert]")!;
    expect(focused).toEqual([
      { node: warning, preventScroll: true },
      { node: frame, preventScroll: true },
    ]);
  });

  it("focuses the game when it has loaded and after Fullscreen, without scrolling the page", async () => {
    const { document, focused } = await openCitadel(1366, 700);
    const frame = document.querySelector("iframe")!;
    frame.requestFullscreen = () => Promise.resolve();
    // jsdom may have fired a load of its own while the page opened.
    focused.length = 0;

    frame.dispatchEvent(new frame.ownerDocument.defaultView!.Event("load"));
    expect(focused).toEqual([{ node: frame, preventScroll: true }]);

    [...document.querySelectorAll("button")].find((b) => b.textContent === "Fullscreen")!.click();
    await Promise.resolve();
    expect(focused).toEqual([
      { node: frame, preventScroll: true },
      { node: frame, preventScroll: true },
    ]);
  });

  it("keeps Fullscreen under the warning while the screen is large enough, and not otherwise", async () => {
    const { document, resize, screen } = await openCitadel(1366, 700);
    const fullscreen = [...document.querySelectorAll("button")].find((b) => b.textContent === "Fullscreen")!;
    expect(fullscreen.disabled).toBe(false);

    resize(1366, 630);
    expect(fullscreen.disabled).toBe(false);

    resize(1366, 700);
    screen(1366, 630);
    resize(1366, 600);
    expect(fullscreen.disabled).toBe(true);

    resize(1366, 700);
    expect(fullscreen.disabled).toBe(false);
  });

  it("loads no game on a page opened small, until the window is large enough", async () => {
    const { document, resize } = await openCitadel(412, 915);
    expect(document.querySelector("iframe")).toBeNull();
    expect(document.body.textContent).toContain(WARNING);
    expect(document.body.textContent).not.toContain("Your game is still here.");

    resize(1366, 700);
    expect(document.querySelector("iframe")?.getAttribute("src")).toBe("/citadel/");
  });
});
