import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, resolve, sep } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const localNodeModules = resolve(here, "node_modules") + sep;
const monorepoEngineDir = resolve(here, "..", "..", "engine") + sep;

const specifiers = ["@engine/core/ecs", "@engine/ui/widget", "@engine/wasm-modules/pathfinding.wasm"];

for (const spec of specifiers) {
  // import.meta.resolve is synchronous (unflagged) on Node >=20.6 / >=21 — this repo targets
  const resolved = fileURLToPath(import.meta.resolve(spec));
  assert.ok(
    resolved.startsWith(localNodeModules),
    `${spec} should resolve under the fixture's node_modules, got: ${resolved}`,
  );
  assert.ok(
    !resolved.startsWith(monorepoEngineDir),
    `${spec} should NOT resolve into monorepo source at ${monorepoEngineDir}, got: ${resolved}`,
  );
  console.log(`[isolation] OK — ${spec} -> ${resolved}`);
}
