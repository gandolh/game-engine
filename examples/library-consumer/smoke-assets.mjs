import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(await import.meta.resolve("@engine/core/ecs"));
let corePkgRoot = dirname(entry);
while (!existsSync(join(corePkgRoot, "package.json"))) {
  const up = dirname(corePkgRoot);
  assert.notEqual(up, corePkgRoot, "walked past the filesystem root looking for @engine/core");
  corePkgRoot = up;
}

function walk(dir, match, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, match, out);
    else if (match(name)) out.push(p);
  }
  return out;
}

function smokeShaderAssets() {
  const shaders = walk(corePkgRoot, (n) => n.endsWith(".glsl"));
  assert.ok(
    shaders.length > 0,
    "@engine/core's tarball ships no .glsl shaders — postbuild.mjs's asset copy is broken " +
      "(it once selected the long-deleted *.wgsl), so every bundler consumer of " +
      "@engine/core/render gets unresolvable ./shaders/*.glsl?raw specifiers.",
  );

  const js = walk(corePkgRoot, (n) => n.endsWith(".js"));
  let checked = 0;
  for (const file of js) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/from\s*["'](\.[^"']*?\.glsl)\?raw["']/g)) {
      const target = join(dirname(file), m[1]);
      assert.ok(
        statSync(target, { throwIfNoEntry: false }),
        `packed ${file.slice(corePkgRoot.length + 1)} imports ${m[1]}?raw, but that file is not in the tarball`,
      );
      checked++;
    }
  }

  console.log(
    `[core/assets] OK — ${shaders.length} .glsl shipped; ${checked} ?raw specifier(s) resolve inside the tarball`,
  );
}

smokeShaderAssets();
