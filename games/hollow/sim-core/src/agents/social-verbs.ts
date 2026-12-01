import { needFraction, relationshipScore } from "@engine/core/agent";
import type { HollowEntity, BehaviorGene } from "../components";
import type { HollowDeliberationContext, NeighborView } from "./registry";
import { NEED_FOOD, NEED_WEALTH, GOOD_FOOD, GOOD_MATERIALS } from "../economy";
import { SKILL_MATERIAL } from "../social/constants";
import {
  ROLE_SHARE_BIAS,
  ROLE_TEACH_BIAS,
  ROLE_TEACH_COMMUNITY_BONUS,
  ROLE_CARETAKER_BIAS,
  ROLE_CARETAKER_NEEDY_SELECTION_WEIGHT,
} from "../jobs/constants";
import {
  SOCIAL_CANDIDATE_RADIUS_TILES,
  SURPLUS_MATERIAL_THRESHOLD,
  SURPLUS_FOOD_THRESHOLD,
  RIVAL_MATERIAL_SCALE,
  NEUTRAL_TRUST,
  LOW_TRUST_THRESHOLD,
  VERY_LOW_TRUST_THRESHOLD,
  CLOSE_TIE_TRUST_THRESHOLD,
  SOCIAL_ACTION_MIN_SCORE,
  STEAL_GREED_GATE,
  SABOTAGE_AGGRESSION_GATE,
  ATTACK_AGGRESSION_GATE,
  RUMOR_AGGRESSION_GATE,
  GIFT_LOYALTY_GATE,
  SHARE_LOYALTY_GATE,
  HELP_LABOR_SOCIABILITY_GATE,
  TEACH_CURIOSITY_GATE,
  STEAL_WEIGHTS,
  SABOTAGE_WEIGHTS,
  ATTACK_WEIGHTS,
  RUMOR_WEIGHTS,
  GIFT_WEIGHTS,
  SHARE_WEIGHTS,
  HELP_LABOR_WEIGHTS,
  TEACH_WEIGHTS,
  TRADE_WEIGHTS,
} from "../social/deliberation-constants";
import { FEUD_DELIBERATION_WEIGHT } from "../social/feud-constants";

export interface ScoredChoice {
  readonly score: number;
  readonly kind: string;
  readonly data: Record<string, unknown>;
}

export type SocialAgent = HollowEntity & {
  id: number;
  agent: NonNullable<HollowEntity["agent"]>;
  needs: NonNullable<HollowEntity["needs"]>;
  inventory: NonNullable<HollowEntity["inventory"]>;
  genome: NonNullable<HollowEntity["genome"]>;
  relationships: NonNullable<HollowEntity["relationships"]>;
  skills: NonNullable<HollowEntity["skills"]>;
};

