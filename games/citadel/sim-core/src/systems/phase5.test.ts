import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim, loadFromSave } from "../sim-bootstrap";
import { computeTier, tierAtLeast, TIER_LOCK, countsTowardTier } from "./tiers";
import { WORLD_WIDTH, WORLD_HEIGHT } from "../world/terrain";
import type { CitadelCommand } from "../snapshot/index";

const SEED = 0xabcd1234;
const TPD = 20;

function runDays(sim: ReturnType<typeof bootstrapSim>, days: number): void {
  const totalTicks = days * TPD;
  for (let tick = 0; tick < totalTicks; tick++) {
    sim.scheduler.tick({ tick });
  }
}

function place(type: string, x: number, y: number): CitadelCommand {
  return { type: "placeBuilding", payload: { buildingType: type, x, y } };
}

describe("computeTier", () => {
  it("returns Hamlet when pop and buildings are minimal", () => {
    expect(computeTier(0, 0, 0)).toBe("Hamlet");
    expect(computeTier(4, 5, 0)).toBe("Hamlet");
  });

  it("returns Hamlet just below Village pop threshold", () => {
    expect(computeTier(7, 0, 0)).toBe("Hamlet");
  });

  it("promotes to Village at pop ≥ 8", () => {
    expect(computeTier(8, 0, 0)).toBe("Village");
  });

  it("promotes to Village via buildings path: buildings ≥ 8 AND pop ≥ 5", () => {
    expect(computeTier(5, 8, 0)).toBe("Village");
    expect(computeTier(4, 8, 0)).toBe("Hamlet");
    expect(computeTier(5, 7, 0)).toBe("Hamlet");
  });

  it("does NOT promote to Village at buildings ≥ 8 with pop = 0 (empty shell city)", () => {
    expect(computeTier(0, 8, 0)).toBe("Hamlet");
    expect(computeTier(0, 20, 0)).toBe("Hamlet");
  });

  it("returns Village just below Town pop threshold", () => {
    expect(computeTier(19, 0, 0)).toBe("Village");
  });

  it("promotes to Town at pop ≥ 20", () => {
    expect(computeTier(20, 0, 0)).toBe("Town");
  });

  it("promotes to Town via buildings path: buildings ≥ 15 AND pop ≥ 10", () => {
    expect(computeTier(10, 15, 0)).toBe("Town");
    expect(computeTier(9, 15, 0)).toBe("Village");
    expect(computeTier(10, 14, 0)).toBe("Village");
  });

  it("promotes to Citadel at pop ≥ 40 with no defense requirement", () => {
    expect(computeTier(40, 0, 0)).toBe("Citadel");
  });

  it("promotes to Citadel via buildings path: buildings ≥ 25, defense ≥ 20, pop ≥ 20", () => {
    expect(computeTier(20, 25, 20)).toBe("Citadel");
    expect(computeTier(20, 25, 0)).toBe("Town");
    expect(computeTier(19, 25, 20)).toBe("Town");
  });

  it("does NOT promote to Citadel at buildings ≥ 25 with defense < 20", () => {
    expect(computeTier(0, 25, 0)).toBe("Hamlet");
  });

  it("promotes to Fortress-City at pop ≥ 60", () => {
    expect(computeTier(60, 0, 0)).toBe("Fortress-City");
  });
});

describe("tierAtLeast", () => {
  it("returns true for equal tiers", () => {
    expect(tierAtLeast("Village", "Village")).toBe(true);
  });
  it("returns true for higher tier", () => {
    expect(tierAtLeast("Town", "Village")).toBe(true);
  });
  it("returns false for lower tier", () => {
    expect(tierAtLeast("Hamlet", "Village")).toBe(false);
  });
});

