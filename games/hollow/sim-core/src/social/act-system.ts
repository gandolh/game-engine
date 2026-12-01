import type { SimContext, System, World, MessageBus, Rng, Intention } from "@engine/core";
import { PERFORMATIVE, applyRelationshipDelta, replenishNeed, OfferLedger } from "@engine/core/agent";
import type { HollowEntity, HollowFsmState, HollowAgent, Skills } from "../components";
import { makeSkills, practiceSkill, GENE_MAX, addGoods, takeGoods } from "../components";
import { GOOD_MATERIALS, NEED_WEALTH, MATERIAL_HARVEST_PER_TICK, WEALTH_PER_MATERIAL_UNIT } from "../economy";
import type { ResourceWorld } from "../world";
import type { CommunityRegistry } from "../community";
import {
  ONT_SOCIAL,
  type GiftBody,
  type ShareBody,
  type HelpLaborBody,
  type TeachBody,
  type TradeBody,
  type StealBody,
  type StealDetectedBody,
  type SabotageBody,
  type RumorBody,
  type AttackBody,
} from "../protocols";
import {
  SKILL_MATERIAL,
  SKILL_YIELD_BONUS,
  PRACTICE_RATE,
  TEACH_RATE,
  GIFT_TRUST_DELTA,
  HELP_TRUST_DELTA,
  TEACH_TRUST_DELTA,
  TRADE_TRUST_DELTA,
  STEAL_DETECTION_PROB,
  STEAL_DETECTED_TRUST_DELTA,
  SABOTAGE_DETECTION_PROB,
  SABOTAGE_DETECTED_TRUST_DELTA,
  SABOTAGE_DESTROY_FRACTION,
  SABOTAGE_SKILL_PENALTY,
  ATTACK_LETHALITY_PROB,
  ATTACK_TRUST_DELTA,
  TRADE_OFFER_TTL_TICKS,
  SOCIAL_VERB_KINDS,
} from "./constants";

const ACT_STATE: HollowFsmState = "ACT";

export interface SocialActSystemOptions {
  stealDetectionProb?: number;
  attackLethalityProb?: number;
  sabotageDetectionProb?: number;
}

type SocialAgent = HollowEntity & {
  id: number;
  agent: NonNullable<HollowEntity["agent"]>;
  needs: NonNullable<HollowEntity["needs"]>;
  inventory: NonNullable<HollowEntity["inventory"]>;
  intentions: NonNullable<HollowEntity["intentions"]>;
  fsm: NonNullable<HollowEntity["fsm"]>;
  beliefs: NonNullable<HollowEntity["beliefs"]>;
  relationships: NonNullable<HollowEntity["relationships"]>;
};

interface TradeOfferPayload {
  actorId: number;
  targetId: number;
  offerGood: string;
  offerAmount: number;
  wantGood: string;
  wantAmount: number;
}

function stepToward(agent: HollowAgent, targetGx: number, targetGy: number): boolean {
  if (agent.gx === targetGx && agent.gy === targetGy) {
    agent.moveTarget = null;
    return true;
  }
  agent.moveTarget = { gx: targetGx, gy: targetGy };
  agent.gx += Math.sign(targetGx - agent.gx);
  agent.gy += Math.sign(targetGy - agent.gy);
  return false;
}

function ensureSkills(entity: HollowEntity): Skills {
  if (!entity.skills) entity.skills = makeSkills();
  return entity.skills;
}

