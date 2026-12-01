import { describe, it, expect } from "vitest";
import {
  EntityInterpolator,
  snapshotPhase,
  shouldIngestSnapshot,
  MAX_LERP_TILES,
  RENDER_DELAY_INTERVALS,
} from "./entity-interp";

describe("EntityInterpolator", () => {
  it("a fresh id draws at its position (no history → no lerp)", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 1, x: 5, y: 7 }]);
    expect(interp.positionOf(1, 1, 5, 7)).toEqual({ x: 5, y: 7 });
  });

  it("renders the jitter buffer behind the newest: prevPrev→prev→cur as phase runs 0→2", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    interp.ingest([{ id: 1, x: 2, y: 0 }]);
    expect(interp.positionOf(1, 0, 2, 0)).toEqual({ x: 0.5, y: 0 });
    expect(interp.positionOf(1, 0.5, 2, 0)).toEqual({ x: 1, y: 0 });
    expect(interp.positionOf(1, 1.5, 2, 0)).toEqual({ x: 2, y: 0 });
  });

  it("holds at the newest tile (does not extrapolate) once a gap outlasts the buffer", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    interp.ingest([{ id: 1, x: 2, y: 0 }]);
    expect(interp.positionOf(1, 5, 2, 0)).toEqual({ x: 2, y: 0 });
    expect(interp.positionOf(1, -3, 2, 0)).toEqual({ x: 0.5, y: 0 });
  });

  it("stays exactly linear on a straight multi-tile run (collinear ⇒ no wobble)", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    interp.ingest([{ id: 1, x: 2, y: 0 }]);
    expect(interp.positionOf(1, 0.25, 2, 0)).toEqual({ x: 0.75, y: 0 });
    expect(interp.positionOf(1, 1, 2, 0)).toEqual({ x: 1.5, y: 0 });
    expect(interp.positionOf(1, 1.25, 2, 0)).toEqual({ x: 1.75, y: 0 });
  });

  it("a one-tile diagonal first step interpolates on both axes (shallow buffer)", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 9, x: 10, y: 10 }]);
    interp.ingest([{ id: 9, x: 11, y: 11 }]);
    expect(interp.positionOf(9, 0.75, 11, 11)).toEqual({ x: 10.25, y: 10.25 });
  });

  it("rounds a staircase corner instead of interpolating straight through it", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 1 }]);
    expect(interp.positionOf(1, 0.5, 1, 1)).toEqual({ x: 1, y: 0 });
    const mid = interp.positionOf(1, 1.0, 1, 1);
    expect(mid.x).toBeGreaterThan(1);
    expect(mid.y).toBeLessThan(0.5);
    expect(mid.x).toBeCloseTo(1.0625, 6);
    expect(mid.y).toBeCloseTo(0.4375, 6);
  });

  it("snaps (does not lerp) on a teleport beyond MAX_LERP_TILES", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: MAX_LERP_TILES + 5, y: 0 }]);
    expect(interp.positionOf(1, 1, MAX_LERP_TILES + 5, 0)).toEqual({ x: MAX_LERP_TILES + 5, y: 0 });
  });

  it("does not curve off a stale tile after a teleport (buffer stays shallow + linear)", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 50, y: 0 }]);
    interp.ingest([{ id: 1, x: 51, y: 0 }]);
    expect(interp.positionOf(1, 1.0, 51, 0)).toEqual({ x: 50.5, y: 0 });
  });

  it("prunes ids absent from the latest snapshot", () => {
    const interp = new EntityInterpolator();
    interp.ingest([
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 5, y: 5 },
    ]);
    expect(interp.size).toBe(2);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    expect(interp.size).toBe(1);
    expect(interp.positionOf(2, 1, 99, 99)).toEqual({ x: 99, y: 99 });
  });

  it("an id that despawns then respawns is snapped, not smeared", () => {
    const interp = new EntityInterpolator();
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([]);
    interp.ingest([{ id: 1, x: 40, y: 40 }]);
    expect(interp.positionOf(1, 1, 40, 40)).toEqual({ x: 40, y: 40 });
  });

  describe("isMoving", () => {
    it("is false for a stationary entity and true after a real step", () => {
      const interp = new EntityInterpolator();
      interp.ingest([{ id: 1, x: 5, y: 5 }]);
      expect(interp.isMoving(1)).toBe(false);
      interp.ingest([{ id: 1, x: 5, y: 5 }]);
      expect(interp.isMoving(1)).toBe(false);
      interp.ingest([{ id: 1, x: 6, y: 5 }]);
      expect(interp.isMoving(1)).toBe(true);
    });

    it("is false on a teleport (snap) and for unknown ids", () => {
      const interp = new EntityInterpolator();
      interp.ingest([{ id: 1, x: 0, y: 0 }]);
      interp.ingest([{ id: 1, x: 0, y: 0 }]);
      interp.ingest([{ id: 1, x: 50, y: 50 }]);
      expect(interp.isMoving(1)).toBe(false);
      expect(interp.isMoving(999)).toBe(false);
    });
  });
});

