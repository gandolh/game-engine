import type { SimContext, System, World, MessageBus, AgentMessage } from "@engine/core";
import { PERFORMATIVE } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { makeFeud } from "../components";
import {
  ONT_SOCIAL,
  ONT_FEUD,
  type StealDetectedBody,
  type SabotageBody,
  type AttackBody,
  type RumorBody,
} from "../protocols";
import {
  FEUD_MAX,
  FEUD_INCREMENT_ATTACK,
  FEUD_INCREMENT_SABOTAGE,
  FEUD_INCREMENT_STEAL,
  FEUD_INCREMENT_RUMOR,
  FEUD_DECAY_PER_TICK,
  FEUD_RECONCILE_REDUCTION,
  FEUD_START_THRESHOLD,
  FEUD_RECONCILE_THRESHOLD,
} from "./feud-constants";

export interface FeudSystemOptions {
  feudMax?: number;
  feudIncrementAttack?: number;
  feudIncrementSabotage?: number;
  feudIncrementSteal?: number;
  feudIncrementRumor?: number;
  feudDecayPerTick?: number;
  feudReconcileReduction?: number;
  feudStartThreshold?: number;
  feudReconcileThreshold?: number;
}

type FeudEntity = HollowEntity & { id: number };

interface HarmEvent {
  actorId: number;
  targetId: number;
  increment: number;
}

interface CoopEvent {
  actorId: number;
  targetId: number;
}

function ensureFeud(entity: HollowEntity): NonNullable<HollowEntity["feud"]> {
  if (!entity.feud) entity.feud = makeFeud();
  return entity.feud;
}

function dyadKey(holderId: number, towardId: number): string {
  return `${holderId}:${towardId}`;
}

