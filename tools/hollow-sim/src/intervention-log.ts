import { readFileSync } from "node:fs";
import type { Intervention } from "@hollow/sim-core/protocols";

export function loadInterventionLog(path: string): Intervention[] {
  const raw = readFileSync(path, "utf8");
  return JSON.parse(raw) as Intervention[];
}