export class HollowSocialActSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly resources: ResourceWorld;
  private readonly communities: CommunityRegistry;
  private readonly bus: MessageBus;
  private readonly stealDetectionRng: Rng;
  private readonly attackRng: Rng;
  private readonly sabotageDetectionRng: Rng;

  readonly name = "HollowSocialActSystem";

  private readonly stealDetectionProb: number;
  private readonly attackLethalityProb: number;
  private readonly sabotageDetectionProb: number;
  private readonly tradeOffers = new OfferLedger<TradeOfferPayload>(TRADE_OFFER_TTL_TICKS);

  constructor(
    world: World<HollowEntity>,
    resources: ResourceWorld,
    communities: CommunityRegistry,
    bus: MessageBus,
    stealDetectionRng: Rng,
    attackRng: Rng,
    sabotageDetectionRng: Rng,
    opts: SocialActSystemOptions = {},
  ) {
    this.world = world;
    this.resources = resources;
    this.communities = communities;
    this.bus = bus;
    this.stealDetectionRng = stealDetectionRng;
    this.attackRng = attackRng;
    this.sabotageDetectionRng = sabotageDetectionRng;

    this.stealDetectionProb = opts.stealDetectionProb ?? STEAL_DETECTION_PROB;
    this.attackLethalityProb = opts.attackLethalityProb ?? ATTACK_LETHALITY_PROB;
    this.sabotageDetectionProb = opts.sabotageDetectionProb ?? SABOTAGE_DETECTION_PROB;
  }

  run(ctx: SimContext): void {
    this.tradeOffers.expire(ctx.tick);
    this.tradeOffers.beginHandshakeRound();

    const byId = new Map<number, SocialAgent>();
    const acting: SocialAgent[] = [];
    for (const e of this.world.query("agent", "needs", "inventory", "intentions", "fsm", "beliefs", "relationships")) {
      const entity = e as SocialAgent;
      byId.set(entity.id, entity);
      if (entity.fsm.current === ACT_STATE) acting.push(entity);
    }
    acting.sort((a, b) => a.id - b.id);

    for (const entity of acting) {
      const intention = entity.intentions.queue[0];
      if (!intention || !SOCIAL_VERB_KINDS.has(intention.kind)) continue;

      switch (intention.kind) {
        case "gift":
          this.runGift(entity, intention, byId, ctx.tick);
          break;
        case "share":
          this.runShare(entity, intention, ctx.tick);
          break;
        case "help_labor":
          this.runHelpLabor(entity, intention, byId, ctx.tick);
          break;
        case "teach":
          this.runTeach(entity, intention, byId, ctx.tick);
          break;
        case "trade":
          this.runTrade(entity, intention, byId, ctx.tick);
          break;
        case "steal":
          this.runSteal(entity, intention, byId, ctx.tick);
          break;
        case "sabotage":
          this.runSabotage(entity, intention, byId, ctx.tick);
          break;
        case "rumor":
          this.runRumor(entity, intention, byId, ctx.tick);
          break;
        case "attack":
          this.runAttack(entity, intention, byId, ctx.tick);
          break;
      }
    }
  }

  private runGift(entity: SocialAgent, intention: Intention, byId: Map<number, SocialAgent>, tick: number): void {
    entity.agent.currentAction = "gift";
    entity.intentions.queue.shift();
    const targetId = intention.data.targetId as number;
    if (targetId === entity.id) return;
    const target = byId.get(targetId);
    if (!target) return;
    const good = intention.data.good as string;
    const amount = intention.data.amount as number;

    const taken = takeGoods(entity.inventory, good, amount);
    if (taken <= 0) return;
    addGoods(target.inventory, good, taken);
    applyRelationshipDelta(target.relationships, entity.id, GIFT_TRUST_DELTA);

    const body: GiftBody = { actorId: entity.id, targetId, good, amount: taken, tick };
    this.emit(ONT_SOCIAL.GIFT, entity.id, body, tick);
  }

  private runShare(entity: SocialAgent, intention: Intention, tick: number): void {
    entity.agent.currentAction = "share";
    entity.intentions.queue.shift();
    const communityId = entity.communityId;
    if (communityId == null) return;
    const good = intention.data.good as string;
    const amount = intention.data.amount as number;

    const taken = takeGoods(entity.inventory, good, amount);
    if (taken <= 0) return;
    this.communities.contribute(communityId, good, taken);

    const body: ShareBody = { actorId: entity.id, communityId, good, amount: taken, tick };
    this.emit(ONT_SOCIAL.SHARE, entity.id, body, tick);
  }

  private runHelpLabor(entity: SocialAgent, intention: Intention, byId: Map<number, SocialAgent>, tick: number): void {
    const targetId = intention.data.targetId as number;
    if (targetId === entity.id) {
      entity.intentions.queue.shift();
      return;
    }
    const target = byId.get(targetId);
    if (!target) {
      entity.intentions.queue.shift();
      return;
    }

    const node = this.resources.nearestNode("material", entity.agent.gx, entity.agent.gy);
    if (!node) {
      entity.intentions.queue.shift();
      return;
    }
    if (!stepToward(entity.agent, node.gx, node.gy)) {
      entity.agent.currentAction = "walk";
      return;
    }
    entity.agent.currentAction = "help";

    const actorSkill = entity.skills?.byKind[SKILL_MATERIAL] ?? 0;
    const harvested = this.resources.harvest(node.id, MATERIAL_HARVEST_PER_TICK * (1 + SKILL_YIELD_BONUS * actorSkill));
    if (harvested > 0) {
      const actorSkills = ensureSkills(entity);
      const actorCap = entity.genome?.aptitude[SKILL_MATERIAL] ?? GENE_MAX;
      practiceSkill(actorSkills, actorCap, SKILL_MATERIAL, PRACTICE_RATE);

      addGoods(target.inventory, GOOD_MATERIALS, harvested);
      const wealth = target.needs.byKind[NEED_WEALTH];
      if (wealth) replenishNeed(wealth, harvested * WEALTH_PER_MATERIAL_UNIT);
      applyRelationshipDelta(target.relationships, entity.id, HELP_TRUST_DELTA);

      const body: HelpLaborBody = { actorId: entity.id, targetId, good: GOOD_MATERIALS, amount: harvested, tick };
      this.emit(ONT_SOCIAL.HELP, entity.id, body, tick);
    }

    const wealth = target.needs.byKind[NEED_WEALTH];
    const full = wealth ? wealth.value >= wealth.max : true;
    if (full || harvested === 0) entity.intentions.queue.shift();
  }

  private runTeach(entity: SocialAgent, intention: Intention, byId: Map<number, SocialAgent>, tick: number): void {
    entity.agent.currentAction = "teach";
    entity.intentions.queue.shift();
    const targetId = intention.data.targetId as number;
    if (targetId === entity.id) return;
    const target = byId.get(targetId);
    if (!target) return;
    const skillKind = intention.data.skill as string;

    const actorSkill = entity.skills?.byKind[skillKind] ?? 0;
    const targetSkills = ensureSkills(target);
    const before = targetSkills.byKind[skillKind] ?? 0;
    if (actorSkill <= before) return;

    const targetCap = target.genome?.aptitude[skillKind] ?? GENE_MAX;
    practiceSkill(targetSkills, actorSkill, skillKind, TEACH_RATE);
    const uncapped = targetSkills.byKind[skillKind] ?? before;
    const after = Math.min(targetCap, uncapped);
    targetSkills.byKind[skillKind] = after;
    if (after <= before) return;

    applyRelationshipDelta(target.relationships, entity.id, TEACH_TRUST_DELTA);
    const body: TeachBody = { actorId: entity.id, targetId, skill: skillKind, before, after, tick };
    this.emit(ONT_SOCIAL.TEACH, entity.id, body, tick);
  }

  private runTrade(entity: SocialAgent, intention: Intention, byId: Map<number, SocialAgent>, tick: number): void {
    const targetId = intention.data.targetId as number;
    const offerGood = intention.data.offerGood as string;
    const offerAmount = intention.data.offerAmount as number;
    const wantGood = intention.data.wantGood as string;
    const wantAmount = intention.data.wantAmount as number;
    entity.agent.currentAction = "trade";
    entity.intentions.queue.shift();

    if (targetId === entity.id) return;
    const target = byId.get(targetId);
    if (!target) return;

    const offerId = `trade:${entity.id}:${targetId}:${tick}`;
    if (
      !this.tradeOffers.add(
        offerId,
        { actorId: entity.id, targetId, offerGood, offerAmount, wantGood, wantAmount },
        tick,
      )
    ) {
      return;
    }
    if (!this.tradeOffers.claimHandshake(offerId)) {
      this.tradeOffers.remove(offerId);
      return;
    }

    const actorHasOffer = (entity.inventory.goods[offerGood] ?? 0) >= offerAmount;
    const targetHasWant = (target.inventory.goods[wantGood] ?? 0) >= wantAmount;
    const accepted = actorHasOffer && targetHasWant;

    if (!accepted) {
      this.tradeOffers.remove(offerId);
      const body: TradeBody = {
        actorId: entity.id,
        targetId,
        offerGood,
        offerAmount,
        wantGood,
        wantAmount,
        accepted,
        tick,
      };
      this.emit(ONT_SOCIAL.TRADE, entity.id, body, tick, PERFORMATIVE.REJECT);
      return;
    }

    takeGoods(entity.inventory, offerGood, offerAmount);
    addGoods(target.inventory, offerGood, offerAmount);
    takeGoods(target.inventory, wantGood, wantAmount);
    addGoods(entity.inventory, wantGood, wantAmount);
    applyRelationshipDelta(entity.relationships, targetId, TRADE_TRUST_DELTA);
    applyRelationshipDelta(target.relationships, entity.id, TRADE_TRUST_DELTA);

    this.tradeOffers.remove(offerId);
    const body: TradeBody = {
      actorId: entity.id,
      targetId,
      offerGood,
      offerAmount,
      wantGood,
      wantAmount,
      accepted,
      tick,
    };
    this.emit(ONT_SOCIAL.TRADE, entity.id, body, tick, PERFORMATIVE.ACCEPT);
  }

  private runSteal(entity: SocialAgent, intention: Intention, byId: Map<number, SocialAgent>, tick: number): void {
    entity.agent.currentAction = "steal";
    entity.intentions.queue.shift();
    const targetId = intention.data.targetId as number;
    if (targetId === entity.id) return;
    const target = byId.get(targetId);
    if (!target) return;
    const good = intention.data.good as string;
    const amount = intention.data.amount as number;

    const taken = takeGoods(target.inventory, good, amount);
    if (taken <= 0) return;
    addGoods(entity.inventory, good, taken);

    const detected = this.stealDetectionRng.nextFloat() < this.stealDetectionProb;
    if (detected) {
      applyRelationshipDelta(target.relationships, entity.id, -STEAL_DETECTED_TRUST_DELTA);
      const detectedBody: StealDetectedBody = {
        actorId: entity.id,
        targetId,
        actorGx: entity.agent.gx,
        actorGy: entity.agent.gy,
        tick,
      };
      this.emit(ONT_SOCIAL.STEAL_DETECTED, entity.id, detectedBody, tick);
    }

    const body: StealBody = { actorId: entity.id, targetId, good, amount: taken, detected, tick };
    this.emit(ONT_SOCIAL.STEAL, entity.id, body, tick);
  }

  private runSabotage(entity: SocialAgent, intention: Intention, byId: Map<number, SocialAgent>, tick: number): void {
    entity.agent.currentAction = "sabotage";
    entity.intentions.queue.shift();
    const targetId = intention.data.targetId as number;
    if (targetId === entity.id) return;
    const target = byId.get(targetId);
    if (!target) return;

    const have = target.inventory.goods[GOOD_MATERIALS] ?? 0;
    const destroyed = takeGoods(target.inventory, GOOD_MATERIALS, have * SABOTAGE_DESTROY_FRACTION);

    const targetSkills = ensureSkills(target);
    const currentSkill = targetSkills.byKind[SKILL_MATERIAL] ?? 0;
    targetSkills.byKind[SKILL_MATERIAL] = Math.max(0, currentSkill - SABOTAGE_SKILL_PENALTY);

    const detected = this.sabotageDetectionRng.nextFloat() < this.sabotageDetectionProb;
    if (detected) {
      applyRelationshipDelta(target.relationships, entity.id, -SABOTAGE_DETECTED_TRUST_DELTA);
    }

    const body: SabotageBody = {
      actorId: entity.id,
      targetId,
      good: GOOD_MATERIALS,
      amountDestroyed: destroyed,
      detected,
      tick,
    };
    this.emit(ONT_SOCIAL.SABOTAGE, entity.id, body, tick);
  }

  private runRumor(entity: SocialAgent, intention: Intention, byId: Map<number, SocialAgent>, tick: number): void {
    entity.agent.currentAction = "rumor";
    entity.intentions.queue.shift();
    const targetId = intention.data.targetId as number;
    if (targetId === entity.id) return;
    if (!byId.has(targetId)) return;

    const body: RumorBody = {
      actorId: entity.id,
      targetId,
      actorGx: entity.agent.gx,
      actorGy: entity.agent.gy,
      tick,
    };
    this.emit(ONT_SOCIAL.RUMOR, entity.id, body, tick);
  }

  private runAttack(entity: SocialAgent, intention: Intention, byId: Map<number, SocialAgent>, tick: number): void {
    entity.agent.currentAction = "attack";
    entity.intentions.queue.shift();
    const targetId = intention.data.targetId as number;
    if (targetId === entity.id) return;
    const target = byId.get(targetId);
    if (!target) return;

    const lethal = this.attackRng.nextFloat() < this.attackLethalityProb;
    if (lethal) {
      target.beliefs.data.violentDeath = true;
      target.beliefs.revision += 1;
    } else {
      applyRelationshipDelta(target.relationships, entity.id, -ATTACK_TRUST_DELTA);
    }

    const body: AttackBody = { actorId: entity.id, targetId, lethal, tick };
    this.emit(ONT_SOCIAL.ATTACK, entity.id, body, tick);
  }

  private emit(
    ontology: string,
    sender: number,
    body: object,
    tick: number,
    performative: string = PERFORMATIVE.INFORM,
  ): void {
    this.bus.send(
      { performative, ontology, sender, recipient: "broadcast", body: body as unknown as Record<string, unknown> },
      tick,
    );
  }
}
