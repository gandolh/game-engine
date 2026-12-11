import { describe, it, expect } from "vitest";
import { createRng } from "@engine/core";
import { makeNeed } from "@engine/core/agent";
import { personalityRegistry } from "./registry";
import { VILLAGER_KIND } from "./villager";
import type { HollowDeliberationContext, NeighborView } from "./deliberation-types";
import type { HollowEntity } from "../components";
import { makeSkills, GENE_MAX, GENE_MIN } from "../components";
import { NEED_FOOD, NEED_REST, NEED_WEALTH, SEEK_THRESHOLD_FRACTION } from "../economy";
import { ResourceWorld } from "../world";
import { CommunityRegistry } from "../community";

import "./villager";

const TICKS_PER_DAY = 20;

function makeCtx(tick = 0): HollowDeliberationContext {
  const resources = new ResourceWorld(createRng(1), {
    foodNodeCount: 2,
    materialNodeCount: 2,
    foodNodeMaxStock: 200,
    foodNodeRegenPerTick: 5,
    materialNodeMaxStock: 200,
    materialNodeRegenPerTick: 5,
  });
  const neighbors: readonly NeighborView[] = [
    { id: 2, gx: 5, gy: 5, communityId: null, householdId: 1, materials: 80, food: 80, materialSkill: 0.9 },
  ];
  return {
    tick,
    resources,
    neighbors,
    ticksPerDay: TICKS_PER_DAY,
    communities: new CommunityRegistry(),
    corpses: [],
    sick: [],
    medicMaxTreatmentsPerDay: 3,
  };
}

function makeAgent(): HollowEntity & { id: number } {
  return {
    id: 1,
    agent: { gx: 5, gy: 5, moveTarget: null },
    needs: {
      byKind: {
        [NEED_FOOD]: makeNeed({ value: 5, max: 100, decayPerTick: 0.5 }),
        [NEED_REST]: makeNeed({ value: 100, max: 100, decayPerTick: 0.25 }),
        [NEED_WEALTH]: makeNeed({ value: 0, max: 100, decayPerTick: 0.2 }),
      },
    },
    inventory: { goods: {} },
    intentions: { queue: [] },
    genome: {
      behavior: {
        sociability: GENE_MIN,
        risk: GENE_MAX,
        aggression: GENE_MAX,
        loyalty: GENE_MIN,
        greed: GENE_MAX,
        industriousness: 0.5,
        curiosity: GENE_MIN,
      },
      aptitude: { food: GENE_MAX, material: GENE_MAX },
      appearance: { height: 1, build: 1, skinTone: "skin", hairTone: "hairBrown" },
    },
    relationships: { byId: new Map([[2, 0.05]]) },
    skills: makeSkills(),
    communityId: null,
    householdId: 1,
  };
}

describe("villagerDeliberate: survival still wins over social choice (hollow-06b)", () => {
  it("an agent in a food crisis chooses seek_food, not a social verb, despite an antagonistic genome + an attractive target", () => {
    const agent = makeAgent();
    const ctx = makeCtx();

    const food = agent.needs!.byKind[NEED_FOOD]!;
    expect(food.value / food.max).toBeLessThanOrEqual(SEEK_THRESHOLD_FRACTION);

    const deliberate = personalityRegistry.get(VILLAGER_KIND);
    expect(deliberate).toBeDefined();
    deliberate!(agent, ctx);

    expect(agent.intentions!.queue).toHaveLength(1);
    expect(agent.intentions!.queue[0]!.kind).toBe("seek_food");
  });

  it("the same setup WITHOUT the food crisis lets the (now-attractive) social layer fire instead", () => {
    const agent = makeAgent();
    agent.needs!.byKind[NEED_FOOD]!.value = 100;
    agent.needs!.byKind[NEED_REST]!.value = 100;
    const ctx = makeCtx();

    const deliberate = personalityRegistry.get(VILLAGER_KIND);
    deliberate!(agent, ctx);

    expect(agent.intentions!.queue).toHaveLength(1);
    expect(agent.intentions!.queue[0]!.kind).not.toBe("work");
    expect(agent.intentions!.queue[0]!.data).toHaveProperty("targetId", 2);
  });
});
