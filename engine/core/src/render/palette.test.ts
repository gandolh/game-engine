import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EDG32,
  EDG32_SET,
  EDG,
  isEdg32,
  nearestEdg32,
  normalizeHex,
  APOLLO,
  APOLLO_SET,
  RESURRECT64,
  RESURRECT64_SET,
  nearestSwatch,
} from "./palette";

// exported data from ./palette (imported above), like EDG32 already was —
const nearestApollo = (hex: string): string => nearestSwatch(hex, APOLLO);
const nearestResurrect64 = (hex: string): string => nearestSwatch(hex, RESURRECT64);

const HERE = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(HERE, "..", "..", "..", "..");

const SKIP_DIRS = new Set(["node_modules", "dist", "build", ".git"]);
const SOURCE_EXT = /\.(ts|js|mjs|cjs|html|css)$/;
const SKIP_FILE = /\.(test|spec)\.(ts|js)$/;

const ALLOWLIST_FILES: Record<string, string> = {};

const HEX_RE = /#[0-9a-fA-F]{6}(?![0-9a-zA-Z_])|#[0-9a-fA-F]{3}(?![0-9a-zA-Z_])/g;

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (SOURCE_EXT.test(name) && !SKIP_FILE.test(name)) out.push(full);
  }
}

describe("EDG32 palette is the single source of truth", () => {
  it("has exactly 32 unique colors in canonical order", () => {
    expect(EDG32).toHaveLength(32);
    expect(new Set(EDG32).size).toBe(32);
  });

  it("every named EDG color is one of the 32 swatches", () => {
    for (const [name, hex] of Object.entries(EDG)) {
      expect(EDG32_SET.has(hex), `EDG.${name} (${hex}) not in EDG32`).toBe(true);
    }
  });

  it("isEdg32 / nearestEdg32 behave", () => {
    expect(isEdg32("#63c74d")).toBe(true);
    expect(isEdg32("#63C74D")).toBe(true);
    expect(isEdg32("#123456")).toBe(false);
    expect(nearestEdg32("#63c64c")).toBe("#63c74d");
  });
});

describe("Apollo scan list (Citadel + Hollow scope)", () => {
  it("has exactly 46 unique colors", () => {
    expect(APOLLO).toHaveLength(46);
    expect(new Set(APOLLO).size).toBe(46);
  });

  it("nearestApollo behaves", () => {
    expect(nearestApollo("#75a743")).toBe("#75a743");
    expect(nearestApollo("#75A743")).toBe("#75a743");
    expect(nearestApollo("#74a642")).toBe("#75a743");
  });
});

describe("Resurrect-64 scan list (MateQuest scope)", () => {
  it("has exactly 64 unique colors", () => {
    expect(RESURRECT64).toHaveLength(64);
    expect(new Set(RESURRECT64).size).toBe(64);
  });

  it("nearestResurrect64 behaves", () => {
    expect(nearestResurrect64("#91db69")).toBe("#91db69");
    expect(nearestResurrect64("#91DB69")).toBe("#91db69");
    expect(nearestResurrect64("#90da68")).toBe("#91db69");
  });
});

