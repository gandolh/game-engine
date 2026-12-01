import { describe, it, expect } from "vitest";
import { bootstrapHollowSim, type HollowSimOptions } from "./sim-bootstrap";

const STABLE_LIFECYCLE: Partial<HollowSimOptions> = {
  childAdultTicks: 15,
  adultElderTicks: 200,
  oldAgeHazardBase: 0.006,
  oldAgeHazardPerTick: 0.0012,
  oldAgeHazardMax: 0.2,
  starvationDeathTicks: 120,
  pairbondTrustThreshold: 0.55,
  pairbondCompatThreshold: 0.2,
  pairbondProximityTiles: 12,
  birthWindowTicks: 20,
  birthChance: 0.6,
  birthFoodSecurityFraction: 0.3,
  gestationTicks: 10,
  birthPerCapitaFoodTarget: 6,
  foodNodeCount: 10,
  foodNodeMaxStock: 200,
  foodNodeRegenPerTick: 12,
  diseaseInfectProbPerTick: 0,
};

const START_POP = 16;
const RUNAWAY_CAP = START_POP * 8;

describe("pair-bonding, reproduction, genetics & death emerge from the real villager-driven sim (chunk hollow-05)", () => {
  it("population self-limits into a bounded, persistent band — with real births, deaths and multi-generation dynasties — across 2 seeds", () => {
    for (const seed of [33, 101]) {
      const sim = bootstrapHollowSim({ seed, ticksPerDay: 20, population: START_POP, ...STABLE_LIFECYCLE });
      let sawBirth = false;
      let sawDeath = false;
      for (let i = 0; i < 1200; i++) {
        sim.tick();
        const snap = sim.getSnapshot();
        expect(snap.aliveCount).toBeGreaterThan(0);
        expect(snap.aliveCount).toBeLessThan(RUNAWAY_CAP);
        if (snap.bornCount > 0) sawBirth = true;
        if (snap.diedCount > 0) sawDeath = true;
      }
      expect(sawBirth).toBe(true);
      expect(sawDeath).toBe(true);
      expect(sim.lineage.generationsOfDescent()).toBeGreaterThanOrEqual(2);
      const nonFounder = sim.lineage.all().find((e) => e.parents !== null);
      expect(nonFounder).toBeDefined();
      expect(nonFounder!.genome.appearance).toBeDefined();
    }
  }, 20_000);

  it("reproduction is coupled to food scarcity: a food-rich town out-breeds an otherwise-identical food-scarce one", () => {
    const common = { ticksPerDay: 20, population: START_POP, ...STABLE_LIFECYCLE };
    let richBorn = 0;
    let scarceBorn = 0;
    for (const seed of [7, 202]) {
      const rich = bootstrapHollowSim({ ...common, seed, foodNodeCount: 12, foodNodeRegenPerTick: 16 });
      const scarce = bootstrapHollowSim({ ...common, seed, foodNodeCount: 6, foodNodeRegenPerTick: 5 });
      for (let i = 0; i < 700; i++) {
        rich.tick();
        scarce.tick();
      }
      richBorn += rich.getSnapshot().bornCount;
      scarceBorn += scarce.getSnapshot().bornCount;
    }
    expect(richBorn).toBeGreaterThan(0);
    expect(richBorn).toBeGreaterThan(scarceBorn * 2);
  });

  it("the snapshot's new fields (ageTicks/stage/householdId/appearance/bornCount/diedCount/householdCount) are populated and internally consistent", () => {
    const sim = bootstrapHollowSim({ seed: 44, ticksPerDay: 20, population: 12, ...STABLE_LIFECYCLE });
    for (let i = 0; i < 800; i++) sim.tick();
    const snap = sim.getSnapshot();

    expect(snap.agents.length).toBeGreaterThan(0);
    for (const a of snap.agents) {
      expect(a.ageTicks).toBeGreaterThanOrEqual(0);
      expect(["child", "adult", "elder"]).toContain(a.stage);
      expect(typeof a.appearance.height).toBe("number");
      expect(typeof a.appearance.build).toBe("number");
      expect(typeof a.appearance.skinTone).toBe("string");
      expect(typeof a.appearance.hairTone).toBe("string");
      if (a.householdId !== null) {
        expect(sim.households.get(a.householdId)).toBeDefined();
      }
    }
    expect(snap.bornCount).toBeGreaterThanOrEqual(0);
    expect(snap.diedCount).toBeGreaterThanOrEqual(0);
    expect(snap.householdCount).toBe(sim.households.all().length);
  });
});

describe("determinism (chunk hollow-05's genetics/pairbond/reproduction/lifecycle systems)", () => {
  it("byte-identical snapshot sequences for the same seed, including births/deaths/genomes", () => {
    const opts: HollowSimOptions = { seed: 555, ticksPerDay: 20, population: START_POP, ...STABLE_LIFECYCLE };
    const a = bootstrapHollowSim(opts);
    const b = bootstrapHollowSim(opts);
    for (let i = 0; i < 800; i++) {
      a.tick();
      b.tick();
      if (i % 53 === 0) {
        expect(a.getSnapshot()).toEqual(b.getSnapshot());
      }
    }
    const snapA = a.getSnapshot();
    const snapB = b.getSnapshot();
    expect(snapA).toEqual(snapB);
    expect(snapA.bornCount).toBeGreaterThan(0);
    expect(snapA.diedCount).toBeGreaterThan(0);
    expect(a.lineage.all()).toEqual(b.lineage.all());
    for (let i = 0; i < 10; i++) {
      expect(a.rng.nextU32()).toBe(b.rng.nextU32());
    }
  });
});
