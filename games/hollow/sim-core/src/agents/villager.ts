import type { With } from "@engine/core";
import { needFraction } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { NEED_FOOD, NEED_REST, SEEK_THRESHOLD_FRACTION, REST_SEEK_THRESHOLD_FRACTION } from "../economy";
import { INDUSTRIOUSNESS_REST_INFLUENCE } from "../family/constants";
import { SOCIAL_COOLDOWN_TICKS } from "../social/deliberation-constants";
import { dayPhase, HEARTH_TILE, GRAVEYARD_TILE } from "../world";
import { medicTreatsRemaining } from "../mortality";
import { registerPersonality } from "./registry";
import type { HollowDeliberationContext, ScoredChoice, SocialAgent } from "./deliberation-types";
import { chooseSocialAction, enumerateSocialActions, bestCandidateIndex } from "./social-verbs";

const ROUTINE_GOTO_PRIORITY = 60;

type Villager = With<HollowEntity, "agent" | "needs" | "intentions">;

function canDeliberate(agent: HollowEntity): agent is Villager {
  return agent.agent !== undefined && agent.needs !== undefined && agent.intentions !== undefined;
}

function homeAnchor(agent: Villager, ctx: HollowDeliberationContext): { gx: number; gy: number } {
  const pos = agent.agent;
  const communityId = agent.communityId ?? null;
  const community = communityId != null ? ctx.communities.get(communityId) : undefined;
  if (!community || community.territory.length === 0) {
    return { gx: pos.gx, gy: pos.gy };
  }
  let sumX = 0;
  let sumY = 0;
  for (const tile of community.territory) {
    sumX += tile.gx;
    sumY += tile.gy;
  }
  return { gx: Math.round(sumX / community.territory.length), gy: Math.round(sumY / community.territory.length) };
}

function offSocialCooldown(agent: Villager, ctx: HollowDeliberationContext): boolean {
  const last = agent.agent.lastSocialActTick;
  return last === undefined || ctx.tick - last >= SOCIAL_COOLDOWN_TICKS;
}

function tryQueueSocialAction(agent: Villager, ctx: HollowDeliberationContext, restrictToCloseTies: boolean): boolean {
  if (!offSocialCooldown(agent, ctx)) return false;
  const social = tryChooseSocialAction(agent, ctx, restrictToCloseTies);
  if (!social) return false;
  agent.intentions.queue.push({ kind: social.kind, data: social.data, priority: 50 });
  agent.agent.lastSocialActTick = ctx.tick;
  return true;
}

function applyGatherOrSleepRoutine(agent: Villager, ctx: HollowDeliberationContext, phase: "gather" | "sleep"): true {
  const { agent: pos, intentions } = agent;
  const target = phase === "gather" ? HEARTH_TILE : homeAnchor(agent, ctx);

  if (pos.gx !== target.gx || pos.gy !== target.gy) {
    intentions.queue.push({ kind: "goto", data: { gx: target.gx, gy: target.gy }, priority: ROUTINE_GOTO_PRIORITY });
    return true;
  }

  tryQueueSocialAction(agent, ctx, phase !== "gather");
  return true;
}

export const VILLAGER_KIND = "villager";

function restSeekThreshold(agent: HollowEntity): number {
  const industriousness = agent.genome?.behavior["industriousness"];
  if (industriousness === undefined) return REST_SEEK_THRESHOLD_FRACTION;
  const factor = 1 - (industriousness - 0.5) * INDUSTRIOUSNESS_REST_INFLUENCE;
  return Math.max(0, Math.min(1, REST_SEEK_THRESHOLD_FRACTION * factor));
}

function tryChooseSocialAction(
  agent: HollowEntity,
  ctx: HollowDeliberationContext,
  restrictToCloseTies: boolean,
): ScoredChoice | null {
  if (
    agent.id === undefined ||
    !agent.agent ||
    !agent.needs ||
    !agent.inventory ||
    !agent.genome ||
    !agent.relationships ||
    !agent.skills
  ) {
    return null;
  }
  const social = agent as SocialAgent;
  const seam = ctx.rationalizer;
  if (!seam) return chooseSocialAction(social, ctx, { restrictToCloseTies });

  const candidates = enumerateSocialActions(social, ctx, { restrictToCloseTies });
  const bdiChoiceIndex = bestCandidateIndex(candidates);
  if (bdiChoiceIndex < 0) return null;
  return seam.consider({ agent: social, ctx, candidates, bdiChoiceIndex });
}