export class HollowFeudSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly bus: MessageBus;

  readonly name = "HollowFeudSystem";

  private readonly feudMax: number;
  private readonly incrementAttack: number;
  private readonly incrementSabotage: number;
  private readonly incrementSteal: number;
  private readonly incrementRumor: number;
  private readonly decayPerTick: number;
  private readonly reconcileReduction: number;
  private readonly startThreshold: number;
  private readonly reconcileThreshold: number;

  private pendingHarm: HarmEvent[] = [];
  private pendingCoop: CoopEvent[] = [];
  private readonly activeFeuds = new Set<string>();

  constructor(world: World<HollowEntity>, bus: MessageBus, opts: FeudSystemOptions = {}) {
    this.world = world;
    this.bus = bus;

    this.feudMax = opts.feudMax ?? FEUD_MAX;
    this.incrementAttack = opts.feudIncrementAttack ?? FEUD_INCREMENT_ATTACK;
    this.incrementSabotage = opts.feudIncrementSabotage ?? FEUD_INCREMENT_SABOTAGE;
    this.incrementSteal = opts.feudIncrementSteal ?? FEUD_INCREMENT_STEAL;
    this.incrementRumor = opts.feudIncrementRumor ?? FEUD_INCREMENT_RUMOR;
    this.decayPerTick = opts.feudDecayPerTick ?? FEUD_DECAY_PER_TICK;
    this.reconcileReduction = opts.feudReconcileReduction ?? FEUD_RECONCILE_REDUCTION;
    this.startThreshold = opts.feudStartThreshold ?? FEUD_START_THRESHOLD;
    this.reconcileThreshold = opts.feudReconcileThreshold ?? FEUD_RECONCILE_THRESHOLD;

    bus.subscribeOntology(ONT_SOCIAL.STEAL_DETECTED, (msg: AgentMessage) => {
      const body = msg.body as unknown as StealDetectedBody;
      this.pendingHarm.push({ actorId: body.actorId, targetId: body.targetId, increment: this.incrementSteal });
    });
    bus.subscribeOntology(ONT_SOCIAL.SABOTAGE, (msg: AgentMessage) => {
      const body = msg.body as unknown as SabotageBody;
      if (!body.detected) return;
      this.pendingHarm.push({ actorId: body.actorId, targetId: body.targetId, increment: this.incrementSabotage });
    });
    bus.subscribeOntology(ONT_SOCIAL.ATTACK, (msg: AgentMessage) => {
      const body = msg.body as unknown as AttackBody;
      this.pendingHarm.push({ actorId: body.actorId, targetId: body.targetId, increment: this.incrementAttack });
    });
    bus.subscribeOntology(ONT_SOCIAL.RUMOR, (msg: AgentMessage) => {
      const body = msg.body as unknown as RumorBody;
      this.pendingHarm.push({ actorId: body.actorId, targetId: body.targetId, increment: this.incrementRumor });
    });

    bus.subscribeOntology(ONT_SOCIAL.GIFT, (msg: AgentMessage) => this.recordCoop(msg));
    bus.subscribeOntology(ONT_SOCIAL.HELP, (msg: AgentMessage) => this.recordCoop(msg));
    bus.subscribeOntology(ONT_SOCIAL.TEACH, (msg: AgentMessage) => this.recordCoop(msg));
    bus.subscribeOntology(ONT_SOCIAL.TRADE, (msg: AgentMessage) => {
      if (msg.body["accepted"] !== true) return;
      const actorId = msg.body["actorId"] as number;
      const targetId = msg.body["targetId"] as number;
      this.pendingCoop.push({ actorId, targetId });
      this.pendingCoop.push({ actorId: targetId, targetId: actorId });
    });
  }

  private recordCoop(msg: AgentMessage): void {
    this.pendingCoop.push({ actorId: msg.body["actorId"] as number, targetId: msg.body["targetId"] as number });
  }

  run(ctx: SimContext): void {
    const byId = new Map<number, FeudEntity>();
    for (const e of this.world.query("agent")) {
      byId.set((e as FeudEntity).id, e as FeudEntity);
    }

    const harm = this.pendingHarm;
    this.pendingHarm = [];
    const coop = this.pendingCoop;
    this.pendingCoop = [];

    for (const event of harm) {
      if (event.actorId === event.targetId) continue;
      const holder = byId.get(event.targetId);
      if (!holder) continue;
      const feud = ensureFeud(holder);
      const current = feud.byId.get(event.actorId) ?? 0;
      const next = Math.min(this.feudMax, current + event.increment);
      feud.byId.set(event.actorId, next);
      if (next < this.startThreshold) continue;

      const key = dyadKey(event.targetId, event.actorId);
      if (this.activeFeuds.has(key)) {
        this.emit(
          ONT_FEUD.ESCALATED,
          { holderId: event.targetId, towardId: event.actorId, grudge: next, tick: ctx.tick },
          ctx.tick,
        );
      } else {
        this.activeFeuds.add(key);
        this.emit(
          ONT_FEUD.STARTED,
          { holderId: event.targetId, towardId: event.actorId, grudge: next, tick: ctx.tick },
          ctx.tick,
        );
      }
    }

    for (const event of coop) {
      if (event.actorId === event.targetId) continue;
      const holder = byId.get(event.targetId);
      if (!holder || !holder.feud) continue;
      const current = holder.feud.byId.get(event.actorId) ?? 0;
      if (current <= 0) continue;
      const next = Math.max(0, current - this.reconcileReduction);
      holder.feud.byId.set(event.actorId, next);
      this.maybeReconcile(event.targetId, event.actorId, next, ctx.tick);
    }

    const holders: FeudEntity[] = [];
    for (const e of byId.values()) {
      if (e.feud) holders.push(e);
    }
    holders.sort((a, b) => a.id - b.id);
    for (const holder of holders) {
      const feud = holder.feud;
      if (!feud) continue;
      const targetIds = Array.from(feud.byId.keys()).sort((a, b) => a - b);
      for (const towardId of targetIds) {
        const current = feud.byId.get(towardId) ?? 0;
        if (current <= 0) continue;
        const next = Math.max(0, current - this.decayPerTick);
        feud.byId.set(towardId, next);
        this.maybeReconcile(holder.id, towardId, next, ctx.tick);
      }
    }
  }

  private maybeReconcile(holderId: number, towardId: number, grudge: number, tick: number): void {
    if (grudge >= this.reconcileThreshold) return;
    const key = dyadKey(holderId, towardId);
    if (!this.activeFeuds.has(key)) return;
    this.activeFeuds.delete(key);
    this.emit(ONT_FEUD.RECONCILED, { holderId, towardId, grudge, tick }, tick);
  }

  private emit(ontology: string, body: Record<string, unknown>, tick: number): void {
    this.bus.send({ performative: PERFORMATIVE.INFORM, ontology, sender: "world", recipient: "broadcast", body }, tick);
  }
}