describe("EntityInterpolator — long-segment glide (segmentIntervals > 1, e.g. raider march)", () => {
  it("glides prev→cur across the WHOLE segment, not just the jitter-buffer window", () => {
    const S = 180;
    const interp = new EntityInterpolator(S);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    expect(interp.positionOf(1, 0, 1, 0)).toEqual({ x: 0, y: 0 });
    for (let i = 0; i < 89; i++) interp.ingest([{ id: 1, x: 1, y: 0 }]);
    const mid = interp.positionOf(1, 0, 1, 0);
    expect(mid.x).toBeCloseTo(89 / 180, 6);
    expect(mid.y).toBe(0);
    for (let i = 0; i < 90; i++) interp.ingest([{ id: 1, x: 1, y: 0 }]);
    const nearEnd = interp.positionOf(1, 0, 1, 0);
    expect(nearEnd.x).toBeCloseTo(179 / 180, 6);
  });

  it("reaches cur exactly as the next real step's snapshot lands (seamless handoff)", () => {
    const S = 10;
    const interp = new EntityInterpolator(S);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    for (let i = 0; i < 9; i++) interp.ingest([{ id: 1, x: 1, y: 0 }]);
    expect(interp.positionOf(1, 0, 1, 0)).toEqual({ x: 0.9, y: 0 });
    interp.ingest([{ id: 1, x: 2, y: 0 }]);
    expect(interp.positionOf(1, 0, 2, 0)).toEqual({ x: 1, y: 0 });
  });

  it("a mid-march snapshot repeating the SAME tile does not reset the glide", () => {
    const S = 20;
    const interp = new EntityInterpolator(S);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    for (let i = 0; i < 10; i++) interp.ingest([{ id: 1, x: 1, y: 0 }]);
    const before = interp.positionOf(1, 0, 1, 0);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    const after = interp.positionOf(1, 0, 1, 0);
    expect(after.x).toBeGreaterThan(before.x);
    expect(after.x).toBeCloseTo(11 / 20, 6);
  });

  it("still snaps (does not lerp) on a teleport beyond MAX_LERP_TILES", () => {
    const interp = new EntityInterpolator(180);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: MAX_LERP_TILES + 5, y: 0 }]);
    expect(interp.positionOf(1, 1, MAX_LERP_TILES + 5, 0)).toEqual({ x: MAX_LERP_TILES + 5, y: 0 });
  });

  it("drops an id that despawns mid-march (pruned, not stuck mid-glide)", () => {
    const interp = new EntityInterpolator(180);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    for (let i = 0; i < 50; i++) interp.ingest([{ id: 1, x: 1, y: 0 }]);
    expect(interp.size).toBe(1);
    interp.ingest([]);
    expect(interp.size).toBe(0);
    expect(interp.positionOf(1, 0, 42, 42)).toEqual({ x: 42, y: 42 });
  });

  it("isMoving stays true for the entire march, not just at the step tick", () => {
    const interp = new EntityInterpolator(180);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    expect(interp.isMoving(1)).toBe(true);
    for (let i = 0; i < 179; i++) {
      interp.ingest([{ id: 1, x: 1, y: 0 }]);
      expect(interp.isMoving(1)).toBe(true);
    }
  });

  it("a stationary raider (walled off, waiting) reads as not moving", () => {
    const interp = new EntityInterpolator(180);
    interp.ingest([{ id: 1, x: 5, y: 5 }]);
    interp.ingest([{ id: 1, x: 5, y: 5 }]);
    expect(interp.isMoving(1)).toBe(false);
    expect(interp.positionOf(1, 0, 5, 5)).toEqual({ x: 5, y: 5 });
  });

  it("a raider that gets walled off AFTER marching settles (isMoving goes false again, not stuck true)", () => {
    const S = 5;
    const interp = new EntityInterpolator(S);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    expect(interp.isMoving(1)).toBe(true);
    for (let i = 0; i < S + 3; i++) interp.ingest([{ id: 1, x: 1, y: 0 }]);
    expect(interp.isMoving(1)).toBe(false);
    expect(interp.positionOf(1, 0, 1, 0)).toEqual({ x: 1, y: 0 });
    interp.ingest([{ id: 1, x: 2, y: 0 }]);
    expect(interp.isMoving(1)).toBe(true);
    const mid = interp.positionOf(1, 0.5 * S, 2, 0);
    expect(mid.x).toBeCloseTo(1.5, 6);
    expect(mid.y).toBe(0);
  });

  it("segmentIntervals=1 (default) is byte-identical to the pre-existing villager behaviour", () => {
    const interp = new EntityInterpolator(1);
    interp.ingest([{ id: 1, x: 0, y: 0 }]);
    interp.ingest([{ id: 1, x: 1, y: 0 }]);
    interp.ingest([{ id: 1, x: 2, y: 0 }]);
    expect(interp.positionOf(1, 0, 2, 0)).toEqual({ x: 0.5, y: 0 });
    expect(interp.positionOf(1, 0.5, 2, 0)).toEqual({ x: 1, y: 0 });
    expect(interp.positionOf(1, 1.5, 2, 0)).toEqual({ x: 2, y: 0 });
  });
});

