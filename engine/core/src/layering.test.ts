import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(HERE, "..", "..", "..");

const GAMES = ["farm", "citadel", "hollow", "mathquest"] as const;
type Game = (typeof GAMES)[number];

const SCOPES: ReadonlyArray<{ root: string; game: Game | null; allow?: RegExp }> = [
  { root: "engine", game: null },
  { root: "tools/image-patches", game: null },
  { root: "portal", game: null },
  { root: "games/farm", game: "farm" },
  { root: "tools/run-sim", game: "farm" },
  { root: "tools/world-preview", game: "farm" },
  {
    root: "tools/atlas-builder",
    game: "farm",
    allow: /(?:from\s+|import\(\s*)["']@(?:farm|citadel|hollow|mathquest)\/atlas-recipes(?:\/[^"']*)?["']/,
  },
  { root: "tools/recipe-export", game: null },
  { root: "tools/recipe-import", game: null },
  { root: "games/citadel", game: "citadel" },
  { root: "tools/citadel-sim", game: "citadel" },
  { root: "games/hollow", game: "hollow" },
  { root: "tools/hollow-sim", game: "hollow" },
  { root: "games/mathquest", game: "mathquest" },
];

const SKIP_DIRS = new Set(["node_modules", "dist", "build", ".git", ".turbo"]);
const SOURCE_EXT = /\.(ts|tsx|js|mjs|cjs)$/;
const SELF = "engine/core/src/layering.test.ts";

function forbiddenImport(scopes: readonly string[]): RegExp {
  const alt = scopes.join("|");
  return new RegExp(`(?:from\\s+|import\\(\\s*)["']@(?:${alt})/`);
}

const SPECIFIER_RE = /(?:from\s+|import\(\s*|require\(\s*)["']([^"']+)["']/g;

function scopeOfPath(rel: string): { root: string; game: Game | null } | undefined {
  let best: { root: string; game: Game | null } | undefined;
  for (const s of SCOPES) {
    if ((rel === s.root || rel.startsWith(`${s.root}/`)) && (best === undefined || s.root.length > best.root.length)) {
      best = s;
    }
  }
  return best;
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full, { throwIfNoEntry: false });
    if (!st) continue;
    if (st.isDirectory()) walk(full, out);
    else if (SOURCE_EXT.test(name)) out.push(full);
  }
}

describe("layering — the engine imports no game, and no game imports another game", () => {
  const scanned: string[] = [];
  const violations: string[] = [];

  for (const { root, game, allow } of SCOPES) {
    const abs = join(REPO_ROOT, root);
    if (statSync(abs, { throwIfNoEntry: false })?.isDirectory() !== true) continue;

    const forbidden = GAMES.filter((g) => g !== game);
    const pattern = forbiddenImport(forbidden);
    const files: string[] = [];
    walk(abs, files);

    for (const file of files) {
      const rel = relative(REPO_ROOT, file).split(sep).join("/");
      if (rel === SELF) continue;
      scanned.push(rel);
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          const owner = game ?? "the engine";
          if (pattern.test(line) && !(allow?.test(line) ?? false)) {
            violations.push(`${rel}:${i + 1} (${owner} may not import @${forbidden.join("/@")}) ${line.trim()}`);
          }
          for (const m of line.matchAll(SPECIFIER_RE)) {
            const spec = m[1]!;
            if (!spec.startsWith(".")) continue;
            const targetRel = relative(REPO_ROOT, resolve(dirname(file), spec))
              .split(sep)
              .join("/");
            if (targetRel.startsWith("..")) continue;
            const target = scopeOfPath(targetRel);
            if (target === undefined) continue;
            if (target.game === game) continue;
            if (target.game === null) continue;
            violations.push(
              `${rel}:${i + 1} (${owner} may not reach into @${target.game} by RELATIVE path) ${line.trim()}`,
            );
          }
        });
    }
  }

  it("scans every declared scope, and every declared scope is non-empty", () => {
    expect(scanned.length).toBeGreaterThan(500);
    for (const { root } of SCOPES) {
      expect(
        scanned.some((f) => f.startsWith(`${root}/`)),
        `scope "${root}" scanned no files`,
      ).toBe(true);
    }
  });

  it("every workspace on disk is classified in SCOPES", () => {
    const declared = new Set(SCOPES.map((s) => s.root));
    const missing: string[] = [];

    const dirsIn = (rel: string): string[] => {
      const abs = join(REPO_ROOT, rel);
      if (statSync(abs, { throwIfNoEntry: false })?.isDirectory() !== true) return [];
      return readdirSync(abs).filter(
        (n) => !SKIP_DIRS.has(n) && statSync(join(abs, n), { throwIfNoEntry: false })?.isDirectory() === true,
      );
    };

    for (const game of dirsIn("games")) {
      if (!declared.has(`games/${game}`)) {
        missing.push(
          `games/${game} — add { root: "games/${game}", game: "${game}" } to SCOPES, and "${game}" to GAMES`,
        );
      }
    }
    for (const tool of dirsIn("tools")) {
      if (!declared.has(`tools/${tool}`)) {
        missing.push(
          `tools/${tool} — add { root: "tools/${tool}", game: <the game it drives, per its package.json> } to SCOPES`,
        );
      }
    }
    if (!declared.has("engine")) missing.push('engine — add { root: "engine", game: null } to SCOPES');
    if (
      statSync(join(REPO_ROOT, "portal"), { throwIfNoEntry: false })?.isDirectory() === true &&
      !declared.has("portal")
    ) {
      missing.push('portal — add { root: "portal", game: null } to SCOPES');
    }

    expect(
      missing,
      missing.length
        ? `\nUnclassified workspace(s) — the layering guard is NOT scanning them:\n  ${missing.join("\n  ")}\n`
        : "",
    ).toEqual([]);
  });

  it("every game directory on disk is a member of GAMES", () => {
    const abs = join(REPO_ROOT, "games");
    const onDisk = readdirSync(abs).filter(
      (n) => !SKIP_DIRS.has(n) && statSync(join(abs, n), { throwIfNoEntry: false })?.isDirectory() === true,
    );
    expect([...onDisk].sort()).toEqual([...GAMES].sort());
  });

  it("has no cross-scope imports", () => {
    expect(
      violations,
      violations.length ? `\nDependency-rule violations:\n  ${violations.join("\n  ")}\n` : "",
    ).toEqual([]);
  });
});