describe("no source file uses an off-palette color literal", () => {
  const files: string[] = [];
  walk(join(REPO_ROOT, "engine"), files);
  walk(join(REPO_ROOT, "games"), files);
  walk(join(REPO_ROOT, "tools"), files);
  walk(join(REPO_ROOT, "portal"), files);

  const PALETTE_SOURCE_REL = "engine/core/src/render/palette.ts";
  type Scope = "citadel" | "hollow" | "mathquest" | "paletteSource" | "default";
  const scopeOf = (rel: string): Scope => {
    if (rel === PALETTE_SOURCE_REL) return "paletteSource";
    if (rel.startsWith("games/citadel/")) return "citadel";
    if (rel.startsWith("games/hollow/")) return "hollow";
    if (rel.startsWith("games/mathquest/")) return "mathquest";
    return "default";
  };

  const ALL_NAMED_SWATCHES: ReadonlySet<string> = new Set([...EDG32_SET, ...APOLLO_SET, ...RESURRECT64_SET]);

  const violations: string[] = [];
  for (const file of files) {
    const rel = relative(REPO_ROOT, file).split(sep).join("/");
    if (ALLOWLIST_FILES[rel]) continue;
    const scope = scopeOf(rel);
    const usesApollo = scope === "citadel" || scope === "hollow";
    const usesResurrect = scope === "mathquest";
    const allowed =
      scope === "paletteSource"
        ? ALL_NAMED_SWATCHES
        : usesApollo
          ? APOLLO_SET
          : usesResurrect
            ? RESURRECT64_SET
            : EDG32_SET;
    const palName =
      scope === "citadel"
        ? "Apollo (Citadel)"
        : scope === "hollow"
          ? "Apollo (Hollow)"
          : scope === "mathquest"
            ? "Resurrect-64 (MateQuest)"
            : scope === "paletteSource"
              ? "EDG32/Apollo/Resurrect-64 (canonical source)"
              : "EDG32";
    const text = readFileSync(file, "utf8");
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      const matches = line.match(HEX_RE);
      if (!matches) return;
      for (const m of matches) {
        if (!allowed.has(normalizeHex(m))) {
          const nearest = usesApollo ? nearestApollo(m) : usesResurrect ? nearestResurrect64(m) : nearestEdg32(m);
          violations.push(`${rel}:${i + 1}  ${m.toLowerCase()}  →  expected ${palName}, nearest ${nearest}`);
        }
      }
    });
  }

  it("scans a non-trivial number of source files", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it("actually reaches the HTML and CSS files, not just the TypeScript", () => {
    const html = files.filter((f) => f.endsWith(".html"));
    const css = files.filter((f) => f.endsWith(".css"));
    expect(html.length, "no .html files scanned — the widened scan is not reaching them").toBeGreaterThan(0);
    expect(css.length, "no .css files scanned — the widened scan is not reaching them").toBeGreaterThan(0);
    expect(html.length).toBeGreaterThanOrEqual(4);
  });

  it("HEX_RE handles CSS shapes: #fff shorthand matches, an id selector does not", () => {
    const hits = (src: string): string[] => [...(src.match(HEX_RE) ?? [])];
    expect(hits("color: #fff;")).toEqual(["#fff"]);
    expect(hits("color: #ffffff;")).toEqual(["#ffffff"]);
    expect(hits("#app { margin: 0 }")).toEqual([]);
    expect(hits("#root, #app-shell { }")).toEqual([]);
    expect(hits("#abc { }")).toEqual(["#abc"]);
    expect(hits("#define MAX_MATERIALS 256")).toEqual([]);
  });

  it("per-scope palette selection applies to .html and .css paths, not just .ts", () => {
    const scoped = (rel: string): Scope => scopeOf(rel);
    expect(scoped("games/citadel/client/src/style.css")).toBe("citadel");
    expect(scoped("games/citadel/client/index.html")).toBe("citadel");
    expect(scoped("games/hollow/client/src/style.css")).toBe("hollow");
    expect(scoped("games/hollow/client/index.html")).toBe("hollow");
    expect(scoped("games/mathquest/client/src/style.css")).toBe("mathquest");
    expect(scoped("games/mathquest/client/index.html")).toBe("mathquest");
    expect(scoped("games/farm/client/index.html")).toBe("default");
    expect(scoped("engine/core/src/render/palette.ts")).toBe("paletteSource");
  });

  it("the allowlist is still empty", () => {
    expect(Object.keys(ALLOWLIST_FILES)).toEqual([]);
  });

  it("atlas-builder SWATCH RGB tuples are all EDG32 colors", () => {
    const recipes = join(REPO_ROOT, "games", "farm", "atlas-recipes", "src", "palette.ts");
    const text = readFileSync(recipes, "utf8");
    const rowRe = /^\s*[A-Za-z.]:\s*\[\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)\s*\]/gm;
    const toHex = (r: number, g: number, b: number) =>
      "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
    const bad: string[] = [];
    let m: RegExpExecArray | null;
    let count = 0;
    while ((m = rowRe.exec(text))) {
      const [, r, g, b, a] = m.map(Number);
      if (a === 0) continue;
      count++;
      const hex = toHex(r!, g!, b!);
      if (!EDG32_SET.has(hex)) bad.push(`${hex} (rgb ${r},${g},${b}) → nearest ${nearestEdg32(hex)}`);
    }
    expect(count).toBeGreaterThan(10);
    expect(bad, bad.length ? `Off-palette SWATCH colors:\n  ${bad.join("\n  ")}` : "").toEqual([]);
  });

  it("finds zero off-palette hex literals", () => {
    expect(
      violations,
      violations.length
        ? `\nOff-palette colors found — replace with the role constant for that file's ` +
            `palette (EDG.* from engine/core/src/render/palette.ts, CITADEL_PAL.* from ` +
            `games/citadel/client/src/render/citadel-palette.ts for games/citadel/, ` +
            `HOLLOW_PAL.* from games/hollow/client/src/render/hollow-palette.ts for games/hollow/, or ` +
            `MATE_PAL.* from games/mathquest/client/src/render/mate-palette.ts for games/mathquest/):` +
            `\n  ${violations.join("\n  ")}\n`
        : "",
    ).toEqual([]);
  });
});