describe("countsTowardTier", () => {
  it("excludes roads, walls, and gates", () => {
    expect(countsTowardTier("road")).toBe(false);
    expect(countsTowardTier("wall")).toBe(false);
    expect(countsTowardTier("gate")).toBe(false);
  });

  it("counts real settlement structures", () => {
    for (const t of ["house", "farm", "mill", "bakery", "storehouse", "chapel", "market", "tower", "keep"]) {
      expect(countsTowardTier(t)).toBe(true);
    }
  });
});

describe("TierSystem", () => {
  it("starts at Hamlet", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    expect(localPlayer(sim.state).tier).toBe("Hamlet");
    const snap = sim.getSnapshot(0);
    expect(snap.tier).toBe("Hamlet");
  });

  it("promotes to Village when population crosses threshold (via direct state manipulation)", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    expect(localPlayer(sim.state).tier).toBe("Hamlet");

    localPlayer(sim.state).population = 8;

    runDays(sim, 1);

    expect(localPlayer(sim.state).tier).toBe("Village");
    const snap = sim.getSnapshot(TPD);
    expect(snap.tier).toBe("Village");
  });

  it("pushes a promotion event when tier advances", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    localPlayer(sim.state).population = 8;
    runDays(sim, 1);

    const promotionEvents = sim.state.events.filter((e) => /Village/i.test(e));
    expect(promotionEvents.length).toBeGreaterThan(0);
  });

  it("does not promote when thresholds are not met", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    localPlayer(sim.state).population = 5;
    runDays(sim, 2);
    expect(localPlayer(sim.state).tier).toBe("Hamlet");
  });

  it("promotes to Town when population crosses 20", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    localPlayer(sim.state).population = 20;
    runDays(sim, 1);
    expect(localPlayer(sim.state).tier).toBe("Town");
  });

  it("snapshot tier matches state.tier", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    localPlayer(sim.state).population = 50;
    runDays(sim, 1);
    const snap = sim.getSnapshot(TPD);
    expect(snap.tier).toBe(localPlayer(sim.state).tier);
    expect(snap.tier).toBe("Citadel");
  });

  it("demotion lowers tier but never lowers peakTier (high-water mark)", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    const lp = localPlayer(sim.state);
    let t = 0;
    const tickDays = (n: number): void => {
      for (let i = 0; i < n * TPD; i++) sim.scheduler.tick({ tick: t++ });
    };

    lp.population = 20;
    tickDays(1);
    expect(lp.tier).toBe("Town");
    expect(lp.peakTier).toBe("Town");

    lp.population = 8;
    tickDays(1);
    expect(lp.tier).toBe("Village");
    expect(lp.peakTier).toBe("Town");

    const snap = sim.getSnapshot(t);
    expect(snap.tier).toBe("Village");
    expect(snap.peakTier).toBe("Town");
  });

  it("fires a 'risen' event on promotion and a 'fallen' event on demotion", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    const lp = localPlayer(sim.state);
    let t = 0;
    const tickDays = (n: number): void => {
      for (let i = 0; i < n * TPD; i++) sim.scheduler.tick({ tick: t++ });
    };

    lp.population = 20;
    tickDays(1);
    expect(sim.state.events.some((e) => /risen.*Town/i.test(e))).toBe(true);

    lp.population = 8;
    tickDays(1);
    expect(sim.state.events.some((e) => /fallen.*Village/i.test(e))).toBe(true);
  });
});

describe("TIER_LOCK catalog gating", () => {
  it("TIER_LOCK declares tower locked at Village+", () => {
    expect(TIER_LOCK["tower"]).toBe("Village");
    expect(TIER_LOCK["keep"]).toBe("Town");
  });

  it("tierAtLeast correctly gates locked buildings", () => {
    expect(tierAtLeast("Hamlet", "Village")).toBe(false);
    expect(tierAtLeast("Village", "Village")).toBe(true);
    expect(tierAtLeast("Town", "Town")).toBe(true);
  });
});

