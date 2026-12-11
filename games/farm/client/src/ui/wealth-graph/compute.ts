import type { SnapshotWealthSeries } from "@farm/sim-core/snapshot";

export interface ChartPoint {
  x: number;
  y: number;
}

export interface ChartBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function computePoints(series: SnapshotWealthSeries[], bounds: ChartBounds): ChartPoint[][] {
  if (series.length === 0) return [];

  let maxDay = 1;
  let maxGold = 1;
  for (const s of series) {
    for (const row of s.rows) {
      if (row.day > maxDay) maxDay = row.day;
      if (row.gold > maxGold) maxGold = row.gold;
    }
  }

  const rangeX = bounds.right - bounds.left;
  const rangeY = bounds.bottom - bounds.top;

  return series.map((s) =>
    s.rows.map((row) => ({
      x: bounds.left + (row.day / maxDay) * rangeX,
      y: bounds.bottom - (row.gold / maxGold) * rangeY,
    })),
  );
}

export interface WealthCrossing {
  day: number;
  aId: number;
  bId: number;

  crossX: number;

  crossGold: number;
}

export function detectCrossings(series: SnapshotWealthSeries[]): WealthCrossing[] {
  const crossings: WealthCrossing[] = [];

  for (const [i, a] of series.entries()) {
    for (const b of series.slice(i + 1)) {
      const aByDay = new Map<number, number>();
      const bByDay = new Map<number, number>();
      for (const row of a.rows) aByDay.set(row.day, row.gold);
      for (const row of b.rows) bByDay.set(row.day, row.gold);

      const days = [...new Set([...aByDay.keys(), ...bByDay.keys()])].sort((x, y) => x - y);

      for (const [k, d0] of days.entries()) {
        const d1 = days[k + 1];
        if (d1 === undefined) break;
        const ag0 = aByDay.get(d0);
        const bg0 = bByDay.get(d0);
        const ag1 = aByDay.get(d1);
        const bg1 = bByDay.get(d1);
        if (ag0 === undefined || bg0 === undefined || ag1 === undefined || bg1 === undefined) {
          continue;
        }
        const diff0 = ag0 - bg0;
        const diff1 = ag1 - bg1;
        if (diff0 === 0 || diff1 === 0) continue;
        if ((diff0 > 0 && diff1 > 0) || (diff0 < 0 && diff1 < 0)) continue;

        const denom = diff0 - diff1;
        const t = denom === 0 ? 0.5 : diff0 / denom;
        const crossX = d0 + t * (d1 - d0);
        const crossGold = ag0 + t * (ag1 - ag0);

        crossings.push({
          day: d0,
          aId: a.farmerId,
          bId: b.farmerId,
          crossX,
          crossGold,
        });
      }
    }
  }

  return crossings;
}
