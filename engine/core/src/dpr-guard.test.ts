import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(HERE, "..", "..", "..");

const SCAN_ROOTS = ["engine", "games"];
const SKIP_DIRS = new Set(["node_modules", "dist", "build", ".git", ".turbo"]);
const SOURCE_EXT = /\.tsx?$/;

const ALLOWED_PRODUCTION_FILE = join("engine", "core", "src", "render", "dpr.ts");
const IS_TEST_FILE = /\.test\.tsx?$/;

const ALLOWED_RAW_READS = new Set<string>([join("engine", "core", "src", "debug", "frame-profile.ts")]);

const COMMENT_LINE = /^(\/\/|\/\*\*|\*\/?)/;

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (SOURCE_EXT.test(name)) out.push(full);
  }
}

describe("devicePixelRatio has exactly one production reader (sweep-06)", () => {
  it("every devicePixelRatio occurrence is either the engine helper, an allowed raw read, or a test that stubs it", () => {
    const files: string[] = [];
    for (const root of SCAN_ROOTS) walk(join(REPO_ROOT, root), files);

    const offenders: string[] = [];
    for (const file of files) {
      const relNative = relative(REPO_ROOT, file);
      if (relNative === ALLOWED_PRODUCTION_FILE) continue;
      if (ALLOWED_RAW_READS.has(relNative)) continue;
      if (IS_TEST_FILE.test(file)) continue;

      const lines = readFileSync(file, "utf-8").split("\n");
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.includes("devicePixelRatio")) continue;
        if (COMMENT_LINE.test(trimmed)) continue;
        offenders.push(`${relNative.split(sep).join("/")}: ${trimmed}`);
      }
    }

    expect(
      offenders,
      "devicePixelRatio must only be read by effectiveDpr() in " +
        `${ALLOWED_PRODUCTION_FILE.split(sep).join("/")} — every other production ` +
        "site should call effectiveDpr() (from @engine/core/render) instead of " +
        `re-deriving it:\n${offenders.join("\n")}`,
    ).toEqual([]);
  });
});
