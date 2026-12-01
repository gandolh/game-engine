import type { SimContext, System } from "../sim";
import type { World, EngineEntity } from "../ecs";
import { decayNeed, type Needs } from "./needs";

export interface NeedsDecaySystemOptions<E extends EngineEntity> {
  /** Component key to filter agents by (e.g. "needs"). */
  component: keyof E & string;
  /** Extracts the Needs bag from an agent (usually `(a) => a.needs`). */
  needsOf: (agent: E) => Needs | undefined;
  /** System name (defaults to "NeedsDecaySystem"). */
  name?: string;
}

export function createNeedsDecaySystem<E extends EngineEntity>(
  world: World<E>,
  opts: NeedsDecaySystemOptions<E>,
): System {
  const { component, needsOf } = opts;
  const name = opts.name ?? "NeedsDecaySystem";
  return {
    name,
    run(_ctx: SimContext): void {
      for (const agent of world.query(component)) {
        const needs = needsOf(agent);
        if (!needs) continue;
        for (const kind of Object.keys(needs.byKind)) {
          decayNeed(needs.byKind[kind]!);
        }
      }
    },
  };
}
