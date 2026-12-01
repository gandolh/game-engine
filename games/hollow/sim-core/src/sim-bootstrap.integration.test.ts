import { describe, it, expect } from "vitest";
import { bootstrapHollowSim } from "./sim-bootstrap";
import { NEED_FOOD } from "./economy";

describe("bootstrapHollowSim — real substrate behavior (chunk hollow-03)", () => {
  it("a lone agent's food need decays, then rises once it starts harvesting; the node's stock drops by what was harvested", () => {
    const sim = bootstrapHollowSim({
      seed: 0x1a1103,
      ticksPerDay: 20,
      population: 1,
      foodNodeCount: 1,
      materialNodeCount: 0,
      foodNodeRegenPerTick: 1,
      jobsAssignIntervalTicks: 10_000,
    });

    const foodNode = sim.resources.nodes[0]!;
    const initialStock = foodNode.stock;

    const [agent] = [...sim.world.query("agent", "needs")];
    agent!.agent.gx = foodNode.gx;
    agent!.agent.gy = foodNode.gy;

    const foodOverTime: number[] = [];
    const stockOverTime: number[] = [];
    for (let i = 0; i < 250; i++) {
      sim.tick();
      foodOverTime.push(agent!.needs.byKind[NEED_FOOD]!.value);
      stockOverTime.push(foodNode.stock);
    }

    const minFood = Math.min(...foodOverTime);
    const minIndex = foodOverTime.indexOf(minFood);
    expect(minFood).toBeLessThan(100);
    expect(foodOverTime[foodOverTime.length - 1]).toBeGreaterThan(minFood);
    expect(minIndex).toBeLessThan(foodOverTime.length - 1);

    expect(Math.min(...stockOverTime)).toBeLessThan(initialStock);

    const snapshot = sim.getSnapshot();
    expect(snapshot.aliveCount).toBe(1);
    expect(snapshot.resourceNodes).toHaveLength(1);
    expect(snapshot.agents).toHaveLength(1);
    expect(snapshot.agents[0]!.inventory.food ?? 0).toBeGreaterThanOrEqual(0);
  });

  it("needs decay every tick for an agent with nothing to do (no nodes at all)", () => {
    const sim = bootstrapHollowSim({
      seed: 5,
      ticksPerDay: 20,
      population: 1,
      foodNodeCount: 0,
      materialNodeCount: 0,
    });
    const [agent] = [...sim.world.query("needs")];
    const startFood = agent!.needs.byKind[NEED_FOOD]!.value;

    for (let i = 0; i < 10; i++) sim.tick();

    const endFood = agent!.needs.byKind[NEED_FOOD]!.value;
    expect(endFood).toBeLessThan(startFood);
  });
});
