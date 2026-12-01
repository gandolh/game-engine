import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RunSummary } from "./run-core";

export {
  METRICS_COLUMNS,
  flattenMetricsRow,
  metricsCsv,
  metricsJson,
  eventsJsonl,
  lineageJson,
  type MetricsRow,
} from "@hollow/sim-core/observe";

export function summaryJson(summary: RunSummary): string {
  return JSON.stringify(summary, null, 2) + "\n";
}

export function ensureExportDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
}

export function writeExportFile(dir: string, filename: string, payload: string): void {
  ensureExportDir(dir);
  writeFileSync(join(dir, filename), payload);
}
