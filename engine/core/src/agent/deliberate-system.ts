import type { SimContext, System } from "../sim";
import type { World, EngineEntity, With } from "../ecs";
import { enterState, type FsmState } from "../ecs/components";
import type { DeliberationContext, PersonalityRegistry } from "./registry";

type FsmStateOf<E extends EngineEntity> = NonNullable<E["fsm"]> extends FsmState<infer S> ? S : string;

type DeliberativeAgent<E extends EngineEntity> = With<E, "fsm" | "personality" | "intentions" | "beliefs" | "desires">;

export interface DeliberateSystemOptions<E extends EngineEntity, Ctx = DeliberationContext> {
  /** Where `personality.kind` deliberators are looked up. */
  registry: PersonalityRegistry<E, Ctx>;
  /** State an agent must be in to be deliberated (e.g. "PERCEIVE"). */
  perceiveState: FsmStateOf<E>;
  /** State an agent is advanced to after deliberation (e.g. "ACT"). */
  actState: FsmStateOf<E>;
  /** Optional per-agent skip (e.g. skip a human-controlled agent). */
  shouldSkip?: (agent: DeliberativeAgent<E>) => boolean;
  /** Builds the context passed to each deliberator. Defaults to `{ tick }`. */
  makeContext?: (ctx: SimContext) => Ctx;
  /** System name (defaults to "DeliberateSystem"). */
  name?: string;
}

export function createDeliberateSystem<E extends EngineEntity, Ctx = DeliberationContext>(
  world: World<E>,
  opts: DeliberateSystemOptions<E, Ctx>,
): System {
  const { registry, perceiveState, actState, shouldSkip } = opts;
  const makeContext = opts.makeContext ?? ((ctx: SimContext): Ctx => ({ tick: ctx.tick }) as unknown as Ctx);
  const name = opts.name ?? "DeliberateSystem";

  return {
    name,
    run(ctx: SimContext): void {
      const agents = world.query("fsm", "personality", "intentions", "beliefs", "desires");
      for (const agent of agents) {
        const { fsm, personality, intentions } = agent;
        if (fsm === undefined || personality === undefined || intentions === undefined) {
          throw new Error(
            `${name}: agent ${String(agent.id)} matched the query without its fsm, personality or intentions`,
          );
        }
        if (fsm.current !== perceiveState) continue;
        if (shouldSkip?.(agent)) continue;

        const fn = registry.get(personality.kind);
        if (fn) {
          fn(agent, makeContext(ctx));
        } else {
          intentions.queue.length = 0;
        }
        enterState(fsm, actState, ctx.tick);
      }
    },
  };
}
