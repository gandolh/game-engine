import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim } from "../sim-bootstrap";
import type { CitadelSimResult } from "../sim-bootstrap";
import { isWalkable } from "../world/terrain";
import type { BuildingFireState } from "../sim-state";

const SEED = 0xf17e_5ca7;
const TICKS_PER_DAY = 20;

function findClear(
  terrain: { width: number; height: number; cells: Uint8Array },
  w: number,
  h: number,
  sx: number,
  sy: number,
): { x: number; y: number } {
  for (let r = 0; r < 60; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx;
        const y = sy + dy;
        let ok = true;
        for (let yy = 0; yy < h && ok; yy++)
          for (let xx = 0; xx < w; xx++)
            if (!isWalkable(terrain, x + xx, y + yy)) {
              ok = false;
              break;
            }
        if (ok) return { x, y };
      }
    }
  }
  return { x: sx, y: sy };
}

function placeBatch(sim: CitadelSimResult, items: Array<{ type: string; x: number; y: number }>): void {
  for (const it of items) {
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: it.type, x: it.x, y: it.y } });
  }
  sim.scheduler.tick({ tick: 0 });
}

function forceIgnite(sim: CitadelSimResult, entityId: number): void {
  const fs: BuildingFireState = { burning: true, burnTicksLeft: 200, destroyed: false };
  localPlayer(sim.state).fireState.set(entityId, fs);
}

function instrumentBuildingQuery(sim: CitadelSimResult): { count: () => number; stop: () => void } {
  const q = sim.state.buildingWorld.query("building");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test-only instrumentation of an instance's own iterator
  const target = q as any;
  const original: () => Iterator<unknown> = target[Symbol.iterator].bind(q);
  let visits = 0;
  target[Symbol.iterator] = function patchedIterator(): Iterator<unknown> {
    const it = original();
    return {
      next(): IteratorResult<unknown> {
        const r = it.next();
        if (!r.done) visits++;
        return r;
      },
      return(v?: unknown): IteratorResult<unknown> {
        return it.return ? it.return(v) : { value: v, done: true };
      },
    };
  };
  return {
    count: () => visits,
    stop: () => {
      target[Symbol.iterator] = original;
    },
  };
}

function buildLayout(ignite: boolean): { sim: CitadelSimResult; B: number; fires: number } {
  const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
  const { terrain } = sim;
  const cx = Math.floor(terrain.width / 2);
  const cy = Math.floor(terrain.height / 2);

  const items: Array<{ type: string; x: number; y: number }> = [];
  const cols = 8;
  for (let i = 0; i < 48; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const pos = findClear(terrain, 2, 2, cx + (col - cols / 2) * 4, cy + (row - 3) * 4);
    items.push({ type: "house", x: pos.x, y: pos.y });
  }
  placeBatch(sim, items);

  let fires = 0;
  let seen = 0;
  for (const entity of sim.state.buildingWorld.query("building")) {
    if (entity.building.type !== "house") continue;
    if (ignite && fires < 8 && entity.id !== undefined) {
      forceIgnite(sim, entity.id);
      fires++;
    }
    seen++;
  }
  return { sim, B: seen, fires };
}

function visitsForOneTick(sim: CitadelSimResult): number {
  const probe = instrumentBuildingQuery(sim);
  sim.scheduler.tick({ tick: 1 });
  const visited = probe.count();
  probe.stop();
  return visited;
}

describe("FireSystem — per-tick building-scan volume", () => {
  it("the well-check/id-lookup overhead from 8 concurrent fires stays bounded by B, not (fires x B)", () => {
    const noFires = buildLayout(false);
    const baseline = visitsForOneTick(noFires.sim);

    const eightFires = buildLayout(true);
    expect(eightFires.fires).toBe(8);
    const withFires = visitsForOneTick(eightFires.sim);

    const delta = withFires - baseline;
    const B = eightFires.B;

    // eslint-disable-next-line no-console -- an audit line the run prints on purpose
    console.log(
      `[audit-15] B=${B}, no-fire baseline visits=${baseline}, 8-fire visits=${withFires}, ` +
        `delta attributable to 8 burning buildings=${delta} (=${(delta / B).toFixed(2)} x B)`,
    );

    expect(delta).toBeLessThan(eightFires.fires * B);
    expect(delta).toBeLessThanOrEqual(3 * B);
  });
});
