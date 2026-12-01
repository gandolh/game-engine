export interface InterpEntity {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

export interface InterpPos {
  x: number;
  y: number;
}

export const MAX_LERP_TILES = 2;

export const RENDER_DELAY_INTERVALS = 1.5;

interface Track {
  prevPrevX: number;
  prevPrevY: number;
  prevX: number;
  prevY: number;
  curX: number;
  curY: number;
  snap: boolean;
  histValid: boolean;
  sinceChange: number;
}

export class EntityInterpolator {
  private readonly segmentIntervals: number;

  private readonly tracks = new Map<number, Track>();

  constructor(segmentIntervals: number = 1) {
    this.segmentIntervals = segmentIntervals;
  }

  ingest(entities: readonly InterpEntity[]): void {
    const present = new Set<number>();
    for (const e of entities) {
      present.add(e.id);
      const t = this.tracks.get(e.id);
      if (t === undefined) {
        this.tracks.set(e.id, {
          prevPrevX: e.x,
          prevPrevY: e.y,
          prevX: e.x,
          prevY: e.y,
          curX: e.x,
          curY: e.y,
          snap: true,
          histValid: false,
          sinceChange: 0,
        });
        continue;
      }
      if (this.segmentIntervals > 1 && e.x === t.curX && e.y === t.curY) {
        t.sinceChange += 1;
        if (t.sinceChange >= this.segmentIntervals) {
          t.prevPrevX = t.prevX;
          t.prevPrevY = t.prevY;
          t.prevX = t.curX;
          t.prevY = t.curY;
          t.histValid = false;
        }
        continue;
      }
      const oldMoved = t.prevX !== t.curX || t.prevY !== t.curY;
      const oldSnap = t.snap;
      t.prevPrevX = t.prevX;
      t.prevPrevY = t.prevY;
      t.prevX = t.curX;
      t.prevY = t.curY;
      t.curX = e.x;
      t.curY = e.y;
      const d = Math.max(Math.abs(t.curX - t.prevX), Math.abs(t.curY - t.prevY));
      t.snap = d > MAX_LERP_TILES;
      t.histValid = oldMoved && !oldSnap;
      t.sinceChange = d > 0 ? 0 : t.sinceChange + 1;
    }
    for (const id of this.tracks.keys()) {
      if (!present.has(id)) this.tracks.delete(id);
    }
  }

  positionOf(id: number, phase: number, fx: number, fy: number): InterpPos {
    const t = this.tracks.get(id);
    if (t === undefined) return { x: fx, y: fy };
    if (t.snap) return { x: t.curX, y: t.curY };

    const p = phase < 0 ? 0 : phase;

    if (this.segmentIntervals > 1) {
      let a = (t.sinceChange + p) / this.segmentIntervals;
      if (a < 0) a = 0;
      else if (a > 1) a = 1;
      const dx = t.curX - t.prevX;
      const dy = t.curY - t.prevY;
      const m0x = t.histValid ? (t.curX - t.prevPrevX) * 0.5 : dx;
      const m0y = t.histValid ? (t.curY - t.prevPrevY) * 0.5 : dy;
      return hermite(t.prevX, t.prevY, t.curX, t.curY, m0x, m0y, dx, dy, a);
    }

    const maxBehind = t.histValid ? 2 : 1;
    let behind = RENDER_DELAY_INTERVALS - p;
    if (behind < 0) behind = 0;
    if (behind > maxBehind) behind = maxBehind;

    if (behind <= 1) {
      const dx = t.curX - t.prevX;
      const dy = t.curY - t.prevY;
      const m0x = t.histValid ? (t.curX - t.prevPrevX) * 0.5 : dx;
      const m0y = t.histValid ? (t.curY - t.prevPrevY) * 0.5 : dy;
      return hermite(t.prevX, t.prevY, t.curX, t.curY, m0x, m0y, dx, dy, 1 - behind);
    }
    const chordX = t.prevX - t.prevPrevX;
    const chordY = t.prevY - t.prevPrevY;
    const m1x = (t.curX - t.prevPrevX) * 0.5;
    const m1y = (t.curY - t.prevPrevY) * 0.5;
    return hermite(t.prevPrevX, t.prevPrevY, t.prevX, t.prevY, chordX, chordY, m1x, m1y, 2 - behind);
  }

  isMoving(id: number): boolean {
    const t = this.tracks.get(id);
    if (t === undefined || t.snap) return false;
    return t.prevX !== t.curX || t.prevY !== t.curY;
  }

  get size(): number {
    return this.tracks.size;
  }
}

function hermite(
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  m0x: number,
  m0y: number,
  m1x: number,
  m1y: number,
  a: number,
): InterpPos {
  const a2 = a * a;
  const a3 = a2 * a;
  const h00 = 2 * a3 - 3 * a2 + 1;
  const h10 = a3 - 2 * a2 + a;
  const h01 = -2 * a3 + 3 * a2;
  const h11 = a3 - a2;
  return {
    x: h00 * p0x + h10 * m0x + h01 * p1x + h11 * m1x,
    y: h00 * p0y + h10 * m0y + h01 * p1y + h11 * m1y,
  };
}

export function snapshotPhase(nowMs: number, lastSnapshotMs: number, intervalMs: number): number {
  if (intervalMs <= 0) return RENDER_DELAY_INTERVALS;
  const p = (nowMs - lastSnapshotMs) / intervalMs;
  return p < 0 ? 0 : p;
}

export function shouldIngestSnapshot(lastIngestedTick: number | null, tick: number): boolean {
  return lastIngestedTick === null || tick !== lastIngestedTick;
}