function fallbackWorkNodeKind(agent: HollowEntity): "food" | "material" {
  return agent.occupation?.role === "food-gatherer" ? "food" : "material";
}

const CARE_ACT_PRIORITY = 40;

function chebyshev(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

function applyGraveDiggerRoutine(agent: Villager, ctx: HollowDeliberationContext): boolean {
  const { agent: pos, intentions } = agent;

  if (pos.carryingCorpseId != null) {
    if (pos.gx !== GRAVEYARD_TILE.gx || pos.gy !== GRAVEYARD_TILE.gy) {
      intentions.queue.push({
        kind: "goto",
        data: { gx: GRAVEYARD_TILE.gx, gy: GRAVEYARD_TILE.gy },
        priority: ROUTINE_GOTO_PRIORITY,
      });
    } else {
      intentions.queue.push({ kind: "bury_corpse", data: {}, priority: CARE_ACT_PRIORITY });
    }
    return true;
  }

  let target: { id: number; gx: number; gy: number } | null = null;
  let bestDist = Infinity;
  for (const corpse of ctx.corpses) {
    const d = chebyshev(pos.gx, pos.gy, corpse.gx, corpse.gy);
    if (d < bestDist) {
      bestDist = d;
      target = corpse;
    }
  }
  if (!target) return false; // no bodies to bury — fall through to normal work

  if (pos.gx !== target.gx || pos.gy !== target.gy) {
    intentions.queue.push({ kind: "goto", data: { gx: target.gx, gy: target.gy }, priority: ROUTINE_GOTO_PRIORITY });
  } else {
    intentions.queue.push({ kind: "collect_corpse", data: { corpseId: target.id }, priority: CARE_ACT_PRIORITY });
  }
  return true;
}

function applyMedicRoutine(agent: Villager, ctx: HollowDeliberationContext): boolean {
  const { agent: pos, intentions } = agent;
  const dayOfRun = dayPhase(ctx.tick, ctx.ticksPerDay).dayOfRun;
  if (medicTreatsRemaining(agent, dayOfRun, ctx.medicMaxTreatmentsPerDay) <= 0) return false;

  let target: { id: number; gx: number; gy: number } | null = null;
  let bestDist = Infinity;
  for (const patient of ctx.sick) {
    const d = chebyshev(pos.gx, pos.gy, patient.gx, patient.gy);
    if (d < bestDist) {
      bestDist = d;
      target = patient;
    }
  }
  if (!target) return false; // no untreated patients — fall through to normal work

  if (bestDist > 1) {
    intentions.queue.push({ kind: "goto", data: { gx: target.gx, gy: target.gy }, priority: ROUTINE_GOTO_PRIORITY });
  } else {
    intentions.queue.push({ kind: "treat", data: { patientId: target.id }, priority: CARE_ACT_PRIORITY });
  }
  return true;
}

function villagerDeliberate(agent: HollowEntity, ctx: HollowDeliberationContext): void {
  if (!canDeliberate(agent)) return;
  const { needs, agent: pos, intentions } = agent;

  intentions.queue.length = 0;

  const food = needs.byKind[NEED_FOOD];
  if (food && needFraction(food) <= SEEK_THRESHOLD_FRACTION) {
    const node = ctx.resources.nearestNode("food", pos.gx, pos.gy);
    if (node) {
      intentions.queue.push({ kind: "seek_food", data: { nodeId: node.id }, priority: 100 });
      return;
    }
  }

  const rest = needs.byKind[NEED_REST];
  if (rest && needFraction(rest) <= restSeekThreshold(agent)) {
    intentions.queue.push({ kind: "rest", data: {}, priority: 80 });
    return;
  }

  const phase = dayPhase(ctx.tick, ctx.ticksPerDay).phase;
  if (phase === "gather" || phase === "sleep") {
    applyGatherOrSleepRoutine(agent, ctx, phase);
    return;
  }

  const role = agent.occupation?.role;
  if (role === "grave-digger" && applyGraveDiggerRoutine(agent, ctx)) return;
  if (role === "medic" && applyMedicRoutine(agent, ctx)) return;

  if (tryQueueSocialAction(agent, ctx, true)) return;

  const workNode = ctx.resources.nearestNode(fallbackWorkNodeKind(agent), pos.gx, pos.gy);
  if (workNode) {
    intentions.queue.push({ kind: "work", data: { nodeId: workNode.id }, priority: 10 });
  }
}

registerPersonality(VILLAGER_KIND, villagerDeliberate);
