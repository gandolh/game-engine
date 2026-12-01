import { describe, it, expect } from "vitest";
import { World, createRng } from "@engine/core";
import { makeNeed } from "@engine/core/agent";
import type { HollowEntity, Genome } from "../components";
import { NEED_WEALTH, MATERIAL_HARVEST_PER_TICK, WEALTH_PER_MATERIAL_UNIT } from "../economy";
import { ResourceWorld } from "../world";
import { HollowActSystem } from "./act";

type Agent = HollowEntity & { id: number };

function flatGenome(materialAptitude: number): Genome {
  return {
    behavior: {},
    aptitude: { food: 0, material: materialAptitude },
    appearance: { height: 1, build: 1, skinTone: "skin", hairTone: "hairBlack" },
  };
}

function spawnWorker(
  world: World<HollowEntity>,
  nodeId: number,
  gx: number,
  gy: number,
  skillLevel: number,
  aptitude: number,
): Agent {
  return world.spawn({
    agent: { gx, gy, moveTarget: null },
    needs: { byKind: { [NEED_WEALTH]: makeNeed({ value: 0, max: 1_000_000, decayPerTick: 0 }) } },
    inventory: { goods: {} },
    fsm: { current: "ACT", enteredTick: 0 },
    intentions: { queue: [{ kind: "work", data: { nodeId }, priority: 10 }] },
    skills: { byKind: { food: 0, material: skillLevel } },
    genome: flatGenome(aptitude),
  } satisfies HollowEntity) as Agent;
}

describe("HollowActSystem's runWork: material skill -> production wiring (chunk hollow-06a)", () => {
  it("a higher-skill agent harvests strictly more materials per work tick than a zero-skill agent, holding the node constant", () => {
    const resources = new ResourceWorld(createRng(1), {
      foodNodeCount: 0,
      materialNodeCount: 2,
      foodNodeMaxStock: 0,
      foodNodeRegenPerTick: 0,
      materialNodeMaxStock: 1_000_000,
      materialNodeRegenPerTick: 0,
    });
    const [nodeA, nodeB] = resources.nodes;
    const world = new World<HollowEntity>();
    const act = new HollowActSystem(world, resources);

    const zeroSkill = spawnWorker(world, nodeA!.id, nodeA!.gx, nodeA!.gy, 0, 1);
    const highSkill = spawnWorker(world, nodeB!.id, nodeB!.gx, nodeB!.gy, 1, 1);

    act.run({ tick: 0 });

    const zeroWealth = zeroSkill.needs!.byKind[NEED_WEALTH]!.value;
    const highWealth = highSkill.needs!.byKind[NEED_WEALTH]!.value;
    expect(highWealth).toBeGreaterThan(zeroWealth);
    expect(zeroWealth).toBeCloseTo(MATERIAL_HARVEST_PER_TICK * WEALTH_PER_MATERIAL_UNIT, 6);
    expect(highWealth).toBeCloseTo(MATERIAL_HARVEST_PER_TICK * 1.5 * WEALTH_PER_MATERIAL_UNIT, 6);
  });

  it("practice raises the material skill toward its aptitude cap over several work ticks, and never overshoots the cap", () => {
    const resources = new ResourceWorld(createRng(2), {
      foodNodeCount: 0,
      materialNodeCount: 1,
      foodNodeMaxStock: 0,
      foodNodeRegenPerTick: 0,
      materialNodeMaxStock: 1_000_000,
      materialNodeRegenPerTick: 0,
    });
    const node = resources.nodes[0]!;
    const world = new World<HollowEntity>();
    const act = new HollowActSystem(world, resources);

    const cap = 0.6;
    const worker = spawnWorker(world, node.id, node.gx, node.gy, 0, cap);

    let previous = 0;
    for (let tick = 0; tick < 100; tick++) {
      act.run({ tick });
      const current = worker.skills!.byKind["material"]!;
      expect(current).toBeGreaterThanOrEqual(previous);
      expect(current).toBeLessThanOrEqual(cap);
      previous = current;
    }
    expect(previous).toBeGreaterThan(0.5);
    expect(previous).toBeLessThanOrEqual(cap);
  });

  it("an agent with no genome falls back to GENE_MAX as its practice cap and to zero skill bonus (defensive, not a throw)", () => {
    const resources = new ResourceWorld(createRng(3), {
      foodNodeCount: 0,
      materialNodeCount: 1,
      foodNodeMaxStock: 0,
      foodNodeRegenPerTick: 0,
      materialNodeMaxStock: 1_000_000,
      materialNodeRegenPerTick: 0,
    });
    const node = resources.nodes[0]!;
    const world = new World<HollowEntity>();
    const act = new HollowActSystem(world, resources);

    const worker = world.spawn({
      agent: { gx: node.gx, gy: node.gy, moveTarget: null },
      needs: { byKind: { [NEED_WEALTH]: makeNeed({ value: 0, max: 1_000_000, decayPerTick: 0 }) } },
      inventory: { goods: {} },
      fsm: { current: "ACT", enteredTick: 0 },
      intentions: { queue: [{ kind: "work", data: { nodeId: node.id }, priority: 10 }] },
    } satisfies HollowEntity) as Agent;

    expect(() => act.run({ tick: 0 })).not.toThrow();
    const wealth = worker.needs!.byKind[NEED_WEALTH]!.value;
    expect(wealth).toBeCloseTo(MATERIAL_HARVEST_PER_TICK * WEALTH_PER_MATERIAL_UNIT, 6);
  });
});
