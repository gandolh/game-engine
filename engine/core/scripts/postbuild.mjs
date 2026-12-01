import { readdirSync, statSync, readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname, relative, posix } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = join(here, "..");
const srcDir = join(pkgRoot, "src");
const distDir = join(pkgRoot, "dist");

if (!existsSync(distDir)) {
  console.error("[postbuild] dist/ not found — did `tsc -p tsconfig.build.json` run?");
  process.exit(1);
}

function walk(dir, pred, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, pred, out);
    else if (pred(name)) out.push(full);
  }
  return out;
}

const codeFiles = walk(distDir, (n) => n.endsWith(".js") || n.endsWith(".d.ts"));
const SPEC_RE = /((?:\bfrom|\bimport)\s*\(?\s*["'])(\.[^"']*)(["'])/g;

const unresolved = new Set();
let rewrites = 0;

for (const file of codeFiles) {
  const fileDir = dirname(file);
  let changed = false;
  const next = readFileSync(file, "utf8").replace(SPEC_RE, (m, pre, spec, post) => {
    if (spec.endsWith(".js") || spec.includes("?")) return m;
    const abs = join(fileDir, spec);
    if (existsSync(abs + ".js")) {
      changed = true;
      rewrites++;
      return `${pre}${spec}.js${post}`;
    }
    if (existsSync(join(abs, "index.js"))) {
      changed = true;
      rewrites++;
      return `${pre}${spec}/index.js${post}`;
    }
    unresolved.add(`${posix.normalize(relative(distDir, file).split("\\").join("/"))} -> ${spec}`);
    return m;
  });
  if (changed) writeFileSync(file, next);
}

let assets = 0;
for (const shader of walk(srcDir, (n) => n.endsWith(".glsl"))) {
  const dest = join(distDir, relative(srcDir, shader));
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(shader, dest);
  assets++;
}

console.log(
  `[postbuild] rewrote ${rewrites} relative specifiers across ${codeFiles.length} files; copied ${assets} shader asset(s).`,
);
if (unresolved.size > 0) {
  console.log(
    `[postbuild] left ${unresolved.size} non-resolvable specifier(s) untouched (bundler-only assets, expected):`,
  );
  for (const u of unresolved) console.log(`  - ${u}`);
}
