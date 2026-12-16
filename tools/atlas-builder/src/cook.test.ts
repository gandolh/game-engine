import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import type { AtlasConfig } from "./config";
import { buildAtlas, cursorFileName } from "./cook";

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

function fixtureGame(swatchB: readonly [number, number, number, number] = [0, 0, 255, 255]): AtlasConfig {
  const dir = mkdtempSync(join(tmpdir(), "atlas-fixture-"));
  dirs.push(dir);
  const source = join(dir, "recipes.txt");
  writeFileSync(source, "v1");
  return {
    id: "fixture",
    recipes: [
      { name: "gem/red", size: 2, pixels: ["aa", "a."] },
      { name: "gem/blue", size: 3, width: 2, pixels: ["bb", ".b", "b."] },
    ],
    sheetOf: (frame) => frame.split("/")[0] ?? "",
    sheetOrder: ["gem"],
    swatches: { ".": [0, 0, 0, 0], a: [255, 0, 0, 255], b: swatchB },
    palette: { name: "fixture-2", colors: ["#ff0000", "#0000ff"] },
    hashInputs: () => [source],
    outDir: join(dir, "atlas"),
    urlBase: "/fixture-atlas/",
  };
}

describe("buildAtlas with a game's config", () => {
  it("cooks a small fixture game into its own folder, then finds it cached", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const config = fixtureGame();
    expect(buildAtlas(config)).toEqual({ built: ["gem"], cached: [], pagesBuilt: true });

    const manifest = JSON.parse(readFileSync(join(config.outDir, "gem.json"), "utf8")) as {
      imageUrl: string;
      width: number;
      height: number;
      frames: Record<string, { x: number; y: number; w: number; h: number }>;
    };
    expect(manifest.imageUrl).toBe("/fixture-atlas/gem.png");
    expect([manifest.width, manifest.height]).toEqual([128, 8]);
    expect(manifest.frames).toEqual({ "gem/red": { x: 1, y: 1, w: 2, h: 2 }, "gem/blue": { x: 4, y: 1, w: 2, h: 3 } });
    const index = JSON.parse(readFileSync(join(config.outDir, "index.json"), "utf8")) as unknown;
    expect(index).toMatchObject({
      sheets: [{ id: "gem", imageUrl: "/fixture-atlas/gem.png", manifestUrl: "/fixture-atlas/gem.json" }],
      pages: [{ id: "page-0", imageUrl: "/fixture-atlas/page-0.png", width: 128, height: 8 }],
      placements: { gem: { page: "page-0", x: 0, y: 0 } },
    });
    const page = PNG.sync.read(readFileSync(join(config.outDir, "page-0.png")));
    expect(page.data.equals(PNG.sync.read(readFileSync(join(config.outDir, "gem.png"))).data)).toBe(true);

    const png = PNG.sync.read(readFileSync(join(config.outDir, "gem.png")));
    const at = (x: number, y: number) => [...png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 4)];
    expect(at(1, 1)).toEqual([255, 0, 0, 255]);
    expect(at(2, 2)).toEqual([0, 0, 0, 0]);
    expect(at(5, 2)).toEqual([0, 0, 255, 255]);

    expect(buildAtlas(config)).toEqual({ built: [], cached: ["gem"], pagesBuilt: false });
    expect(buildAtlas({ ...config, urlBase: "/elsewhere/" }).built).toEqual(["gem"]);
    expect(buildAtlas(config).built).toEqual(["gem"]);
    writeFileSync(config.hashInputs("gem", config.recipes)[0] ?? "", "v2");
    expect(buildAtlas(config).built).toEqual(["gem"]);
  });

  it("fails the cook on a swatch outside the game's palette, naming the recipe and the character", () => {
    const config = fixtureGame([1, 2, 3, 255]);
    expect(() => buildAtlas(config)).toThrow(/recipe "gem\/blue": character "b" is #010203, not in fixture-2/);
  });

  it("fails the cook on a character with no swatch", () => {
    const config = fixtureGame();
    const broken: AtlasConfig = { ...config, recipes: [{ name: "gem/odd", size: 1, pixels: ["z"] }] };
    expect(() => buildAtlas(broken)).toThrow(/recipe "gem\/odd": character "z" has no swatch/);
  });

  it("refuses an animation that names a frame the set lacks", () => {
    const config: AtlasConfig = {
      ...fixtureGame(),
      animations: [{ name: "blink", frames: ["gem/red", "gem/green"], frameDurationMs: 100, mode: "loop" }],
    };
    expect(() => buildAtlas(config)).toThrow(/animation "blink": frame "gem\/green" is not in the set/);
  });

  it("writes declared animations into the manifest, and cooks again when they change", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const blink = {
      name: "blink",
      frames: ["gem/red", "gem/blue"],
      frameDurationMs: [100, 200],
      mode: "loop",
    } as const;
    const config: AtlasConfig = { ...fixtureGame(), animations: [blink] };
    expect(buildAtlas(config).built).toEqual(["gem"]);
    const read = () => JSON.parse(readFileSync(join(config.outDir, "gem.json"), "utf8")) as { animations?: unknown };
    expect(read().animations).toEqual([blink]);
    expect(buildAtlas(config).cached).toEqual(["gem"]);
    expect(buildAtlas({ ...config, animations: [{ ...blink, mode: "once" }] }).built).toEqual(["gem"]);
  });

  it("cooks a cursor per chosen frame at the given scale, nearest-neighbour, beside the sheet", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const base = fixtureGame();
    const cursorDir = join(base.outDir, "..", "cursors");
    const config: AtlasConfig = {
      ...base,
      cursors: { outDir: cursorDir, scale: 2, include: (frame) => frame === "gem/red" },
    };
    expect(buildAtlas(config).built).toEqual(["gem"]);
    expect(readdirSync(cursorDir)).toEqual(["gem-red.png"]);
    const png = PNG.sync.read(readFileSync(join(cursorDir, "gem-red.png")));
    expect([png.width, png.height]).toEqual([4, 4]);
    const at = (x: number, y: number) => [...png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 4)];
    for (const [x, y] of [
      [0, 0],
      [3, 1],
      [1, 3],
    ] as const)
      expect(at(x, y)).toEqual([255, 0, 0, 255]);
    for (const [x, y] of [
      [2, 2],
      [3, 3],
    ] as const)
      expect(at(x, y)).toEqual([0, 0, 0, 0]);

    expect(buildAtlas(config).cached).toEqual(["gem"]);
    rmSync(join(cursorDir, "gem-red.png"));
    expect(buildAtlas(config).built).toEqual(["gem"]);
    expect(existsSync(join(cursorDir, "gem-red.png"))).toBe(true);
  });

  it("removes a cursor whose frame is no longer chosen, and leaves the sheet's files as they were", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const base = fixtureGame();
    const cursorDir = join(base.outDir, "..", "cursors");
    const both: AtlasConfig = { ...base, cursors: { outDir: cursorDir, scale: 2, include: () => true } };
    buildAtlas(both);
    expect(readdirSync(cursorDir).sort()).toEqual(["gem-blue.png", "gem-red.png"]);
    const sheet = readFileSync(join(base.outDir, "gem.png"));
    const manifest = readFileSync(join(base.outDir, "gem.json"));

    buildAtlas({ ...both, cursors: { outDir: cursorDir, scale: 2, include: (frame) => frame === "gem/blue" } });
    expect(readdirSync(cursorDir)).toEqual(["gem-blue.png"]);
    expect(readFileSync(join(base.outDir, "gem.png")).equals(sheet)).toBe(true);
    expect(readFileSync(join(base.outDir, "gem.json")).equals(manifest)).toBe(true);
  });

  it("names a cursor file after its frame, each slash a dash", () => {
    expect(cursorFileName("tool/hoe")).toBe("tool-hoe.png");
    expect(cursorFileName("crop/winter-squash/seed")).toBe("crop-winter-squash-seed.png");
  });

  it("leaves the manifest without an animations field when the set declares none", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const config = fixtureGame();
    buildAtlas(config);
    expect(JSON.parse(readFileSync(join(config.outDir, "gem.json"), "utf8"))).not.toHaveProperty("animations");
  });
});
