import type { SimContext, System, World, MessageBus, Rng } from "@engine/core";
import { PERFORMATIVE } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { stageForAge, addGoods, makeCorpse } from "../components";
import { ONT_FAMILY, type FamilyDeathBody, type FamilyStageChangedBody } from "../protocols";
import type { HouseholdRegistry } from "./registry";
import type { LineageRegistry, DeathCause } from "../lineage";
import type { CommunityRegistry } from "../community";
import {
  STAGE_CHILD_ADULT_TICKS,
  STAGE_ADULT_ELDER_TICKS,
  OLD_AGE_HAZARD_BASE,
  OLD_AGE_HAZARD_PER_TICK,
  OLD_AGE_HAZARD_MAX,
  STARVATION_DEATH_TICKS,
} from "./constants";

export interface LifecycleSystemOptions {
  childAdultTicks?: number;
  adultElderTicks?: number;
  oldAgeHazardBase?: number;
  oldAgeHazardPerTick?: number;
  oldAgeHazardMax?: number;
  starvationDeathTicks?: number;
}

type LifecycleEntity = HollowEntity & {
  id: number;
  agent: NonNullable<HollowEntity["agent"]>;
  needs: NonNullable<HollowEntity["needs"]>;
  inventory: NonNullable<HollowEntity["inventory"]>;
  beliefs: NonNullable<HollowEntity["beliefs"]>;
  lifecycle: NonNullable<HollowEntity["lifecycle"]>;
  communityId: number | null;
  householdId: number | null;
};

