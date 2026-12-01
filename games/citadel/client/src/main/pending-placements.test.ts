import { describe, it, expect } from "vitest";
import type { BuildingSnapshot } from "@citadel/sim-core";
import { PENDING_PLACEMENT_MS, PendingPlacements } from "./pending-placements";

function building(type: string, x: number, y: number): BuildingSnapshot {
  return {
    type,
    x,
    y,
    w: 2,
    h: 2,
    connected: true,
    outputBuffer: 0,
    workerCount: 0,
    occupancy: 0,
    ownerId: 0,
    onFire: false,
    burning: false,
    level: 1,
    lacksFaith: false,
    lacksSafety: false,
    lacksGoods: false,
    mood: 50,
    wellServed: false,
  };
}

describe("pending placements (brief 35): the stamp a placement shows until the sim answers", () => {
  it("a placement is a stamp at once: withPending draws it beside the real buildings", () => {
    const p = new PendingPlacements();
    const well = building("well", 1, 1);
    const town = [well];
    expect(p.withPending(town)).toBe(town); // nothing pending: the same array, no copy

    p.add("house", 10, 12, 2, 2, 1000, 0);
    const [first, stamp] = p.withPending(town);
    expect(first).toBe(well);
    expect(stamp).toMatchObject({ type: "house", x: 10, y: 12, w: 2, h: 2, level: 1, burning: false });
    expect(stamp !== undefined && p.isStamp(stamp)).toBe(true);
    expect(p.isStamp(well)).toBe(false);
  });

  it("the snapshot that brings the building confirms it: the stamp goes, and the caller learns which", () => {
    const p = new PendingPlacements();
    p.add("house", 10, 12, 2, 2, 1000, 0);
    const stamp = p.current[0]?.snapshot;

    expect(p.sync([building("well", 1, 1)], 1040)).toEqual([]); // not yet
    expect(p.current).toHaveLength(1);

    const confirmed = p.sync([building("well", 1, 1), building("house", 10, 12)], 1060);
    expect(confirmed.map((c) => [c.type, c.x, c.y])).toEqual([["house", 10, 12]]);
    expect(p.current).toHaveLength(0);
    expect(stamp !== undefined && p.isStamp(stamp)).toBe(false);
  });

  it("another type at that tile is not a confirmation", () => {
    const p = new PendingPlacements();
    p.add("house", 10, 12, 2, 2, 1000, 0);
    expect(p.sync([building("well", 10, 12)], 1060)).toEqual([]);
    expect(p.current).toHaveLength(1);
  });

  it("a placement the sim never confirms (refused) is dropped after PENDING_PLACEMENT_MS", () => {
    const p = new PendingPlacements();
    p.add("house", 10, 12, 2, 2, 1000, 0);
    p.sync([], 1000 + PENDING_PLACEMENT_MS);
    expect(p.current).toHaveLength(1);
    p.sync([], 1000 + PENDING_PLACEMENT_MS + 1);
    expect(p.current).toHaveLength(0);
  });
});
