import type { Rng, World } from "@engine/core";
import { makeNeed } from "@engine/core/agent";
import { GRID_SIZE } from "./world";
import type { HollowEntity } from "./components";
import { makeSkills, makeFeud, makeOccupation } from "./components";
import { VILLAGER_KIND } from "./agents";
import { randomGenome } from "./family/genetics";
import { STAGE_CHILD_ADULT_TICKS, STAGE_ADULT_ELDER_TICKS } from "./family/constants";
import type { LineageRegistry } from "./lineage";
import {
  DECAY_RATE_JITTER_MAX,
  DECAY_RATE_JITTER_MIN,
  FOOD_DECAY_PER_TICK,
  NEED_BELONGING,
  NEED_FOOD,
  NEED_REST,
  NEED_SAFETY,
  NEED_WEALTH,
  BELONGING_DECAY_PER_TICK,
  REST_DECAY_PER_TICK,
  SAFETY_DECAY_PER_TICK,
  WEALTH_DECAY_PER_TICK,
} from "./economy";

export interface SpawnPopulationOptions {
  population: number;
  lineage: LineageRegistry;
  childAdultTicks?: number;
  adultElderTicks?: number;
}

export function spawnPopulation(world: World<HollowEntity>, rng: Rng, opts: SpawnPopulationOptions): void {
  const positionRng = rng.fork("population-positions");
  const rateRng = rng.fork("population-rates");
  const genomeRng = rng.fork("population-genomes");
  const lifecycleRng = rng.fork("population-lifecycle");

  const childAdultTicks = opts.childAdultTicks ?? STAGE_CHILD_ADULT_TICKS;
  const adultElderTicks = opts.adultElderTicks ?? STAGE_ADULT_ELDER_TICKS;
  const halfBandCeiling = Math.max(
    childAdultTicks + 1,
    childAdultTicks + Math.floor((adultElderTicks - childAdultTicks) / 2),
  );

  for (let i = 0; i < opts.population; i++) {
    const gx = positionRng.int(0, GRID_SIZE);
    const gy = positionRng.int(0, GRID_SIZE);
    const jitter = (): number => rateRng.range(DECAY_RATE_JITTER_MIN, DECAY_RATE_JITTER_MAX);
    const genome = randomGenome(genomeRng);
    const ageTicks = lifecycleRng.int(childAdultTicks, halfBandCeiling);

    const spawned = world.spawn({
      agent: { gx, gy, moveTarget: null, currentAction: "idle" },
      needs: {
        byKind: {
          [NEED_FOOD]: makeNeed({ decayPerTick: FOOD_DECAY_PER_TICK * jitter() }),
          [NEED_REST]: makeNeed({ decayPerTick: REST_DECAY_PER_TICK * jitter() }),
          [NEED_WEALTH]: makeNeed({ decayPerTick: WEALTH_DECAY_PER_TICK * jitter() }),
          [NEED_SAFETY]: makeNeed({ decayPerTick: SAFETY_DECAY_PER_TICK }),
          [NEED_BELONGING]: makeNeed({ decayPerTick: BELONGING_DECAY_PER_TICK }),
        },
      },
      inventory: { goods: {} },
      fsm: { current: "PERCEIVE", enteredTick: 0 },
      beliefs: { data: {}, revision: 0 },
      desires: { data: {} },
      intentions: { queue: [] },
      personality: { kind: VILLAGER_KIND },
      inbox: { messages: [] },
      relationships: { byId: new Map() },
      communityId: null,
      genome,
      lifecycle: { birthTick: 0, ageTicks, stage: "adult" },
      householdId: null,
      skills: makeSkills(),
      feud: makeFeud(),
      occupation: makeOccupation(),
    } satisfies HollowEntity);

    if (spawned.id !== undefined) {
      opts.lineage.record({ id: spawned.id, genome, parents: null, birthTick: 0 });
    }
  }
}