export class HollowLifecycleSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly bus: MessageBus;
  private readonly households: HouseholdRegistry;
  private readonly communities: CommunityRegistry;
  private readonly lineage: LineageRegistry;
  private readonly rng: Rng;

  readonly name = "HollowLifecycleSystem";

  private readonly childAdultTicks: number;
  private readonly adultElderTicks: number;
  private readonly oldAgeHazardBase: number;
  private readonly oldAgeHazardPerTick: number;
  private readonly oldAgeHazardMax: number;
  private readonly starvationDeathTicks: number;

  constructor(
    world: World<HollowEntity>,
    bus: MessageBus,
    households: HouseholdRegistry,
    communities: CommunityRegistry,
    lineage: LineageRegistry,
    rng: Rng,
    opts: LifecycleSystemOptions = {},
  ) {
    this.world = world;
    this.bus = bus;
    this.households = households;
    this.communities = communities;
    this.lineage = lineage;
    this.rng = rng;

    this.childAdultTicks = opts.childAdultTicks ?? STAGE_CHILD_ADULT_TICKS;
    this.adultElderTicks = opts.adultElderTicks ?? STAGE_ADULT_ELDER_TICKS;
    this.oldAgeHazardBase = opts.oldAgeHazardBase ?? OLD_AGE_HAZARD_BASE;
    this.oldAgeHazardPerTick = opts.oldAgeHazardPerTick ?? OLD_AGE_HAZARD_PER_TICK;
    this.oldAgeHazardMax = opts.oldAgeHazardMax ?? OLD_AGE_HAZARD_MAX;
    this.starvationDeathTicks = opts.starvationDeathTicks ?? STARVATION_DEATH_TICKS;
  }

  run(ctx: SimContext): void {
    const entities: LifecycleEntity[] = [];
    for (const e of this.world.query(
      "agent",
      "needs",
      "inventory",
      "beliefs",
      "lifecycle",
      "communityId",
      "householdId",
    )) {
      entities.push(e as LifecycleEntity);
    }
    entities.sort((a, b) => a.id - b.id);

    for (const entity of entities) this.ageOne(entity, ctx.tick);

    const byId = new Map<number, LifecycleEntity>();
    for (const e of entities) byId.set(e.id, e);

    for (const entity of entities) {
      const cause = this.evaluateDeath(entity);
      if (cause) {
        this.handleDeath(entity, cause, ctx.tick, byId);
        byId.delete(entity.id);
      }
    }
  }

  private ageOne(entity: LifecycleEntity, tick: number): void {
    entity.lifecycle.ageTicks += 1;
    const priorStage = entity.lifecycle.stage;
    const nextStage = stageForAge(entity.lifecycle.ageTicks, {
      childAdultTicks: this.childAdultTicks,
      adultElderTicks: this.adultElderTicks,
    });
    if (nextStage === priorStage) return;
    entity.lifecycle.stage = nextStage;

    if (priorStage === "child" && nextStage === "adult") {
      this.releaseFromChildhoodHousehold(entity);
    }

    const body: FamilyStageChangedBody = { agentId: entity.id, stage: nextStage, tick };
    this.emit(ONT_FAMILY.STAGE_CHANGED, body as unknown as Record<string, unknown>, tick);
  }

  private releaseFromChildhoodHousehold(entity: LifecycleEntity): void {
    if (entity.householdId == null) return;
    const household = this.households.get(entity.householdId);
    if (!household) {
      entity.householdId = null;
      return;
    }
    if (household.partnerA === entity.id || household.partnerB === entity.id) return;
    this.households.removeMember(household.id, entity.id);
    entity.householdId = null;
  }

  private evaluateDeath(entity: LifecycleEntity): DeathCause | null {
    const foodDepletedTicks = (entity.beliefs.data.foodDepletedTicks as number | undefined) ?? 0;
    const starved = foodDepletedTicks >= this.starvationDeathTicks;

    const diseased = entity.beliefs.data.pendingDeathCause === "disease";

    const violent = entity.beliefs.data.violentDeath === true;

    let oldAge = false;
    if (entity.lifecycle.stage === "elder") {
      const ticksPastElder = Math.max(0, entity.lifecycle.ageTicks - this.adultElderTicks);
      const hazard = Math.min(this.oldAgeHazardMax, this.oldAgeHazardBase + ticksPastElder * this.oldAgeHazardPerTick);
      oldAge = this.rng.nextFloat() < hazard;
    }

    if (starved) return "starvation";
    if (diseased) return "disease";
    if (violent) return "violence";
    if (oldAge) return "oldAge";
    return null;
  }

  private handleDeath(
    entity: LifecycleEntity,
    cause: DeathCause,
    tick: number,
    byId: Map<number, LifecycleEntity>,
  ): void {
    this.inherit(entity, byId);
    this.lineage.markDeath(entity.id, tick, cause);
    this.leaveHousehold(entity, byId);
    if (entity.communityId != null) {
      this.communities.removeMember(entity.communityId, entity.id);
      entity.communityId = null;
    }
    this.releaseCarriedCorpse(entity);
    this.spawnCorpse(entity, tick);
    this.world.despawn(entity);

    const body: FamilyDeathBody = { agentId: entity.id, cause, tick };
    this.emit(ONT_FAMILY.DEATH, body as unknown as Record<string, unknown>, tick);
  }

  private spawnCorpse(entity: LifecycleEntity, tick: number): void {
    this.world.spawn({
      corpse: makeCorpse(entity.id, tick, entity.agent.gx, entity.agent.gy),
    });
  }

  private releaseCarriedCorpse(entity: LifecycleEntity): void {
    const carried = entity.agent.carryingCorpseId;
    if (carried == null) return;
    for (const e of this.world.query("corpse")) {
      if (e.id === carried && e.corpse) {
        e.corpse.carriedBy = null;
        break;
      }
    }
  }

  private inherit(entity: LifecycleEntity, byId: Map<number, LifecycleEntity>): void {
    const goods = entity.inventory.goods;
    const hasGoods = Object.values(goods).some((v) => v > 0);
    if (!hasGoods) return;

    if (entity.householdId != null) {
      const household = this.households.get(entity.householdId);
      const hasLivingCoResident = household?.memberIds.some((id) => id !== entity.id && byId.has(id));
      if (household && hasLivingCoResident) {
        for (const [kind, amount] of Object.entries(goods)) {
          if (amount > 0) household.sharedStock[kind] = (household.sharedStock[kind] ?? 0) + amount;
        }
        return;
      }
    }
    if (entity.communityId != null) {
      for (const [kind, amount] of Object.entries(goods)) {
        if (amount > 0) this.communities.contribute(entity.communityId, kind, amount);
      }
    }
  }

  private leaveHousehold(entity: LifecycleEntity, byId: Map<number, LifecycleEntity>): void {
    if (entity.householdId == null) return;
    const household = this.households.get(entity.householdId);
    if (!household) {
      entity.householdId = null;
      return;
    }
    const wasPartner = household.partnerA === entity.id || household.partnerB === entity.id;
    if (!wasPartner) {
      this.households.removeMember(household.id, entity.id);
      entity.householdId = null;
      return;
    }

    const survivingPartnerId = household.partnerA === entity.id ? household.partnerB : household.partnerA;
    const survivingPartner = byId.get(survivingPartnerId);
    const removed = this.households.dissolve(household.id);
    if (!removed) return;

    if (survivingPartner) {
      for (const [kind, amount] of Object.entries(removed.sharedStock)) {
        if (amount > 0) addGoods(survivingPartner.inventory, kind, amount);
      }
    }
    for (const memberId of removed.memberIds) {
      if (memberId === entity.id) continue;
      const member = byId.get(memberId);
      if (member) member.householdId = null;
    }
  }

  private emit(ontology: string, body: Record<string, unknown>, tick: number): void {
    this.bus.send({ performative: PERFORMATIVE.INFORM, ontology, sender: "world", recipient: "broadcast", body }, tick);
  }
}
