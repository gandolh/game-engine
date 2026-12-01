import type { SimContext, System, World, Intention } from "@engine/core";
import { replenishNeed } from "@engine/core/agent";
import type { HollowAgent, HollowEntity, HollowFsmState } from "../components";
import { addGoods, takeGoods, GENE_MAX, practiceSkill } from "../components";
import {
  FOOD_HARVEST_PER_TICK,
  FOOD_VALUE_PER_UNIT,
  GOOD_FOOD,
  GOOD_MATERIALS,
  MATERIAL_HARVEST_PER_TICK,
  NEED_FOOD,
  NEED_REST,
  NEED_WEALTH,
  REST_RECOVER_PER_TICK,
  WEALTH_PER_MATERIAL_UNIT,
} from "../economy";
import type { ResourceWorld } from "../world";
import { SOCIAL_VERB_KINDS, SKILL_MATERIAL, SKILL_FOOD, SKILL_YIELD_BONUS, PRACTICE_RATE } from "../social/constants";
import { JOBS_PRODUCTION_SURPLUS_FRACTION, JOBS_FOOD_WORK_SESSION_TARGET } from "../jobs/constants";
import { CARE_ACT_KINDS } from "../mortality";

const ACT_STATE: HollowFsmState = "ACT";

type ActingAgent = HollowEntity & {
  agent: HollowAgent;
  needs: NonNullable<HollowEntity["needs"]>;
  inventory: NonNullable<HollowEntity["inventory"]>;
  intentions: NonNullable<HollowEntity["intentions"]>;
};

function stepToward(agent: HollowAgent, targetGx: number, targetGy: number): boolean {
  if (agent.gx === targetGx && agent.gy === targetGy) {
    agent.moveTarget = null;
    return true;
  }
  agent.moveTarget = { gx: targetGx, gy: targetGy };
  agent.gx += Math.sign(targetGx - agent.gx);
  agent.gy += Math.sign(targetGy - agent.gy);
  return false;
}

export class HollowActSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly resources: ResourceWorld;

  readonly name = "HollowActSystem";

  constructor(world: World<HollowEntity>, resources: ResourceWorld) {
    this.world = world;
    this.resources = resources;
  }

  run(_ctx: SimContext): void {
    for (const entity of this.world.query("agent", "needs", "inventory", "fsm", "intentions")) {
      if (entity.fsm.current !== ACT_STATE) continue;
      const intention = entity.intentions.queue[0];
      if (!intention) continue;

      switch (intention.kind) {
        case "seek_food":
          this.runSeekFood(entity, intention);
          break;
        case "work":
          this.runWork(entity, intention);
          break;
        case "rest":
          this.runRest(entity);
          break;
        case "goto":
          this.runGoto(entity, intention);
          break;
        default:
          if (!SOCIAL_VERB_KINDS.has(intention.kind) && !CARE_ACT_KINDS.has(intention.kind)) {
            entity.intentions.queue.shift();
          }
      }
    }
  }

  private runSeekFood(entity: ActingAgent, intention: Intention): void {
    const node = this.resources.getNode(intention.data.nodeId as number);
    if (!node) {
      entity.intentions.queue.shift();
      return;
    }
    if (!stepToward(entity.agent, node.gx, node.gy)) {
      entity.agent.currentAction = "walk";
      return;
    }

    const harvested = this.resources.harvest(node.id, FOOD_HARVEST_PER_TICK);
    addGoods(entity.inventory, GOOD_FOOD, harvested);
    const consumed = takeGoods(entity.inventory, GOOD_FOOD, harvested);
    entity.agent.currentAction = "eat";

    const food = entity.needs.byKind[NEED_FOOD];
    if (food) replenishNeed(food, consumed * FOOD_VALUE_PER_UNIT);

    const full = food ? food.value >= food.max : true;
    if (full || harvested === 0) entity.intentions.queue.shift();
  }

  private runWork(entity: ActingAgent, intention: Intention): void {
    const node = this.resources.getNode(intention.data.nodeId as number);
    if (!node) {
      entity.intentions.queue.shift();
      return;
    }
    if (!stepToward(entity.agent, node.gx, node.gy)) {
      entity.agent.currentAction = "walk";
      return;
    }
    entity.agent.currentAction = "work";

    if (node.kind === "food") {
      this.runWorkFood(entity, node.id);
      return;
    }

    const skillLevel = entity.skills?.byKind[SKILL_MATERIAL] ?? 0;
    const yieldMultiplier = 1 + SKILL_YIELD_BONUS * skillLevel;
    const harvested = this.resources.harvest(node.id, MATERIAL_HARVEST_PER_TICK * yieldMultiplier);
    addGoods(entity.inventory, GOOD_MATERIALS, harvested);
    const consumed = takeGoods(entity.inventory, GOOD_MATERIALS, harvested);

    const wealth = entity.needs.byKind[NEED_WEALTH];
    if (wealth) replenishNeed(wealth, consumed * WEALTH_PER_MATERIAL_UNIT);

    if (harvested > 0 && entity.skills) {
      const cap = entity.genome?.aptitude[SKILL_MATERIAL] ?? GENE_MAX;
      practiceSkill(entity.skills, cap, SKILL_MATERIAL, PRACTICE_RATE);
    }

    if (harvested > 0 && (entity.occupation?.role === "material-gatherer" || entity.occupation?.role === "crafter")) {
      addGoods(entity.inventory, GOOD_MATERIALS, harvested * JOBS_PRODUCTION_SURPLUS_FRACTION);
    }

    const full = wealth ? wealth.value >= wealth.max : true;
    if (full || harvested === 0) entity.intentions.queue.shift();
  }

  private runWorkFood(entity: ActingAgent, nodeId: number): void {
    const skillLevel = entity.skills?.byKind[SKILL_FOOD] ?? 0;
    const yieldMultiplier = 1 + SKILL_YIELD_BONUS * skillLevel;
    const harvested = this.resources.harvest(nodeId, FOOD_HARVEST_PER_TICK * yieldMultiplier);
    addGoods(entity.inventory, GOOD_FOOD, harvested);

    if (harvested > 0 && entity.skills) {
      const cap = entity.genome?.aptitude[SKILL_FOOD] ?? GENE_MAX;
      practiceSkill(entity.skills, cap, SKILL_FOOD, PRACTICE_RATE);
    }

    const banked = entity.inventory.goods[GOOD_FOOD] ?? 0;
    if (harvested === 0 || banked >= JOBS_FOOD_WORK_SESSION_TARGET) entity.intentions.queue.shift();
  }

  private runRest(entity: ActingAgent): void {
    entity.agent.currentAction = "rest";
    const rest = entity.needs.byKind[NEED_REST];
    if (rest) replenishNeed(rest, REST_RECOVER_PER_TICK);
    const full = rest ? rest.value >= rest.max : true;
    if (full) entity.intentions.queue.shift();
  }

  private runGoto(entity: ActingAgent, intention: Intention): void {
    const gx = intention.data.gx as number;
    const gy = intention.data.gy as number;
    if (!stepToward(entity.agent, gx, gy)) {
      entity.agent.currentAction = "walk";
      return;
    }
    entity.agent.currentAction = "idle";
    entity.intentions.queue.shift();
  }
}