function chebyshev(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

function nearbyCandidates(agent: SocialAgent, ctx: HollowDeliberationContext): readonly NeighborView[] {
  const out: NeighborView[] = [];
  for (const n of ctx.neighbors) {
    if (n.id === agent.id) continue;
    if (chebyshev(agent.agent.gx, agent.agent.gy, n.gx, n.gy) > SOCIAL_CANDIDATE_RADIUS_TILES) continue;
    out.push(n);
  }
  return out;
}

function isCloseTie(agent: SocialAgent, candidate: NeighborView): boolean {
  const householdId = agent.householdId ?? null;
  if (householdId != null && candidate.householdId === householdId) return true;
  return relationshipScore(agent.relationships, candidate.id) >= CLOSE_TIE_TRUST_THRESHOLD;
}

function gene(agent: SocialAgent, name: BehaviorGene): number {
  return agent.genome.behavior[name] ?? 0.5;
}

function needDeficit(agent: SocialAgent, kind: string): number {
  const need = agent.needs.byKind[kind];
  return need ? 1 - needFraction(need) : 0;
}

function grudgeToward(agent: SocialAgent, peerId: number): number {
  return agent.feud?.byId.get(peerId) ?? 0;
}

function bestSurplusGood(
  agent: SocialAgent,
): { readonly good: string; readonly have: number; readonly threshold: number } | null {
  const materials = agent.inventory.goods[GOOD_MATERIALS] ?? 0;
  const food = agent.inventory.goods[GOOD_FOOD] ?? 0;
  if (materials >= SURPLUS_MATERIAL_THRESHOLD && materials >= food) {
    return { good: GOOD_MATERIALS, have: materials, threshold: SURPLUS_MATERIAL_THRESHOLD };
  }
  if (food >= SURPLUS_FOOD_THRESHOLD) {
    return { good: GOOD_FOOD, have: food, threshold: SURPLUS_FOOD_THRESHOLD };
  }
  return null;
}

function deliberateSteal(agent: SocialAgent, candidates: readonly NeighborView[]): ScoredChoice | null {
  if (gene(agent, "greed") < STEAL_GREED_GATE) return null;
  const foodDeficit = needDeficit(agent, NEED_FOOD);
  const wealthDeficit = needDeficit(agent, NEED_WEALTH);
  const wantFood = foodDeficit >= wealthDeficit;
  const good = wantFood ? GOOD_FOOD : GOOD_MATERIALS;
  const threshold = wantFood ? SURPLUS_FOOD_THRESHOLD : SURPLUS_MATERIAL_THRESHOLD;
  const needPressure = Math.max(foodDeficit, wealthDeficit);

  let best: NeighborView | null = null;
  let bestTrust = Infinity;
  let bestBiasedTrust = Infinity;
  let bestGrudge = 0;
  for (const c of candidates) {
    const holding = wantFood ? c.food : c.materials;
    if (holding < threshold) continue;
    const trust = relationshipScore(agent.relationships, c.id);
    const grudge = grudgeToward(agent, c.id);
    const biasedTrust = trust - FEUD_DELIBERATION_WEIGHT * grudge;
    if (biasedTrust < bestBiasedTrust) {
      bestBiasedTrust = biasedTrust;
      bestTrust = trust;
      bestGrudge = grudge;
      best = c;
    }
  }
  if (!best) return null;

  const w = STEAL_WEIGHTS;
  const distrust = 1 - bestTrust;
  const score =
    w.needPressure * needPressure +
    w.greed * gene(agent, "greed") +
    w.aggression * gene(agent, "aggression") +
    w.risk * gene(agent, "risk") +
    w.distrust * distrust +
    FEUD_DELIBERATION_WEIGHT * bestGrudge;

  const holding = wantFood ? best.food : best.materials;
  const amount = Math.min(holding, threshold);
  return { score, kind: "steal", data: { targetId: best.id, good, amount } };
}

function deliberateSabotage(agent: SocialAgent, candidates: readonly NeighborView[]): ScoredChoice | null {
  const aggression = gene(agent, "aggression");
  if (aggression < SABOTAGE_AGGRESSION_GATE) return null;
  const w = SABOTAGE_WEIGHTS;

  let best: NeighborView | null = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const distrust = 1 - relationshipScore(agent.relationships, c.id);
    const rivalry = Math.min(c.materials / RIVAL_MATERIAL_SCALE, 1);
    const grudge = grudgeToward(agent, c.id);
    const score =
      w.aggression * aggression + w.distrust * distrust + w.rivalry * rivalry + FEUD_DELIBERATION_WEIGHT * grudge;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  if (!best) return null;
  return { score: bestScore, kind: "sabotage", data: { targetId: best.id } };
}

function deliberateAttack(agent: SocialAgent, candidates: readonly NeighborView[]): ScoredChoice | null {
  if (gene(agent, "aggression") < ATTACK_AGGRESSION_GATE) return null;
  let best: NeighborView | null = null;
  let bestTrust = Infinity;
  let bestBiasedTrust = Infinity;
  let bestGrudge = 0;
  for (const c of candidates) {
    const trust = relationshipScore(agent.relationships, c.id);
    if (trust >= VERY_LOW_TRUST_THRESHOLD) continue;
    const grudge = grudgeToward(agent, c.id);
    const biasedTrust = trust - FEUD_DELIBERATION_WEIGHT * grudge;
    if (biasedTrust < bestBiasedTrust) {
      bestBiasedTrust = biasedTrust;
      bestTrust = trust;
      bestGrudge = grudge;
      best = c;
    }
  }
  if (!best) return null;

  const w = ATTACK_WEIGHTS;
  const distrust = 1 - bestTrust;
  const score =
    w.aggression * gene(agent, "aggression") + w.distrust * distrust + FEUD_DELIBERATION_WEIGHT * bestGrudge;
  return { score, kind: "attack", data: { targetId: best.id } };
}

function deliberateRumor(agent: SocialAgent, candidates: readonly NeighborView[]): ScoredChoice | null {
  const aggression = gene(agent, "aggression");
  if (aggression < RUMOR_AGGRESSION_GATE) return null;
  let best: NeighborView | null = null;
  let bestTrust = Infinity;
  let bestBiasedTrust = Infinity;
  let bestGrudge = 0;
  for (const c of candidates) {
    const trust = relationshipScore(agent.relationships, c.id);
    if (trust >= LOW_TRUST_THRESHOLD) continue;
    const grudge = grudgeToward(agent, c.id);
    const biasedTrust = trust - FEUD_DELIBERATION_WEIGHT * grudge;
    if (biasedTrust < bestBiasedTrust) {
      bestBiasedTrust = biasedTrust;
      bestTrust = trust;
      bestGrudge = grudge;
      best = c;
    }
  }
  if (!best) return null;

  const w = RUMOR_WEIGHTS;
  const distrust = 1 - bestTrust;
  const score =
    w.distrust * distrust +
    w.lowSociability * (1 - gene(agent, "sociability")) +
    w.aggression * gene(agent, "aggression") +
    FEUD_DELIBERATION_WEIGHT * bestGrudge;
  return { score, kind: "rumor", data: { targetId: best.id } };
}

function deliberateGift(agent: SocialAgent, candidates: readonly NeighborView[]): ScoredChoice | null {
  if (gene(agent, "loyalty") < GIFT_LOYALTY_GATE) return null;
  const surplus = bestSurplusGood(agent);
  if (!surplus) return null;
  const isCaretaker = agent.occupation?.role === "caretaker";

  let best: NeighborView | null = null;
  let bestTrust = -Infinity;
  let bestEffective = -Infinity;
  for (const c of candidates) {
    const trust = relationshipScore(agent.relationships, c.id);
    const poorer = 1 - Math.min(c.materials / RIVAL_MATERIAL_SCALE, 1);
    const effective = trust + (isCaretaker ? ROLE_CARETAKER_NEEDY_SELECTION_WEIGHT * poorer : 0);
    if (effective > bestEffective) {
      bestEffective = effective;
      bestTrust = trust;
      best = c;
    }
  }
  if (!best) return null;

  const w = GIFT_WEIGHTS;
  const ownSurplus = Math.min(surplus.have / (surplus.threshold * 2), 1);
  let score =
    w.ownSurplus * ownSurplus +
    w.loyalty * gene(agent, "loyalty") +
    w.sociability * gene(agent, "sociability") +
    w.trust * bestTrust;
  if (isCaretaker) score += ROLE_CARETAKER_BIAS;
  const amount = Math.min(surplus.have, surplus.threshold);
  return { score, kind: "gift", data: { targetId: best.id, good: surplus.good, amount } };
}

function deliberateShare(agent: SocialAgent): ScoredChoice | null {
  if (agent.communityId == null) return null;
  if (gene(agent, "loyalty") < SHARE_LOYALTY_GATE) return null;
  const surplus = bestSurplusGood(agent);
  if (!surplus) return null;

  const w = SHARE_WEIGHTS;
  const ownSurplus = Math.min(surplus.have / (surplus.threshold * 2), 1);
  let score = w.ownSurplus * ownSurplus + w.loyalty * gene(agent, "loyalty");

  const role = agent.occupation?.role;
  const producesSharedGood =
    (role === "food-gatherer" && surplus.good === GOOD_FOOD) ||
    ((role === "material-gatherer" || role === "crafter") && surplus.good === GOOD_MATERIALS);
  if (producesSharedGood) score += ROLE_SHARE_BIAS;

  const amount = Math.min(surplus.have, surplus.threshold);
  return { score, kind: "share", data: { good: surplus.good, amount } };
}

function deliberateHelpLabor(agent: SocialAgent, candidates: readonly NeighborView[]): ScoredChoice | null {
  const sociability = gene(agent, "sociability");
  if (sociability < HELP_LABOR_SOCIABILITY_GATE) return null;
  const w = HELP_LABOR_WEIGHTS;
  const loyalty = gene(agent, "loyalty");
  const isCaretaker = agent.occupation?.role === "caretaker";

  let best: NeighborView | null = null;
  let bestScore = -Infinity;
  let bestEffective = -Infinity;
  for (const c of candidates) {
    const poorer = 1 - Math.min(c.materials / RIVAL_MATERIAL_SCALE, 1);
    const trust = relationshipScore(agent.relationships, c.id);
    const sameCommunity = agent.communityId != null && c.communityId === agent.communityId;
    const affinity = sameCommunity ? 1 : trust;
    const score = w.sociability * sociability + w.loyalty * loyalty + w.poorer * poorer + w.affinity * affinity;
    const effective = score + (isCaretaker ? ROLE_CARETAKER_NEEDY_SELECTION_WEIGHT * poorer : 0);
    if (effective > bestEffective) {
      bestEffective = effective;
      bestScore = score;
      best = c;
    }
  }
  if (!best) return null;
  const finalScore = isCaretaker ? bestScore + ROLE_CARETAKER_BIAS : bestScore;
  return { score: finalScore, kind: "help_labor", data: { targetId: best.id } };
}

function deliberateTeach(agent: SocialAgent, candidates: readonly NeighborView[]): ScoredChoice | null {
  if (gene(agent, "curiosity") < TEACH_CURIOSITY_GATE) return null;
  const actorSkill = agent.skills.byKind[SKILL_MATERIAL] ?? 0;
  const isTeacher = agent.occupation?.role === "teacher";

  let best: NeighborView | null = null;
  let bestGap = 0;
  let bestEffective = 0;
  for (const c of candidates) {
    const gap = actorSkill - c.materialSkill;
    if (gap <= 0) continue;
    const sameCommunity = agent.communityId != null && c.communityId === agent.communityId;
    const effective = gap + (isTeacher && sameCommunity ? ROLE_TEACH_COMMUNITY_BONUS : 0);
    if (effective > bestEffective) {
      bestEffective = effective;
      bestGap = gap;
      best = c;
    }
  }
  if (!best) return null;

  const w = TEACH_WEIGHTS;
  let score =
    w.curiosity * gene(agent, "curiosity") + w.sociability * gene(agent, "sociability") + w.skillGap * bestGap;
  if (isTeacher) score += ROLE_TEACH_BIAS;
  return { score, kind: "teach", data: { targetId: best.id, skill: SKILL_MATERIAL } };
}

function deliberateTrade(agent: SocialAgent, candidates: readonly NeighborView[]): ScoredChoice | null {
  const materials = agent.inventory.goods[GOOD_MATERIALS] ?? 0;
  const food = agent.inventory.goods[GOOD_FOOD] ?? 0;

  let offerGood: string;
  let wantGood: string;
  let offerHave: number;
  let offerThreshold: number;
  let wantThreshold: number;
  if (materials >= SURPLUS_MATERIAL_THRESHOLD && food < SURPLUS_FOOD_THRESHOLD) {
    offerGood = GOOD_MATERIALS;
    wantGood = GOOD_FOOD;
    offerHave = materials;
    offerThreshold = SURPLUS_MATERIAL_THRESHOLD;
    wantThreshold = SURPLUS_FOOD_THRESHOLD;
  } else if (food >= SURPLUS_FOOD_THRESHOLD && materials < SURPLUS_MATERIAL_THRESHOLD) {
    offerGood = GOOD_FOOD;
    wantGood = GOOD_MATERIALS;
    offerHave = food;
    offerThreshold = SURPLUS_FOOD_THRESHOLD;
    wantThreshold = SURPLUS_MATERIAL_THRESHOLD;
  } else {
    return null;
  }

  let best: NeighborView | null = null;
  let bestTrust = -Infinity;
  for (const c of candidates) {
    const candidateHolding = wantGood === GOOD_FOOD ? c.food : c.materials;
    if (candidateHolding < wantThreshold) continue;
    const trust = relationshipScore(agent.relationships, c.id);
    if (trust < NEUTRAL_TRUST) continue;
    if (trust > bestTrust) {
      bestTrust = trust;
      best = c;
    }
  }
  if (!best) return null;

  const w = TRADE_WEIGHTS;
  const ownSurplus = Math.min(offerHave / (offerThreshold * 2), 1);
  const ownDeficit = wantGood === GOOD_FOOD ? needDeficit(agent, NEED_FOOD) : needDeficit(agent, NEED_WEALTH);
  const score = w.ownSurplus * ownSurplus + w.ownDeficit * ownDeficit + w.trust * bestTrust;

  const offerAmount = Math.min(offerHave, offerThreshold);
  const candidateHolding = wantGood === GOOD_FOOD ? best.food : best.materials;
  const wantAmount = Math.min(wantThreshold, candidateHolding);
  return { score, kind: "trade", data: { targetId: best.id, offerGood, offerAmount, wantGood, wantAmount } };
}

const VERB_ORDER: ReadonlyArray<(agent: SocialAgent, candidates: readonly NeighborView[]) => ScoredChoice | null> = [
  deliberateSteal,
  deliberateSabotage,
  deliberateAttack,
  deliberateRumor,
  deliberateGift,
  (agent) => deliberateShare(agent),
  deliberateHelpLabor,
  deliberateTeach,
  deliberateTrade,
];

export interface ChooseSocialActionOptions {
  readonly restrictToCloseTies?: boolean;
}

export function enumerateSocialActions(
  agent: SocialAgent,
  ctx: HollowDeliberationContext,
  opts: ChooseSocialActionOptions = {},
): readonly ScoredChoice[] {
  let candidates = nearbyCandidates(agent, ctx);
  if (opts.restrictToCloseTies) {
    candidates = candidates.filter((c) => isCloseTie(agent, c));
  }

  const feasible: ScoredChoice[] = [];
  for (const fn of VERB_ORDER) {
    const choice = fn(agent, candidates);
    if (choice && choice.score >= SOCIAL_ACTION_MIN_SCORE) feasible.push(choice);
  }
  return feasible;
}

export function bestCandidateIndex(candidates: readonly ScoredChoice[]): number {
  let bestIndex = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const choice = candidates[i]!;
    if (choice.score > bestScore) {
      bestScore = choice.score;
      bestIndex = i;
    }
  }
  return bestIndex;
}

export function chooseSocialAction(
  agent: SocialAgent,
  ctx: HollowDeliberationContext,
  opts: ChooseSocialActionOptions = {},
): ScoredChoice | null {
  const candidates = enumerateSocialActions(agent, ctx, opts);
  const index = bestCandidateIndex(candidates);
  return index < 0 ? null : candidates[index]!;
}
