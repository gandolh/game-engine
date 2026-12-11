import type { SimContext, System, World, MessageBus, Intention, With } from "@engine/core";
import { PERFORMATIVE } from "@engine/core/agent";
import type { HollowEntity, HollowFsmState } from "../components";
import { GRAVEYARD_TILE } from "../world";
import { dayPhase } from "../world";
import { ONT_MORTALITY, type BuriedBody, type TreatedBody } from "../protocols";
import { MEDIC_MAX_TREATMENTS_PER_DAY } from "./constants";
import { medicTreatsRemaining, recordMedicTreatment } from "./medic";

const ACT_STATE: HollowFsmState = "ACT";

export const CARE_ACT_KINDS: ReadonlySet<string> = new Set(["collect_corpse", "bury_corpse", "treat"]);

type CareActor = With<HollowEntity, "agent" | "intentions"> & { id: number };

export interface CareActSystemOptions {
  ticksPerDay: number;
  medicMaxTreatmentsPerDay?: number;
}

function chebyshev(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

export class HollowCareActSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly bus: MessageBus;

  readonly name = "HollowCareActSystem";

  private readonly ticksPerDay: number;
  private readonly medicCap: number;

  constructor(world: World<HollowEntity>, bus: MessageBus, opts: CareActSystemOptions) {
    this.world = world;
    this.bus = bus;

    this.ticksPerDay = opts.ticksPerDay;
    this.medicCap = opts.medicMaxTreatmentsPerDay ?? MEDIC_MAX_TREATMENTS_PER_DAY;
  }

  run(ctx: SimContext): void {
    const corpseById = new Map<number, HollowEntity>();
    for (const e of this.world.query("corpse")) {
      if (e.id !== undefined) corpseById.set(e.id, e);
    }
    const agentById = new Map<number, With<HollowEntity, "agent">>();
    for (const e of this.world.query("agent")) {
      if (e.id !== undefined) agentById.set(e.id, e);
    }

    const actors: CareActor[] = [];
    for (const e of this.world.query("agent", "fsm", "intentions")) {
      if (e.id === undefined) continue;
      if (e.fsm.current !== ACT_STATE) continue;
      const top = e.intentions.queue[0];
      if (top && CARE_ACT_KINDS.has(top.kind)) actors.push(e as CareActor);
    }
    actors.sort((a, b) => a.id - b.id);

    for (const actor of actors) {
      const intention = actor.intentions.queue[0];
      if (intention === undefined) continue;
      switch (intention.kind) {
        case "collect_corpse":
          this.runCollect(actor, intention, corpseById);
          break;
        case "bury_corpse":
          this.runBury(actor, corpseById, ctx.tick);
          break;
        case "treat":
          this.runTreat(actor, intention, agentById, ctx.tick);
          break;
      }
      actor.intentions.queue.shift();
    }
  }

  private runCollect(actor: CareActor, intention: Intention, corpseById: Map<number, HollowEntity>): void {
    const pos = actor.agent;
    if (pos.carryingCorpseId != null) return;
    const corpseId = intention.data.corpseId as number | undefined;
    if (corpseId === undefined) return;
    const corpseEntity = corpseById.get(corpseId);
    const corpse = corpseEntity?.corpse;
    if (!corpse || corpse.buried || corpse.carriedBy != null) return;
    if (chebyshev(pos.gx, pos.gy, corpse.gx, corpse.gy) > 1) return;
    corpse.carriedBy = actor.id;
    pos.carryingCorpseId = corpseId;
    pos.currentAction = "work";
  }

  private runBury(actor: CareActor, corpseById: Map<number, HollowEntity>, tick: number): void {
    const pos = actor.agent;
    const corpseId = pos.carryingCorpseId;
    if (corpseId == null) return;
    pos.carryingCorpseId = null;
    if (chebyshev(pos.gx, pos.gy, GRAVEYARD_TILE.gx, GRAVEYARD_TILE.gy) > 1) return;
    const corpseEntity = corpseById.get(corpseId);
    if (!corpseEntity?.corpse) return;
    corpseEntity.corpse.buried = true;
    corpseEntity.corpse.carriedBy = null;
    const deceasedId = corpseEntity.corpse.deceasedId;
    this.world.despawn(corpseEntity);
    pos.currentAction = "work";
    const body: BuriedBody = { corpseId, deceasedId, diggerId: actor.id, tick };
    this.emit(ONT_MORTALITY.BURIED, body as unknown as Record<string, unknown>, tick);
  }

  private runTreat(
    actor: CareActor,
    intention: Intention,
    agentById: Map<number, With<HollowEntity, "agent">>,
    tick: number,
  ): void {
    const pos = actor.agent;
    const dayOfRun = dayPhase(tick, this.ticksPerDay).dayOfRun;
    if (medicTreatsRemaining(actor, dayOfRun, this.medicCap) <= 0) return;
    const patientId = intention.data.patientId as number | undefined;
    if (patientId === undefined) return;
    const patient = agentById.get(patientId);
    const disease = patient?.disease;
    if (!patient || !disease || disease.treated) return;
    if (chebyshev(pos.gx, pos.gy, patient.agent.gx, patient.agent.gy) > 1) return;
    disease.treated = true;
    recordMedicTreatment(actor, dayOfRun);
    pos.currentAction = "help";
    const body: TreatedBody = { medicId: actor.id, patientId, tick };
    this.emit(ONT_MORTALITY.TREATED, body as unknown as Record<string, unknown>, tick);
  }

  private emit(ontology: string, body: Record<string, unknown>, tick: number): void {
    this.bus.send({ performative: PERFORMATIVE.INFORM, ontology, sender: "world", recipient: "broadcast", body }, tick);
  }
}
