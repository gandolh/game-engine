import { describe, it, expect } from "vitest";
import { bootstrapHollowSim, type BootedHollowSim } from "./sim-bootstrap";
import { createChronicle } from "./observe";
import { ONT_JOBS } from "./protocols";
import { GOOD_FOOD, GOOD_MATERIALS } from "./economy";
import type { HollowEntity } from "./components";

const JOBS_ONTOLOGIES: readonly string[] = Object.values(ONT_JOBS);

type Founder = HollowEntity & { id: number };

function formTestCommunity(sim: BootedHollowSim, count: number): { communityId: number; founders: Founder[] } {
  const founders = ([...sim.world.query("agent", "relationships", "communityId", "genome", "occupation")] as Founder[])
    .sort((a, b) => a.id - b.id)
    .slice(0, count);
  const ids = founders.map((e) => e.id);
  const community = sim.communities.form(ids, [], 0);
  for (const founder of founders) {
    founder.communityId = community.id;
    for (const other of founders) {
      if (other === founder) continue;
      founder.relationships!.byId.set(other.id, 0.75);
    }
  }
  return { communityId: community.id, founders };
}

describe("jobs (chunk hollow-14b) wiring — real bootstrapHollowSim", () => {
  it("roles distribute by aptitude (forced-extreme founders + organic loners), and the community stockpile actually accumulates real goods from gatherer production", () => {
    const sim = bootstrapHollowSim({
      seed: 4004,
      ticksPerDay: 20,
      population: 16,
      foodNodeCount: 4,
      materialNodeCount: 4,
      governanceIntervalTicks: 10,
      communityCheckIntervalTicks: 100_000,
      jobsAssignIntervalTicks: 10,
    });
    const chronicle = createChronicle(sim.bus);
    const { communityId, founders } = formTestCommunity(sim, 8);

    const [foodGatherer, materialGatherer, crafter, teacher, caretaker] = founders;
    foodGatherer!.genome!.aptitude = { food: 1, material: 0.1 };
    materialGatherer!.genome!.aptitude = { food: 0.1, material: 1 };
    crafter!.genome!.aptitude = { food: 0.1, material: 0.8 };
    crafter!.genome!.behavior["curiosity"] = 1;
    teacher!.genome!.behavior["curiosity"] = 1;
    teacher!.genome!.behavior["sociability"] = 1;
    teacher!.genome!.behavior["loyalty"] = 0.1;
    caretaker!.genome!.behavior["curiosity"] = 0.1;
    caretaker!.genome!.behavior["sociability"] = 1;
    caretaker!.genome!.behavior["loyalty"] = 1;

    for (let i = 0; i < 250; i++) sim.tick();

    const snapshot = sim.getSnapshot();
    const community = snapshot.communities.find((c) => c.id === communityId);
    expect(community).toBeDefined();
    if (!community) return;

    const byId = new Map(snapshot.agents.map((a) => [a.id, a]));
    expect(byId.get(foodGatherer!.id)?.occupation).toBe("food-gatherer");
    expect(byId.get(materialGatherer!.id)?.occupation).toBe("material-gatherer");
    expect(byId.get(crafter!.id)?.occupation).toBe("crafter");
    expect(byId.get(teacher!.id)?.occupation).toBe("teacher");
    expect(byId.get(caretaker!.id)?.occupation).toBe("caretaker");

    const loners = snapshot.agents.filter((a) => a.communityId === null);
    expect(loners.length).toBeGreaterThan(0);
    for (const loner of loners) expect(loner.occupation).not.toBe("unassigned");

    const totalStockpile = (community.stockpile[GOOD_FOOD] ?? 0) + (community.stockpile[GOOD_MATERIALS] ?? 0);
    expect(totalStockpile).toBeGreaterThan(0);

    const jobsEvents = chronicle.events().filter((e) => JOBS_ONTOLOGIES.includes(e.ontology));
    expect(jobsEvents.length).toBeGreaterThan(0);
    expect(jobsEvents.some((e) => e.ontology === ONT_JOBS.ROLE_CHANGED)).toBe(true);
  });

  it("a real community stockpile shortage measurably shifts a borderline member's assigned role toward the shorted good's gatherer", () => {
    const sim = bootstrapHollowSim({
      seed: 4005,
      ticksPerDay: 20,
      population: 8,
      foodNodeCount: 2,
      materialNodeCount: 2,
      governanceIntervalTicks: 10,
      communityCheckIntervalTicks: 100_000,
      jobsAssignIntervalTicks: 10,
    });
    const { founders, communityId } = formTestCommunity(sim, 5);

    const [swing, ...rest] = founders;
    swing!.genome!.aptitude = { food: 0.55, material: 0.5 };
    for (const other of rest) {
      other.genome!.aptitude = { food: 0.1, material: 0.1 };
      other.genome!.behavior["curiosity"] = 1;
      other.genome!.behavior["sociability"] = 1;
      other.genome!.behavior["loyalty"] = 1;
    }

    for (let i = 0; i < 30; i++) sim.tick();
    const baseline = sim.getSnapshot().agents.find((a) => a.id === swing!.id);
    expect(baseline?.occupation).toBe("food-gatherer");

    const community = sim.communities.get(communityId);
    expect(community).toBeDefined();
    if (!community) return;
    expect(community.leaderId).not.toBeNull();

    community.stockpile[GOOD_MATERIALS] = 0;
    community.stockpile[GOOD_FOOD] = 500;

    sim.tick();

    const after = sim.getSnapshot().agents.find((a) => a.id === swing!.id);
    expect(after?.occupation).toBe("material-gatherer");
  });
});

describe("determinism (chunk hollow-14b's jobs pass)", () => {
  it("byte-identical snapshot sequences for the same seed, with a manually-formed community + diverse genomes exercising jobs", () => {
    function build(): BootedHollowSim {
      const sim = bootstrapHollowSim({
        seed: 6006,
        ticksPerDay: 20,
        population: 10,
        governanceIntervalTicks: 10,
        communityCheckIntervalTicks: 10,
        jobsAssignIntervalTicks: 10,
      });
      const { founders } = formTestCommunity(sim, 5);
      founders[0]!.genome!.aptitude = { food: 1, material: 0.1 };
      founders[1]!.genome!.aptitude = { food: 0.1, material: 1 };
      return sim;
    }
    const a = build();
    const b = build();
    for (let i = 0; i < 150; i++) {
      a.tick();
      b.tick();
      if (i % 17 === 0) {
        expect(a.getSnapshot()).toEqual(b.getSnapshot());
      }
    }
    expect(a.getSnapshot()).toEqual(b.getSnapshot());

    const snapshot = a.getSnapshot();
    expect(snapshot.agents.some((ag) => ag.occupation !== "unassigned")).toBe(true);

    for (let i = 0; i < 10; i++) {
      expect(a.rng.nextU32()).toBe(b.rng.nextU32());
    }
  });
});
