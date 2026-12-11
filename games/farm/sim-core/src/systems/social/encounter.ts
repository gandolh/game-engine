import type { SimContext, System, MessageBus, With, World, AgentMessage } from "@engine/core";
import type { GameEntity } from "../../components";
import { REGIONS, type RegionId } from "../../world/regions";
import { ONT_ENCOUNTER, type MeetBody } from "../../protocols/encounter";
import { PERFORMATIVE } from "../../protocols/performatives";

export const MEET_COOLDOWN_TICKS = 20;

interface Present {
  id: number;
  entity: With<GameEntity, "farmer" | "inbox">;
}

export class EncounterSystem implements System {
  private readonly world: World<GameEntity>;
  private readonly bus: MessageBus;

  readonly name = "EncounterSystem";

  private readonly lastMet = new Map<string, number>();

  constructor(world: World<GameEntity>, bus: MessageBus) {
    this.world = world;
    this.bus = bus;

    void this.bus;
  }

  run(ctx: SimContext): void {
    const farmers: Present[] = [];
    for (const entity of this.world.query("farmer", "inbox")) {
      if (entity.id === undefined) continue;
      farmers.push({ id: entity.id, entity });
    }
    if (farmers.length < 2) return;
    farmers.sort((a, b) => a.id - b.id);

    const byRegion = new Map<RegionId, Present[]>();
    for (const f of farmers) {
      const region = f.entity.farmer.currentRegion;
      if (!region) continue;
      let list = byRegion.get(region);
      if (!list) {
        list = [];
        byRegion.set(region, list);
      }
      list.push(f);
    }

    for (const regionDef of REGIONS) {
      const group = byRegion.get(regionDef.id);
      if (!group || group.length < 2) continue;
      for (const [i, a] of group.entries()) {
        for (const b of group.slice(i + 1)) {
          const lo = a.id < b.id ? a.id : b.id;
          const hi = a.id < b.id ? b.id : a.id;
          const key = `${lo}:${hi}`;
          const last = this.lastMet.get(key);
          if (last !== undefined && ctx.tick - last <= MEET_COOLDOWN_TICKS) continue;

          this.emitMeet(a.entity, b.id, regionDef.id, ctx.tick);
          this.emitMeet(b.entity, a.id, regionDef.id, ctx.tick);
          this.lastMet.set(key, ctx.tick);
        }
      }
    }
  }

  private emitMeet(recipient: GameEntity, peerId: number, regionId: RegionId, tick: number): void {
    if (!recipient.inbox) return;
    const body: MeetBody = { peerId, regionId };
    const msg: AgentMessage = {
      performative: PERFORMATIVE.INFORM,
      ontology: ONT_ENCOUNTER.MEET,
      sender: "world",
      body: body as unknown as Record<string, unknown>,
      tickIssued: tick,
    };
    recipient.inbox.messages.push(msg);
  }
}
