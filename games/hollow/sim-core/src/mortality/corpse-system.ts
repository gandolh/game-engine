import type { SimContext, System, World, MessageBus, Rng } from "@engine/core";
import { PERFORMATIVE } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { makeDisease } from "../components";
import { ONT_MORTALITY, type InfectedBody } from "../protocols";
import { CORPSE_ROT_DELAY_DAYS, DISEASE_SPREAD_RADIUS, DISEASE_INFECT_PROB_PER_TICK, daysToTicks } from "./constants";

export interface CorpseSystemOptions {
  ticksPerDay: number;
  rotDelayDays?: number;
  spreadRadius?: number;
  infectProbPerTick?: number;
}

interface LivingView {
  readonly id: number;
  readonly gx: number;
  readonly gy: number;
  readonly entity: HollowEntity;
}

type CorpseEntity = HollowEntity & { id: number; corpse: NonNullable<HollowEntity["corpse"]> };

export class HollowCorpseSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly bus: MessageBus;
  private readonly spreadRng: Rng;

  readonly name = "HollowCorpseSystem";

  private readonly ticksPerDay: number;
  private readonly rotDelayDays: number;
  private readonly spreadRadius: number;
  private readonly infectProbPerTick: number;

  constructor(world: World<HollowEntity>, bus: MessageBus, spreadRng: Rng, opts: CorpseSystemOptions) {
    this.world = world;
    this.bus = bus;
    this.spreadRng = spreadRng;

    this.ticksPerDay = opts.ticksPerDay;
    this.rotDelayDays = opts.rotDelayDays ?? CORPSE_ROT_DELAY_DAYS;
    this.spreadRadius = opts.spreadRadius ?? DISEASE_SPREAD_RADIUS;
    this.infectProbPerTick = opts.infectProbPerTick ?? DISEASE_INFECT_PROB_PER_TICK;
  }

  run(ctx: SimContext): void {
    const corpses: CorpseEntity[] = [];
    for (const e of this.world.query("corpse")) {
      if ((e as CorpseEntity).id === undefined) continue;
      corpses.push(e as CorpseEntity);
    }
    if (corpses.length === 0) return;
    corpses.sort((a, b) => a.id - b.id);

    const posById = new Map<number, { gx: number; gy: number }>();
    const living: LivingView[] = [];
    const infected = new Set<number>();
    for (const e of this.world.query("agent")) {
      if (e.id === undefined) continue;
      posById.set(e.id, { gx: e.agent.gx, gy: e.agent.gy });
      living.push({ id: e.id, gx: e.agent.gx, gy: e.agent.gy, entity: e });
      if (e.disease) infected.add(e.id);
    }
    living.sort((a, b) => a.id - b.id);

    const rotDelayTicks = daysToTicks(this.rotDelayDays, this.ticksPerDay);

    for (const c of corpses) {
      const corpse = c.corpse;

      if (corpse.carriedBy != null) {
        const carrierPos = posById.get(corpse.carriedBy);
        if (carrierPos) {
          corpse.gx = carrierPos.gx;
          corpse.gy = carrierPos.gy;
        } else {
          corpse.carriedBy = null;
        }
      }

      if (!corpse.buried && !corpse.rotting && corpse.carriedBy == null) {
        if (ctx.tick - corpse.diedTick >= rotDelayTicks) corpse.rotting = true;
      }

      if (!corpse.rotting || corpse.carriedBy != null) continue;
      for (const cand of living) {
        if (infected.has(cand.id)) continue;
        if (Math.max(Math.abs(cand.gx - corpse.gx), Math.abs(cand.gy - corpse.gy)) > this.spreadRadius) continue;
        if (this.spreadRng.nextFloat() < this.infectProbPerTick) {
          this.world.addComponent(cand.entity, "disease", makeDisease(ctx.tick));
          infected.add(cand.id);
          const body: InfectedBody = { agentId: cand.id, sourceCorpseId: c.id, tick: ctx.tick };
          this.emit(ONT_MORTALITY.INFECTED, body as unknown as Record<string, unknown>, ctx.tick);
        }
      }
    }
  }

  private emit(ontology: string, body: Record<string, unknown>, tick: number): void {
    this.bus.send({ performative: PERFORMATIVE.INFORM, ontology, sender: "world", recipient: "broadcast", body }, tick);
  }
}
