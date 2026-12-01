import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import { localPlayer } from "../sim-state";
import { isWalkable } from "../world/terrain";
import type { TerrainGrid } from "../world/terrain";
import { tierAtLeast, TIER_LOCK } from "./tiers";
import type { CitadelCommand } from "../snapshot/index";

const SEED = 0x1a2b3c4d;
const TICKS_PER_DAY = 20;

const COL_PITCH = 4;
const ROW_PITCH = 5;

const LATTICE: ReadonlyArray<ReadonlyArray<string>> = [
  ["mill", "farm", "farm", "mill"],
  ["bakery", "storehouse", "well", "bakery"],
  ["chapel", "house", "house", "market"],
  ["house", "watchpost", "healer", "house"],
  ["well", "house", "house", "chapel"],
];

const FOOTPRINTS: Readonly<Record<string, { w: number; h: number }>> = {
  house: { w: 2, h: 2 },
  farm: { w: 3, h: 3 },
  mill: { w: 2, h: 2 },
  bakery: { w: 2, h: 2 },
  storehouse: { w: 3, h: 2 },
  chapel: { w: 2, h: 2 },
  market: { w: 2, h: 2 },
  watchpost: { w: 2, h: 2 },
  well: { w: 1, h: 1 },
  healer: { w: 2, h: 2 },
};

function findClear(terrain: TerrainGrid, w: number, h: number, sx: number, sy: number): { x: number; y: number } {
  for (let r = 0; r < 40; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx;
        const y = sy + dy;
        let ok = true;
        for (let yy = 0; yy < h && ok; yy++) {
          for (let xx = 0; xx < w; xx++) {
            if (!isWalkable(terrain, x + xx, y + yy)) {
              ok = false;
              break;
            }
          }
        }
        if (ok) return { x, y };
      }
    }
  }
  return { x: sx, y: sy };
}

function layTown(terrain: TerrainGrid): { cmds: CitadelCommand[]; keep: { x: number; y: number } } {
  const cx = Math.floor(terrain.width / 2);
  const cy = Math.floor(terrain.height / 2);
  const region = findClear(terrain, 17, 31, cx - 8, cy - 15);
  const X = region.x + 1;
  const Y = region.y + 1;

  const cmds: CitadelCommand[] = [];
  const footprint = new Set<number>();
  for (let row = 0; row < LATTICE.length; row++) {
    const slots = LATTICE[row]!;
    for (let col = 0; col < slots.length; col++) {
      const type = slots[col]!;
      const x = X + col * COL_PITCH;
      const y = Y + row * ROW_PITCH;
      cmds.push({ type: "placeBuilding", payload: { buildingType: type, x, y } });
      const size = FOOTPRINTS[type] ?? { w: 2, h: 2 };
      for (let dy = 0; dy < size.h; dy++) {
        for (let dx = 0; dx < size.w; dx++) footprint.add((y + dy) * terrain.width + (x + dx));
      }
    }
  }

  const keep = { x: X + 4, y: Y + 25 };

  const roadTiles: Array<{ x: number; y: number }> = [];
  const push = (x: number, y: number): void => {
    if (!isWalkable(terrain, x, y)) return;
    if (footprint.has(y * terrain.width + x)) return;
    roadTiles.push({ x, y });
  };
  const townBottom = Y + (LATTICE.length - 1) * ROW_PITCH + 2;
  for (let y = Y - 1; y <= townBottom + 1; y++) {
    for (let x = X - 1; x <= X + 3 * COL_PITCH + 2; x++) push(x, y);
  }
  for (let y = townBottom + 2; y < keep.y; y++) push(keep.x + 1, y);
  for (let y = keep.y - 1; y <= keep.y + 3; y++) {
    for (let x = keep.x - 1; x <= keep.x + 3; x++) {
      if (x >= keep.x && x < keep.x + 3 && y >= keep.y && y < keep.y + 3) continue;
      push(x, y);
    }
  }
  cmds.push({ type: "placeRoad", payload: { tiles: roadTiles } });
  return { cmds, keep };
}

describe("the sharp raid path is REACHABLE, not just unchanged", () => {
  it("TIER_LOCK gates the keep behind Town — a Hamlet's keep command is rejected", () => {
    expect(TIER_LOCK["keep"]).toBe("Town");

    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, cozyThreats: false });
    const lp = localPlayer(sim.state);
    expect(lp.tier).toBe("Hamlet");

    const g = findClear(sim.terrain, 3, 3, 96, 96);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });
    sim.scheduler.tick({ tick: 0 });

    expect(lp.keepPosition).toBeNull();
    expect(sim.state.events.some((e) => /keep needs Town tier/i.test(e))).toBe(true);
  });

  it("grow → earn Town → raise a keep → escalating raids SACK it (cozyThreats:false)", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, cozyThreats: false });
    const lp = localPlayer(sim.state);

    const { cmds, keep } = layTown(sim.terrain);
    for (const c of cmds) sim.commands.enqueue(c);

    let townDay = -1;
    let keepOrdered = false;
    let sackedDay = -1;

    const MAX_DAYS = 80;
    for (let tick = 0; tick < MAX_DAYS * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });

      if (!keepOrdered && tierAtLeast(lp.tier, "Town")) {
        townDay = sim.state.day;
        keepOrdered = true;
        sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: keep.x, y: keep.y } });
      }
      if (lp.keepSacked) {
        sackedDay = sim.state.day;
        break;
      }
    }

    expect(townDay, "the town never reached Town tier — it cannot unlock a keep").toBeGreaterThanOrEqual(0);
    expect(lp.keepPosition, "Town was reached but the keep still did not place").not.toBeNull();
    expect(lp.raidCount, "a keep stands but no raid ever spawned — the raid clock never anchored").toBeGreaterThan(0);
    expect(sackedDay, "raids arrived but never reached the `sacked` band").toBeGreaterThanOrEqual(0);
    expect(lp.keepSacked).toBe(true);
    expect(lp.gameOver).toBe(true);
  });

  it("the fire-safe lattice is what makes the growth possible — sharp fire never razes it", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, cozyThreats: false });
    const lp = localPlayer(sim.state);
    const { cmds } = layTown(sim.terrain);
    for (const c of cmds) sim.commands.enqueue(c);

    const seen = new Set<string>();
    for (let tick = 0; tick < 30 * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });
      for (const e of sim.state.events) seen.add(e);
    }

    expect(lp.popCap).toBe(36);
    expect([...seen].some((e) => /caught fire|fire spread/i.test(e))).toBe(false);
  });
});