describe("save/load round-trip", () => {
  it("loadFromSave reconstructs an identical snapshot after replaying the command log", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    const cx = Math.floor(WORLD_WIDTH / 2);
    const cy = Math.floor(WORLD_HEIGHT / 2);

    sim.commands.enqueue(place("storehouse", cx, cy));
    sim.commands.enqueue(place("farm", cx + 5, cy));
    sim.commands.enqueue(place("mill", cx, cy - 4));
    sim.commands.enqueue(place("bakery", cx - 4, cy));
    sim.commands.enqueue(place("house", cx - 2, cy + 4));
    sim.commands.enqueue(place("house", cx + 1, cy + 4));
    sim.commands.enqueue({
      type: "placeRoad",
      payload: {
        tiles: [
          { x: cx + 3, y: cy },
          { x: cx + 4, y: cy },
          { x: cx, y: cy - 1 },
          { x: cx, y: cy - 2 },
          { x: cx - 1, y: cy },
          { x: cx - 2, y: cy },
          { x: cx, y: cy + 2 },
          { x: cx, y: cy + 3 },
        ],
      },
    });

    const targetTick = 10 * TPD - 1;
    for (let tick = 0; tick < targetTick; tick++) {
      sim.scheduler.tick({ tick });
    }

    const originalSnap = sim.getSnapshot(targetTick);
    const save = sim.serializeSave(targetTick);

    expect(save.commandLog.length).toBeGreaterThan(0);
    expect(save.version).toBe(1);
    expect(save.seed).toBe(SEED);
    expect(save.currentTick).toBe(targetTick);

    const loaded = loadFromSave(save);
    const loadedSnap = loaded.getSnapshot(targetTick);

    expect(loadedSnap.population).toBe(originalSnap.population);
    expect(loadedSnap.popCap).toBe(originalSnap.popCap);
    expect(loadedSnap.buildings.length).toBe(originalSnap.buildings.length);
    expect(loadedSnap.tier).toBe(originalSnap.tier);
    expect(loadedSnap.gameOver).toBe(originalSnap.gameOver);
    expect(loadedSnap.stockpiles).toEqual(originalSnap.stockpiles);
    const origTypes = originalSnap.buildings.map((b) => `${b.type}@${b.x},${b.y}`).sort();
    const loadTypes = loadedSnap.buildings.map((b) => `${b.type}@${b.x},${b.y}`).sort();
    expect(loadTypes).toEqual(origTypes);
  });

  it("serializeSave counts the town's buildings and leaves the roads out", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    const cx = Math.floor(WORLD_WIDTH / 2);
    const cy = Math.floor(WORLD_HEIGHT / 2);
    sim.commands.enqueue(place("storehouse", cx, cy));
    sim.commands.enqueue({
      type: "placeRoad",
      payload: {
        tiles: [
          { x: cx - 3, y: cy },
          { x: cx - 4, y: cy },
        ],
      },
    });
    sim.scheduler.tick({ tick: 0 });

    expect(sim.getBuildings().filter((b) => b.type === "road")).toHaveLength(2);
    expect(sim.serializeSave(0).town).toEqual({ people: 0, buildings: 1 });
  });

  it("serializeSave returns a JSON-serializable object", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TPD });
    const cx = Math.floor(WORLD_WIDTH / 2);
    const cy = Math.floor(WORLD_HEIGHT / 2);
    sim.commands.enqueue(place("storehouse", cx, cy));
    sim.scheduler.tick({ tick: 0 });

    const save = sim.serializeSave(0);
    const json = JSON.stringify(save);
    expect(json).toBeTruthy();
    const parsed: unknown = JSON.parse(json);
    expect(parsed).toMatchObject({ version: 1, seed: SEED });
  });

  it("empty command log load returns a fresh sim in Hamlet state", () => {
    const save = {
      version: 1 as const,
      seed: SEED,
      ticksPerDay: TPD,
      startDay: 0,
      currentTick: 0,
      commandLog: [],
    };
    const sim = loadFromSave(save);
    expect(localPlayer(sim.state).tier).toBe("Hamlet");
    expect(localPlayer(sim.state).population).toBe(0);
  });
});
