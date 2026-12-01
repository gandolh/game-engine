import { BEHAVIOR_GENES } from "../components";
import type { LineageEntry } from "../lineage";
import type { ChronicleEvent } from "./chronicle";

export interface MetricsRow {
  readonly tick: number;
  readonly year: number;
  readonly population: number;
  readonly births_cum: number;
  readonly births_window: number;
  readonly deaths_window: number;
  readonly deaths_oldAge_window: number;
  readonly deaths_starvation_window: number;
  readonly deaths_violence_window: number;
  readonly deaths_disease_window?: number;
  readonly community_count: number;
  readonly community_mean_size: number;
  readonly mean_pairwise_trust: number;
  readonly wealth_gini: number;
  readonly coop_window: number;
  readonly antag_window: number;
  readonly feud_active_dyads?: number;
  readonly genes: Readonly<Record<string, number>>;
}

const DECIMALS = 4;

export const METRICS_COLUMNS: readonly string[] = [
  "tick",
  "year",
  "population",
  "births_cum",
  "births_window",
  "deaths_window",
  "deaths_oldAge_window",
  "deaths_starvation_window",
  "deaths_violence_window",
  "deaths_disease_window",
  "community_count",
  "community_mean_size",
  "mean_pairwise_trust",
  "wealth_gini",
  "coop_window",
  "antag_window",
  "feud_active_dyads",
  ...BEHAVIOR_GENES.map((gene) => `mean_gene_${gene}`),
];

const INTEGER_COLUMNS: ReadonlySet<string> = new Set([
  "tick",
  "year",
  "population",
  "births_cum",
  "births_window",
  "deaths_window",
  "deaths_oldAge_window",
  "deaths_starvation_window",
  "deaths_violence_window",
  "deaths_disease_window",
  "community_count",
  "coop_window",
  "antag_window",
  "feud_active_dyads",
]);

export function flattenMetricsRow(row: MetricsRow): Record<string, number> {
  const flat: Record<string, number> = {
    tick: row.tick,
    year: row.year,
    population: row.population,
    births_cum: row.births_cum,
    births_window: row.births_window,
    deaths_window: row.deaths_window,
    deaths_oldAge_window: row.deaths_oldAge_window,
    deaths_starvation_window: row.deaths_starvation_window,
    deaths_violence_window: row.deaths_violence_window,
    deaths_disease_window: row.deaths_disease_window ?? 0,
    community_count: row.community_count,
    community_mean_size: row.community_mean_size,
    mean_pairwise_trust: row.mean_pairwise_trust,
    wealth_gini: row.wealth_gini,
    coop_window: row.coop_window,
    antag_window: row.antag_window,
    feud_active_dyads: row.feud_active_dyads ?? 0,
  };
  for (const gene of BEHAVIOR_GENES) {
    flat[`mean_gene_${gene}`] = row.genes[gene] ?? 0;
  }
  return flat;
}

function roundFixed(value: number): number {
  return Number(value.toFixed(DECIMALS));
}

function csvCell(column: string, value: number): string {
  return INTEGER_COLUMNS.has(column) ? String(value) : value.toFixed(DECIMALS);
}

export function metricsCsv(rows: readonly MetricsRow[]): string {
  const lines = [METRICS_COLUMNS.join(",")];
  for (const row of rows) {
    const flat = flattenMetricsRow(row);
    lines.push(METRICS_COLUMNS.map((c) => csvCell(c, flat[c] ?? 0)).join(","));
  }
  return lines.join("\n") + "\n";
}

export function metricsJson(rows: readonly MetricsRow[]): string {
  const objs = rows.map((row) => {
    const flat = flattenMetricsRow(row);
    const obj: Record<string, number> = {};
    for (const c of METRICS_COLUMNS) {
      const v = flat[c] ?? 0;
      obj[c] = INTEGER_COLUMNS.has(c) ? v : roundFixed(v);
    }
    return obj;
  });
  return JSON.stringify(objs, null, 2) + "\n";
}

export function eventsJsonl(events: readonly ChronicleEvent[]): string {
  if (events.length === 0) return "";
  return events.map((e) => JSON.stringify(e)).join("\n") + "\n";
}

export function lineageJson(entries: readonly LineageEntry[]): string {
  const sorted = [...entries].sort((a, b) => a.id - b.id);
  return JSON.stringify(sorted, null, 2) + "\n";
}
