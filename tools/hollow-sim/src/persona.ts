import { readFileSync } from "node:fs";
import type { PersonaSeed } from "@hollow/sim-core/persona";

export type { PersonaSeed } from "@hollow/sim-core/persona";
export { applyPersonaSeed, personaSeedToSimOptions, ARCHETYPE_PRESETS } from "@hollow/sim-core/persona";

export function loadPersonaSeed(path: string): PersonaSeed {
  const raw = readFileSync(path, "utf8");
  return JSON.parse(raw) as PersonaSeed;
}