describe("shouldIngestSnapshot — correction snapshots must not re-ingest a same-tick glide", () => {
  it("always ingests the first snapshot (null sentinel), regardless of its tick", () => {
    expect(shouldIngestSnapshot(null, 0)).toBe(true);
    expect(shouldIngestSnapshot(null, 41)).toBe(true);
  });

  it("does not re-ingest a correction snapshot carrying the SAME tick as the last one ingested", () => {
    expect(shouldIngestSnapshot(41, 41)).toBe(false);
  });

  it("ingests once a snapshot's tick has actually advanced", () => {
    expect(shouldIngestSnapshot(41, 42)).toBe(true);
  });

  it("ingests a snapshot whose tick moved BACKWARDS — a solo load-save rewinds to the save point", () => {
    expect(shouldIngestSnapshot(5000, 1000)).toBe(true);
  });
});

describe("snapshotPhase", () => {
  it("returns the full render delay (⇒ drawn at rest at the newest tile) when the interval is unknown", () => {
    expect(snapshotPhase(1000, 900, 0)).toBe(RENDER_DELAY_INTERVALS);
  });

  it("is the elapsed fraction of the interval, NOT clamped above 1 (the buffer absorbs a gap)", () => {
    expect(snapshotPhase(1000, 1000, 50)).toBe(0);
    expect(snapshotPhase(1025, 1000, 50)).toBe(0.5);
    expect(snapshotPhase(1050, 1000, 50)).toBe(1);
    expect(snapshotPhase(1150, 1000, 50)).toBe(3);
    expect(snapshotPhase(990, 1000, 50)).toBe(0);
  });
});
