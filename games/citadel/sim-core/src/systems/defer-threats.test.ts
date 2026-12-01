import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim, loadFromSave } from "../sim-bootstrap";
import type { CitadelSimResult } from "../sim-bootstrap";
import { isWalkable } from "../world/terrain";
import { countNonRoadBuildings } from "./tiers";

const SEED = 0x1234_5678;
const TICKS_PER_DAY = 20;
const SEED_CORE = 5;
const DEFER = 6;

function findClear(
  terrain: { width: number; height: number; cells: Uint8Array },
  w: number,
  h: number,
  sx: number,
  sy: number,
): { x: number; y: number } {
  for (let r = 0; r < 40; r++) {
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

function runDays(sim: CitadelSimResult, n: number, startTick: number): number {
  let t = startTick;
  for (let i = 0; i < n * TICKS_PER_DAY; i++, t++) sim.scheduler.tick({ tick: t });
  return t;
}

const THREAT_RE = /caught fire|fire spread|disease outbreak|Raid \d+ spotted|Scouts report raiders/i;

describe("deferThreatsUntilBuildings — cold-open threat defer", () => {
  it("suppresses ALL threats while the player is at/below the seeded core (past the founding grace)", () => {
    const sim = bootstrapSim({
      seed: SEED,
      ticksPerDay: TICKS_PER_DAY,
      seedTown: true,
      deferThreatsUntilBuildings: DEFER,
    });
    const lp = localPlayer(sim.state);

    sim.scheduler.tick({ tick: 0 });
    expect(countNonRoadBuildings(sim.state, lp.id)).toBe(SEED_CORE);
    expect(SEED_CORE).toBeLessThan(DEFER);

    lp.happiness = 0;

    runDays(sim, 30, 1);

    expect(countNonRoadBuildings(sim.state, lp.id)).toBe(SEED_CORE);
    expect(sim.state.events.some((e) => THREAT_RE.test(e))).toBe(false);
    expect(lp.outbreakActive).toBe(false);
    let anyBurning = false;
    for (const [, fs] of lp.fireState) if (fs.burning) anyBurning = true;
    expect(anyBurning).toBe(false);
    expect(lp.raiders.length).toBe(0);
    expect(lp.raidCount).toBe(0);
  });

  it("raid scheduling stays parked while below the gate EVEN with a keep, then arms once past it", () => {
    const sim = bootstrapSim({
      seed: SEED,
      ticksPerDay: TICKS_PER_DAY,
      deferThreatsUntilBuildings: DEFER,
    });
    const lp = localPlayer(sim.state);
    lp.tier = "Town";

    const kp = findClear(sim.terrain, 3, 3, 48, 48);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: kp.x, y: kp.y } });
    let t = runDays(sim, 12, 0);
    expect(countNonRoadBuildings(sim.state, lp.id)).toBeLessThan(DEFER);
    expect(lp.nextRaidTick).toBe(-1);
    expect(lp.raidCount).toBe(0);

    let n = 0;
    for (const type of ["house", "house", "farm", "mill", "bakery", "chapel"]) {
      const pos = findClear(sim.terrain, 2, 2, 20 + n * 4, 20);
      sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: type, x: pos.x, y: pos.y } });
      n++;
    }
    sim.scheduler.tick({ tick: t });
    t++;
    expect(countNonRoadBuildings(sim.state, lp.id)).toBeGreaterThanOrEqual(DEFER);

    runDays(sim, 8, t);
    expect(lp.nextRaidTick).not.toBe(-1);
  });

  it("with defer on, an already-active outbreak still progresses/recovers (only ONSET is gated)", () => {
    const sim = bootstrapSim({
      seed: SEED,
      ticksPerDay: TICKS_PER_DAY,
      seedTown: true,
      deferThreatsUntilBuildings: DEFER,
    });
    const lp = localPlayer(sim.state);
    sim.scheduler.tick({ tick: 0 });
    expect(countNonRoadBuildings(sim.state, lp.id)).toBeLessThan(DEFER);

    const t = runDays(sim, 6, 1);
    if (lp.population > 0) {
      lp.outbreakActive = true;
      lp.sickVillagers = lp.population;
      const sickBefore = lp.sickVillagers;
      runDays(sim, 10, t);
      expect(lp.sickVillagers).toBeLessThan(sickBefore);
    }
    void t;
  });
});

describe("deferThreatsUntilBuildings default (0) — baseline unchanged", () => {
  it("with the flag explicitly 0, the sharp raid path still sacks an undefended keep (RNG sequence untouched)", () => {
    const sim = bootstrapSim({
      seed: 0xc17ade1,
      ticksPerDay: TICKS_PER_DAY,
      cozyThreats: false,
      deferThreatsUntilBuildings: 0,
    });
    const lp = localPlayer(sim.state);
    lp.tier = "Town";
    const g = findClear(sim.terrain, 3, 3, 48, 48);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });

    let sacked = false;
    for (let tick = 0; tick < 60 * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });
      if (lp.keepSacked) {
        sacked = true;
        break;
      }
    }
    expect(sacked).toBe(true);
    expect(lp.gameOver).toBe(true);
  });

  it("omitting the flag (undefined ⇒ 0) reproduces the same sack, tick-for-tick", () => {
    const raidTickWith0 = (defer: number | undefined): number => {
      const sim = bootstrapSim({
        seed: 0xc17ade1,
        ticksPerDay: TICKS_PER_DAY,
        cozyThreats: false,
        ...(defer !== undefined ? { deferThreatsUntilBuildings: defer } : {}),
      });
      const lp = localPlayer(sim.state);
      lp.tier = "Town";
      const g = findClear(sim.terrain, 3, 3, 48, 48);
      sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });
      let sackTick = -1;
      for (let tick = 0; tick < 60 * TICKS_PER_DAY; tick++) {
        sim.scheduler.tick({ tick });
        if (lp.keepSacked) {
          sackTick = tick;
          break;
        }
      }
      return sackTick;
    };
    const omitted = raidTickWith0(undefined);
    const explicitZero = raidTickWith0(0);
    expect(omitted).toBeGreaterThan(0);
    expect(explicitZero).toBe(omitted);
  });
});

describe("deferThreatsUntilBuildings — save/load round-trip", () => {
  it("deferThreatsUntilBuildings survives save/load: the reloaded sim still suppresses threats below the gate", () => {
    const sim = bootstrapSim({
      seed: SEED,
      ticksPerDay: TICKS_PER_DAY,
      seedTown: true,
      deferThreatsUntilBuildings: DEFER,
    });
    const lp = localPlayer(sim.state);
    const t = runDays(sim, 10, 0);
    expect(countNonRoadBuildings(sim.state, lp.id)).toBe(SEED_CORE);
    expect(sim.state.events.some((e) => THREAT_RE.test(e))).toBe(false);

    const save = sim.serializeSave(t - 1);
    expect(save.deferThreatsUntilBuildings).toBe(DEFER);

    const reloaded = loadFromSave(save);
    const rlp = localPlayer(reloaded.state);
    expect(countNonRoadBuildings(reloaded.state, rlp.id)).toBe(SEED_CORE);
    expect(reloaded.state.events.length).toBe(sim.state.events.length);

    rlp.happiness = 0;
    runDays(reloaded, 30, t);
    expect(countNonRoadBuildings(reloaded.state, rlp.id)).toBe(SEED_CORE);
    expect(reloaded.state.events.some((e) => THREAT_RE.test(e))).toBe(false);
  });
});
