/**
 * Brief 33's sheets: every recipe in scope at 4x, one sheet per batch, numbered as in `inventory.md`. Run from the
 * repo root:
 *
 *   node_modules/.bin/tsx corpus/verify/2026-11-29-farm-pixel-draw/sheet.ts before
 *
 * It draws the recipe files as they are now into `sheets/<label>-<batch>.png`, so `before` is taken before any
 * import and `after` once a batch is in. With `compare` it puts `sheets/before-<batch>.png` beside
 * `sheets/after-<batch>.png` in `sheets/compare-<batch>.png`. Each cell is the drawing on a light checker, the
 * recipe's own frame outlined, its number under it.
 *
 * With `world <label>` it copies the repo root's `world-preview.png`, which `npm run preview` writes at 2x with
 * nearest sampling, into `sheets/<label>-world.png` at 1x: the same pixels at a quarter of the file size.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { colorOf } from "@farm/atlas-recipes";
import { UNSCII8_GLYPHS, UNSCII8_HEIGHT, UNSCII8_WIDTH } from "../../../engine/ui/src/text/glyphs/unscii8";
import { BATCHES, ENTRIES, type Entry } from "./inventory";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "sheets");
const SCALE = 4;
const PAD = 6;
const LABEL = UNSCII8_HEIGHT + 4;
const MAX_WIDTH = 1200;

type Rgba = readonly [number, number, number, number];
const PAGE: Rgba = [40, 40, 48, 255];
const CHECK_A: Rgba = [214, 214, 214, 255];
const CHECK_B: Rgba = [190, 190, 190, 255];
const FRAME: Rgba = [120, 120, 132, 255];
const INK: Rgba = [235, 235, 235, 255];

function fill(png: PNG, c: Rgba): void {
  for (let i = 0; i < png.width * png.height; i++) png.data.set(c, i * 4);
}

function put(png: PNG, x: number, y: number, c: Rgba): void {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height || c[3] === 0) return;
  png.data.set(c, (y * png.width + x) * 4);
}

function text(png: PNG, x: number, y: number, s: string): void {
  [...s].forEach((ch, i) => {
    const rows = UNSCII8_GLYPHS[ch];
    if (rows === undefined) return;
    rows.forEach((bits, gy) => {
      for (let gx = 0; gx < UNSCII8_WIDTH; gx++) {
        if (bits & (1 << (UNSCII8_WIDTH - 1 - gx))) put(png, x + i * UNSCII8_WIDTH + gx, y + gy, INK);
      }
    });
  });
}

/** One recipe at 4x on a checker, inside a one-pixel outline of its frame. */
function drawEntry(png: PNG, x: number, y: number, e: Entry): void {
  const w = e.width * SCALE;
  const h = e.height * SCALE;
  for (let px = -1; px <= w; px++) {
    put(png, x + px, y - 1, FRAME);
    put(png, x + px, y + h, FRAME);
  }
  for (let py = -1; py <= h; py++) {
    put(png, x - 1, y + py, FRAME);
    put(png, x + w, y + py, FRAME);
  }
  for (let ry = 0; ry < e.height; ry++) {
    const row = e.recipe.pixels[ry] ?? "";
    for (let rx = 0; rx < e.width; rx++) {
      const ch = row[rx] ?? ".";
      const c: Rgba = ch === "." ? (((rx >> 1) + (ry >> 1)) % 2 === 0 ? CHECK_A : CHECK_B) : colorOf(ch);
      for (let sy = 0; sy < SCALE; sy++)
        for (let sx = 0; sx < SCALE; sx++) put(png, x + rx * SCALE + sx, y + ry * SCALE + sy, c);
    }
  }
}

interface Placed {
  e: Entry;
  x: number;
  y: number;
}

/** Left to right in inventory order, wrapping at MAX_WIDTH; a row is as tall as its tallest cell. */
function layout(entries: readonly Entry[]): { placed: Placed[]; width: number; height: number } {
  const placed: Placed[] = [];
  let x = PAD,
    y = PAD,
    rowH = 0,
    width = 0;
  for (const e of entries) {
    const cw = Math.max(e.width * SCALE, String(e.no).length * UNSCII8_WIDTH) + PAD + 2;
    const ch = e.height * SCALE + LABEL + PAD + 2;
    if (x + cw > MAX_WIDTH && x > PAD) {
      x = PAD;
      y += rowH;
      rowH = 0;
    }
    placed.push({ e, x: x + 1, y: y + 1 });
    x += cw;
    rowH = Math.max(rowH, ch);
    width = Math.max(width, x);
  }
  return { placed, width: width + PAD, height: y + rowH + PAD };
}

function sheet(label: string): void {
  mkdirSync(OUT, { recursive: true });
  for (const batch of BATCHES) {
    const { placed, width, height } = layout(ENTRIES.filter((e) => e.batch === batch.id));
    const png = new PNG({ width, height });
    fill(png, PAGE);
    for (const { e, x, y } of placed) {
      drawEntry(png, x, y, e);
      text(png, x, y + e.height * SCALE + 3, String(e.no));
    }
    const file = join(OUT, `${label}-${batch.id}-${batch.slug}.png`);
    writeFileSync(file, PNG.sync.write(png));
    console.log(`${file.slice(HERE.length + 1)}: ${placed.length} recipes, ${width}x${height}`);
  }
}

/** Before on the left, after on the right, with a gap. */
function compare(): void {
  for (const batch of BATCHES) {
    const name = (label: string): string => join(OUT, `${label}-${batch.id}-${batch.slug}.png`);
    if (!existsSync(name("before")) || !existsSync(name("after"))) continue;
    const a = PNG.sync.read(readFileSync(name("before")));
    const b = PNG.sync.read(readFileSync(name("after")));
    const gap = 24;
    const out = new PNG({ width: a.width + gap + b.width, height: Math.max(a.height, b.height) });
    fill(out, PAGE);
    PNG.bitblt(a, out, 0, 0, a.width, a.height, 0, 0);
    PNG.bitblt(b, out, 0, 0, b.width, b.height, a.width + gap, 0);
    writeFileSync(name("compare"), PNG.sync.write(out));
    console.log(`${name("compare").slice(HERE.length + 1)}: ${out.width}x${out.height}`);
  }
}

/** Every second pixel of every second row: the preview is a nearest-neighbour 2x, so nothing is lost. */
function world(label: string): void {
  const src = PNG.sync.read(readFileSync(join(HERE, "../../../world-preview.png")));
  const out = new PNG({ width: src.width / 2, height: src.height / 2 });
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const o = (y * 2 * src.width + x * 2) * 4;
      out.data.set(src.data.subarray(o, o + 4), (y * out.width + x) * 4);
    }
  }
  mkdirSync(OUT, { recursive: true });
  const file = join(OUT, `${label}-world.png`);
  writeFileSync(file, PNG.sync.write(out, { deflateLevel: 9, filterType: -1 }));
  console.log(`${file.slice(HERE.length + 1)}: ${out.width}x${out.height}`);
}

const arg = process.argv[2];
const label = process.argv[3];
if (arg === "world" && (label === "before" || label === "after" || /^after-\d$/.test(label ?? ""))) world(label ?? "");
else if (arg === "compare") compare();
else if (arg === "before" || arg === "after") sheet(arg);
else {
  console.error("usage: sheet.ts before | after | compare | world <before | after | after-N>");
  process.exit(1);
}
