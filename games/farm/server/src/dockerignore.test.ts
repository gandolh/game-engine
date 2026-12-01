import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..", "..", "..");
const IGNORE = readFileSync(join(REPO_ROOT, ".dockerignore"), "utf8");
const DOCKERFILE = readFileSync(join(REPO_ROOT, "infrastructure", "Dockerfile"), "utf8");

function patterns(): string[] {
  return IGNORE.split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"));
}

function toRegExp(pat: string): RegExp {
  let out = "^";
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i]!;
    if (c === "*") {
      if (pat[i + 1] === "*") {
        if (pat[i + 2] === "/") {
          out += "(?:[^/]+/)*";
          i += 2;
        } else {
          out += ".*";
          i += 1;
        }
      } else {
        out += "[^/]*";
      }
    } else if (c === "?") {
      out += "[^/]";
    } else {
      out += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(out + "(?:/.*)?$");
}

function isExcluded(path: string): boolean {
  let excluded = false;
  for (const raw of patterns()) {
    const negate = raw.startsWith("!");
    const pat = negate ? raw.slice(1) : raw;
    if (toRegExp(pat).test(path)) excluded = !negate;
  }
  return excluded;
}

describe("the .dockerignore matcher itself behaves (so the assertions below mean something)", () => {
  it("still excludes what it is supposed to exclude", () => {
    expect(isExcluded("node_modules")).toBe(true);
    expect(isExcluded("games/farm/client/node_modules/x.js")).toBe(true);
    expect(isExcluded("engine/core/dist/index.js")).toBe(true);
    expect(isExcluded("README.md")).toBe(true);
    expect(isExcluded(".env")).toBe(true);
  });

  it("does not exclude ordinary source", () => {
    expect(isExcluded("games/farm/server/src/index.ts")).toBe(false);
    expect(isExcluded("engine/core/src/index.ts")).toBe(false);
    expect(isExcluded("package.json")).toBe(false);
  });
});

describe("the wasm the sim server reads survives the build context (audit-40)", () => {
  const REQUIRED = "engine/wasm-modules/dist/pathfinding.wasm";

  it("the artifact exists and is tracked in the first place", () => {
    expect(existsSync(join(REPO_ROOT, REQUIRED))).toBe(true);
  });

  it("is NOT excluded from the Docker build context", () => {
    expect(
      isExcluded(REQUIRED),
      `${REQUIRED} is excluded by .dockerignore. The container will start, warn once, and then ` +
        `serve a sim with no TravelSystem — farmers never move and it looks dormant, not broken.`,
    ).toBe(false);
  });

  it("neither is the directory itself", () => {
    expect(isExcluded("engine/wasm-modules/dist")).toBe(false);
  });

  it("covers the sibling kernels too, not just the pathfinder", () => {
    for (const f of ["noise.wasm", "rng.wasm", "floodfill.wasm", "manifest.json"]) {
      expect(isExcluded(`engine/wasm-modules/dist/${f}`), f).toBe(false);
    }
  });

  it("every OTHER dist/ is still excluded — the negation is scoped, not a blanket un-ignore", () => {
    for (const d of [
      "engine/core/dist/index.js",
      "engine/ui/dist/index.js",
      "docs/dist/index.html",
      "games/farm/server/dist/index.mjs",
    ]) {
      expect(isExcluded(d), d).toBe(true);
    }
  });
});

describe("the Dockerfile's claim is enforced, not merely asserted", () => {
  it("fails the build if the artifact is missing from the context", () => {
    expect(DOCKERFILE).toMatch(/RUN test -f engine\/wasm-modules\/dist\/pathfinding\.wasm/);
  });

  it("the check runs in the stage that actually ships the artifacts", () => {
    const prod = DOCKERFILE.slice(DOCKERFILE.indexOf("AS prod"));
    const copy = prod.indexOf("COPY engine/wasm-modules/dist ./engine/wasm-modules/dist");
    const check = prod.indexOf("RUN test -f engine/wasm-modules/dist/pathfinding.wasm");
    expect(copy).toBeGreaterThanOrEqual(0);
    expect(check).toBeGreaterThan(copy);
  });
});

describe("the runtime stage runs built JavaScript with node, nothing else", () => {
  const prod = DOCKERFILE.slice(DOCKERFILE.indexOf("AS prod"));
  const instructions = prod
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"));

  it("starts node directly on the bundle", () => {
    expect(instructions).toContain('CMD ["node", "games/farm/server/dist/index.mjs"]');
  });

  it("ships neither npm scripts nor tsx", () => {
    for (const line of instructions) {
      expect(line, line).not.toMatch(/\bnpm\b|\btsx\b|node_modules/);
    }
  });

  it("the bundle sits at the same depth as src/, so the server's relative wasm path still resolves", () => {
    expect(instructions).toContain("COPY --from=build /app/games/farm/server/dist ./games/farm/server/dist");
  });
});
