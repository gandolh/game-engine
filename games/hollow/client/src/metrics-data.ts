import { flattenMetricsRow, type MetricsRow } from "@hollow/sim-core/observe";

export function metricSeries(rows: readonly MetricsRow[], column: string): number[] {
  return rows.map((row) => flattenMetricsRow(row)[column] ?? 0);
}

export interface ChartScale {
  readonly min: number;
  readonly max: number;
}

export function chartScale(values: readonly number[]): ChartScale {
  const [first] = values;
  if (first === undefined) return { min: 0, max: 1 };
  let min = first;
  let max = first;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min === max) {
    const pad = min === 0 ? 1 : Math.abs(min) * 0.5;
    return { min: min - pad, max: max + pad };
  }
  return { min, max };
}

export function formatMetricValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}
