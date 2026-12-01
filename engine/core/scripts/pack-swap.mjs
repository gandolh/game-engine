import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pkgPath = join(here, "..", "package.json");
const backupPath = join(here, "..", ".package.json.dev");

const mode = process.argv[2];

function read(path) {
  return readFileSync(path, "utf8");
}
function writeJson(path, obj) {
  writeFileSync(path, JSON.stringify(obj, null, 2) + "\n");
}

if (mode === "--clean-dist") {
  const distPath = join(here, "..", "dist");
  if (existsSync(distPath)) {
    rmSync(distPath, { recursive: true, force: true });
    console.log("[pack-swap] cleared dist/ before build.");
  }
} else if (mode === "--to-dist") {
  if (existsSync(backupPath)) {
    writeFileSync(pkgPath, read(backupPath));
  }
  const raw = read(pkgPath);
  writeFileSync(backupPath, raw);
  const pkg = JSON.parse(raw);
  const pub = pkg.publishConfig;
  if (!pub || !pub.exports) {
    console.error("[pack-swap] publishConfig.exports missing — cannot build dist manifest.");
    process.exit(1);
  }
  pkg.main = pub.main;
  pkg.types = pub.types;
  pkg.exports = pub.exports;
  delete pkg.publishConfig;
  writeJson(pkgPath, pkg);
  console.log("[pack-swap] promoted dist manifest (exports -> ./dist) for packing.");
} else if (mode === "--restore") {
  if (existsSync(backupPath)) {
    writeFileSync(pkgPath, read(backupPath));
    rmSync(backupPath);
    console.log("[pack-swap] restored dev manifest (exports -> ./src).");
  } else {
    console.log("[pack-swap] no backup found — nothing to restore.");
  }
  const distPath = join(here, "..", "dist");
  if (existsSync(distPath)) {
    rmSync(distPath, { recursive: true, force: true });
    console.log("[pack-swap] removed generated dist/.");
  }
} else {
  console.error("[pack-swap] usage: pack-swap.mjs --clean-dist | --to-dist | --restore");
  process.exit(1);
}
