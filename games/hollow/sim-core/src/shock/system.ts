import type { SimContext, System, World, MessageBus, Rng } from "@engine/core";
import { PERFORMATIVE, replenishNeed } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import type { ResourceWorld, ResourceKind } from "../world";
import { shockOntology, type Shock, type Intervention, type ShockAppliedBody } from "../protocols/shock";

interface ActiveWindow {
  readonly resourceKind: ResourceKind;
  readonly factor: number;
  readonly endTick: number;
}

interface ActivePlague {
  readonly need: string;
  readonly amountPerTick: number;
  readonly endTick: number;
}

const RESOURCE_KINDS: readonly ResourceKind[] = ["food", "material"];

export class HollowShockSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly resources: ResourceWorld;
  private readonly bus: MessageBus;
  private readonly shockRng: Rng;

  readonly name = "HollowShockSystem";

  private readonly pendingByTick = new Map<number, Intervention[]>();
  private readonly log: Intervention[] = [];
  private nextSeq = 0;
  private readonly activeWindows: ActiveWindow[] = [];
  private readonly activePlagues: ActivePlague[] = [];

  constructor(world: World<HollowEntity>, resources: ResourceWorld, bus: MessageBus, shockRng: Rng) {
    this.world = world;
    this.resources = resources;
    this.bus = bus;
    this.shockRng = shockRng;
  }

  schedule(shock: Shock, applyTick: number): Intervention {
    const intervention: Intervention = { seq: this.nextSeq++, tick: applyTick, shock };
    this.enqueue(intervention);
    return intervention;
  }

  loadLog(entries: readonly Intervention[], currentTick: number): void {
    for (const entry of entries) {
      if (entry.tick < currentTick) continue;
      this.enqueue(entry);
      if (entry.seq >= this.nextSeq) this.nextSeq = entry.seq + 1;
    }
  }

  get interventionLog(): readonly Intervention[] {
    return this.log;
  }

  private enqueue(intervention: Intervention): void {
    this.log.push(intervention);
    const bucket = this.pendingByTick.get(intervention.tick);
    if (bucket) bucket.push(intervention);
    else this.pendingByTick.set(intervention.tick, [intervention]);
  }

  run(ctx: SimContext): void {
    const due = this.pendingByTick.get(ctx.tick);
    if (due) {
      this.pendingByTick.delete(ctx.tick);
      for (const intervention of [...due].sort((a, b) => a.seq - b.seq)) {
        this.applyOne(intervention);
      }
    }

    this.recomputeRegenMultipliers(ctx.tick);
    this.drainPlagues(ctx.tick);
  }

  private applyOne(intervention: Intervention): void {
    const { shock, tick, seq } = intervention;
    switch (shock.kind) {
      case "famine":
      case "boom":
        this.activeWindows.push({
          resourceKind: shock.resourceKind,
          factor: shock.factor,
          endTick: tick + shock.durationTicks,
        });
        break;
      case "disaster":
        this.applyDisaster(shock.resourceKind, tick, seq);
        break;
      case "plague":
        this.activePlagues.push({
          need: shock.need,
          amountPerTick: shock.amountPerTick,
          endTick: tick + shock.durationTicks,
        });
        break;
    }
    this.emit(intervention);
  }

  private applyDisaster(resourceKind: ResourceKind, tick: number, seq: number): void {
    const candidates = this.resources.nodes.filter((n) => n.kind === resourceKind);
    if (candidates.length === 0) return;
    const pickRng = this.shockRng.fork(`${tick}:${seq}`);
    const victim = pickRng.pick(candidates);
    this.resources.destroyNode(victim.id);
  }

  private recomputeRegenMultipliers(tick: number): void {
    for (let i = this.activeWindows.length - 1; i >= 0; i--) {
      if (this.activeWindows[i]!.endTick <= tick) this.activeWindows.splice(i, 1);
    }
    for (const kind of RESOURCE_KINDS) {
      let multiplier = 1;
      for (const w of this.activeWindows) {
        if (w.resourceKind === kind) multiplier *= w.factor;
      }
      this.resources.setRegenMultiplier(kind, multiplier);
    }
  }

  private drainPlagues(tick: number): void {
    for (let i = this.activePlagues.length - 1; i >= 0; i--) {
      if (this.activePlagues[i]!.endTick <= tick) this.activePlagues.splice(i, 1);
    }
    if (this.activePlagues.length === 0) return;
    for (const entity of this.world.query("needs")) {
      for (const plague of this.activePlagues) {
        const need = entity.needs.byKind[plague.need];
        if (need) replenishNeed(need, -plague.amountPerTick);
      }
    }
  }

  private emit(intervention: Intervention): void {
    const body: ShockAppliedBody = { tick: intervention.tick, seq: intervention.seq, shock: intervention.shock };
    this.bus.send(
      {
        performative: PERFORMATIVE.INFORM,
        ontology: shockOntology(intervention.shock.kind),
        sender: "world",
        recipient: "broadcast",
        body: body as unknown as Record<string, unknown>,
      },
      intervention.tick,
    );
  }
}
