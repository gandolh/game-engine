import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const UI_ROOT = join(HERE, "..");

const FIRST_CODEPOINT = 0x20;
const LAST_CODEPOINT = 0x7e;

const EXTRA_CODEPOINTS = [
  0x102, 0x103, 0x0c2, 0x0e2, 0x0ce, 0x0ee, 0x218, 0x219, 0x21a, 0x21b, 0x0d7, 0x2020, 0x2605, 0x2665, 0x2660, 0x2713,
  0x25c6, 0x2190, 0x2192, 0x0b7, 0x2014, 0x2026,
];

const KEPT_CODEPOINTS: number[] = (() => {
  const s = new Set<number>();
  for (let cp = FIRST_CODEPOINT; cp <= LAST_CODEPOINT; cp += 1) s.add(cp);
  for (const cp of EXTRA_CODEPOINTS) s.add(cp);
  return [...s].sort((a, b) => a - b);
})();
const KEPT_SET = new Set(KEPT_CODEPOINTS);

interface ParsedFont {
  /** codepoint -> row bytes (one element per row, each 0..255, MSB = leftmost of 8 columns). */
  readonly rows: ReadonlyMap<number, readonly number[]>;
}

function parseHexFont(path: string): ParsedFont {
  const text = readFileSync(path, "utf8");
  const rows = new Map<number, readonly number[]>();

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (line.length === 0) continue;

    const sep = line.indexOf(":");
    if (sep < 0) throw new Error(`${path}: malformed .hex line (no ':'): ${JSON.stringify(line)}`);

    const cp = Number.parseInt(line.slice(0, sep), 16);
    if (Number.isNaN(cp)) throw new Error(`${path}: bad codepoint field: ${JSON.stringify(line)}`);
    if (!KEPT_SET.has(cp)) continue;

    const bitmap = line.slice(sep + 1);
    if (bitmap.length === 0 || bitmap.length % 2 !== 0) {
      throw new Error(`${path}: codepoint 0x${cp.toString(16)} has a malformed bitmap: ${bitmap}`);
    }
    const byteCount = bitmap.length / 2;
    const rowBytes: number[] = [];
    for (let i = 0; i < byteCount; i += 1) {
      const byte = Number.parseInt(bitmap.slice(i * 2, i * 2 + 2), 16);
      if (Number.isNaN(byte)) throw new Error(`${path}: bad hex byte in codepoint 0x${cp.toString(16)}`);
      rowBytes.push(byte);
    }

    if (rows.has(cp)) throw new Error(`${path}: duplicate codepoint 0x${cp.toString(16)}`);
    rows.set(cp, rowBytes);
  }

  for (const cp of KEPT_CODEPOINTS) {
    if (!rows.has(cp)) throw new Error(`${path}: missing codepoint 0x${cp.toString(16)}`);
  }

  return { rows };
}

function rowsLiteral(rowBytes: readonly number[]): string {
  return `[${rowBytes.map((b) => `0x${b.toString(16).toUpperCase().padStart(2, "0")}`).join(", ")}]`;
}

function generate(opts: { hexFile: string; outFile: string; glyphWidth: number; constPrefix: string }): void {
  const hexPath = join(UI_ROOT, opts.hexFile);
  const outPath = join(UI_ROOT, opts.outFile);
  const font = parseHexFont(hexPath);

  const heights = new Set<number>();
  for (const rowBytes of font.rows.values()) heights.add(rowBytes.length);
  const [glyphHeight, ...otherHeights] = heights;
  if (glyphHeight === undefined || otherHeights.length > 0) {
    throw new Error(`${hexPath}: inconsistent glyph row counts across codepoints: ${[...heights].join(", ")}`);
  }

  const lines: string[] = [];
  lines.push("/**");
  lines.push(` * GENERATED FILE - do not hand-edit.`);
  lines.push(` *`);
  lines.push(` * Produced by \`engine/ui/tools/hex-to-glyphs.ts\` from \`engine/ui/${opts.hexFile}\`.`);
  lines.push(` * Regenerate: npx tsx engine/ui/tools/hex-to-glyphs.ts`);
  lines.push(` *`);
  lines.push(` * ${opts.glyphWidth}x${glyphHeight} pixel-font glyph cells for printable ASCII (0x20..0x7e)`);
  lines.push(` * plus Romanian diacritics (Ă ă Â â Î î Ș ș Ț ț — comma-below ș/ț),`);
  lines.push(` * from UNSCII (public domain / CC-0 — see engine/ui/vendor/LICENSE.md). Glyphs are`);
  lines.push(` * white/alpha masks: this table carries no colour, only lit/unlit bits, so it stays`);
  lines.push(` * palette-agnostic (both games tint at draw time).`);
  lines.push(" */");
  lines.push('import type { GlyphRows } from "../glyph-types";');
  lines.push("");
  lines.push(`export const ${opts.constPrefix}_WIDTH = ${opts.glyphWidth};`);
  lines.push(`export const ${opts.constPrefix}_HEIGHT = ${glyphHeight};`);
  lines.push("");
  lines.push(`export const ${opts.constPrefix}_GLYPHS: Record<string, GlyphRows> = {`);
  for (const cp of KEPT_CODEPOINTS) {
    const rowBytes = font.rows.get(cp);
    if (rowBytes === undefined) throw new Error(`${hexPath}: missing codepoint 0x${cp.toString(16)}`);
    const key = JSON.stringify(String.fromCharCode(cp));
    lines.push(`  ${key}: ${rowsLiteral(rowBytes)},`);
  }
  lines.push("};");
  lines.push("");

  writeFileSync(outPath, lines.join("\n"), "utf8");
  console.log(`wrote ${opts.outFile} (${font.rows.size} glyphs, ${opts.glyphWidth}x${glyphHeight})`);
}

generate({
  hexFile: "vendor/unscii-8.hex",
  outFile: "src/text/glyphs/unscii8.ts",
  glyphWidth: 8,
  constPrefix: "UNSCII8",
});

generate({
  hexFile: "vendor/unscii-16.hex",
  outFile: "src/text/glyphs/unscii16.ts",
  glyphWidth: 8,
  constPrefix: "UNSCII16",
});
