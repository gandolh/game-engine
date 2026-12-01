import { enterState, type SimContext, type System, type World, type MessageBus } from "@engine/core";
import { PERFORMATIVE, needIsDepleted } from "@engine/core/agent";
import type { HollowEntity, HollowFsmState } from "../components";
import { NEED_FOOD, STARVATION_TICKS } from "../economy";
import { ONT_STARVATION, type StarvationOnsetBody } from "../protocols";

const PERCEIVE_STATE: HollowFsmState = "PERCEIVE";
const ACT_STATE: HollowFsmState = "ACT";

export class HollowPerceiveSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly bus: MessageBus;

  readonly name = "HollowPerceiveSystem";

  constructor(world: World<HollowEntity>, bus: MessageBus) {
    this.world = world;
    this.bus = bus;
  }

  run(ctx: SimContext): void {
    for (const entity of this.world.query("needs", "fsm", "beliefs", "intentions")) {
      if (entity.agent) entity.agent.currentAction = "idle";
      this.updateStarvation(entity, ctx);

      if (entity.fsm.current === ACT_STATE && entity.intentions.queue.length === 0) {
        enterState(entity.fsm, PERCEIVE_STATE, ctx.tick);
      }
    }
  }

  private updateStarvation(
    entity: {
      id?: number;
      needs: NonNullable<HollowEntity["needs"]>;
      beliefs: NonNullable<HollowEntity["beliefs"]>;
    },
    ctx: SimContext,
  ): void {
    const food = entity.needs.byKind[NEED_FOOD];
    if (!food) return;

    const priorTicks = (entity.beliefs.data.foodDepletedTicks as number | undefined) ?? 0;
    const depletedTicks = needIsDepleted(food) ? priorTicks + 1 : 0;
    entity.beliefs.data.foodDepletedTicks = depletedTicks;

    const wasStarving = entity.beliefs.data.starving === true;
    const isStarving = depletedTicks >= STARVATION_TICKS;
    if (isStarving === wasStarving) return;

    entity.beliefs.data.starving = isStarving;
    entity.beliefs.revision += 1;

    if (isStarving && entity.id !== undefined) {
      const body: StarvationOnsetBody = { agentId: entity.id, tick: ctx.tick };
      this.bus.send(
        {
          performative: PERFORMATIVE.INFORM,
          ontology: ONT_STARVATION.ONSET,
          sender: entity.id,
          recipient: "broadcast",
          body: body as unknown as Record<string, unknown>,
        },
        ctx.tick,
      );
    }
  }
}
