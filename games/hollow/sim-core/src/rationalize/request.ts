import { needFraction, relationshipScore } from "@engine/core/agent";
import type { HollowDeliberationContext } from "../agents/registry";
import type { ScoredChoice, SocialAgent } from "../agents/social-verbs";
import type { HollowEntity } from "../components";
import type { Community } from "../community";
import { candidateFingerprint } from "./validate";
import type {
  RationalizerCandidate,
  RationalizerGenomeSummary,
  RationalizerRelationship,
  RationalizerRequest,
  RationalizerStanding,
} from "./types";

export const RELATIONSHIP_BUDGET = 6;

const NEUTRAL_TRUST = 0.5;

const BELIEF_KEYS = ["starving", "foodDepletedTicks"] as const;

export type ConsultedAgent = HollowEntity & {
  id: number;
  genome: NonNullable<HollowEntity["genome"]>;
  needs: NonNullable<HollowEntity["needs"]>;
  relationships: NonNullable<HollowEntity["relationships"]>;
};

function summarizeGenome(agent: ConsultedAgent): RationalizerGenomeSummary {
  const g = agent.genome;
  return {
    behavior: { ...g.behavior },
    aptitude: { ...g.aptitude },
    appearance: {
      height: g.appearance.height,
      build: g.appearance.build,
      skinTone: g.appearance.skinTone,
      hairTone: g.appearance.hairTone,
    },
  };
}

function summarizeNeeds(agent: ConsultedAgent): Record<string, number> {
  const out: Record<string, number> = {};
  for (const kind of Object.keys(agent.needs.byKind).sort()) {
    const need = agent.needs.byKind[kind];
    if (need) out[kind] = needFraction(need);
  }
  return out;
}

function summarizeBeliefs(agent: ConsultedAgent): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const data = agent.beliefs?.data;
  if (!data) return out;
  for (const key of BELIEF_KEYS) {
    const value = data[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

function summarizeStanding(agent: SocialAgent, ctx: HollowDeliberationContext): RationalizerStanding {
  const communityId = agent.communityId ?? null;
  const community = communityId != null ? ctx.communities.get(communityId) : undefined;
  if (!community) {
    return { communityId: null, memberCount: 0, standing: null, isLeader: false };
  }
  return {
    communityId: community.id,
    memberCount: community.members.length,
    standing: community.standing[agent.id] ?? null,
    isLeader: community.leaderId === agent.id,
  };
}

function candidateTargetIds(candidates: readonly ScoredChoice[]): ReadonlySet<number> {
  const ids = new Set<number>();
  for (const choice of candidates) {
    const target = choice.data["targetId"];
    if (typeof target === "number") ids.add(target);
  }
  return ids;
}

function summarizeRelationships(
  agent: SocialAgent,
  ctx: HollowDeliberationContext,
  candidates: readonly ScoredChoice[],
): readonly RationalizerRelationship[] {
  const targets = candidateTargetIds(candidates);
  const householdId = agent.householdId ?? null;
  const communityId = agent.communityId ?? null;

  const scored: Array<{ readonly view: RationalizerRelationship; readonly extremity: number }> = [];
  for (const neighbor of ctx.neighbors) {
    if (neighbor.id === agent.id) continue;
    const trust = relationshipScore(agent.relationships, neighbor.id);
    const grudge = agent.feud?.byId.get(neighbor.id) ?? 0;
    const isCandidateTarget = targets.has(neighbor.id);
    scored.push({
      view: {
        peerId: neighbor.id,
        trust,
        grudge,
        sameHousehold: householdId != null && neighbor.householdId === householdId,
        sameCommunity: communityId != null && neighbor.communityId === communityId,
        isCandidateTarget,
      },
      extremity: Math.abs(trust - NEUTRAL_TRUST) + grudge,
    });
  }

  const chosen: RationalizerRelationship[] = [];
  const taken = new Set<number>();
  for (const entry of scored) {
    if (entry.view.isCandidateTarget) {
      chosen.push(entry.view);
      taken.add(entry.view.peerId);
    }
  }
  const rest = scored
    .filter((e) => !taken.has(e.view.peerId))
    .sort((a, b) => (b.extremity !== a.extremity ? b.extremity - a.extremity : a.view.peerId - b.view.peerId));
  for (const entry of rest) {
    if (chosen.length >= RELATIONSHIP_BUDGET + taken.size) break;
    chosen.push(entry.view);
  }
  chosen.sort((a, b) => a.peerId - b.peerId);
  return chosen;
}

function toRequestCandidates(candidates: readonly ScoredChoice[]): readonly RationalizerCandidate[] {
  return candidates.map((choice, index) => ({
    index,
    kind: choice.kind,
    data: { ...choice.data },
    score: choice.score,
  }));
}

export function buildRationalizerRequest(
  agent: SocialAgent,
  ctx: HollowDeliberationContext,
  candidates: readonly ScoredChoice[],
  bdiChoiceIndex: number,
): RationalizerRequest {
  return {
    site: "social",
    agentId: agent.id,
    tick: ctx.tick,
    genome: summarizeGenome(agent),
    beliefs: summarizeBeliefs(agent),
    needs: summarizeNeeds(agent),
    relationships: summarizeRelationships(agent, ctx, candidates),
    standing: summarizeStanding(agent, ctx),
    candidates: toRequestCandidates(candidates),
    bdiChoiceIndex,
    candidateFingerprint: candidateFingerprint(candidates),
  };
}

export interface VoterView {
  readonly id: number;
  readonly householdId: number | null;
}

function summarizeVoterRelationships(
  leader: ConsultedAgent,
  members: readonly VoterView[],
): readonly RationalizerRelationship[] {
  const householdId = leader.householdId ?? null;
  const scored: Array<{ readonly view: RationalizerRelationship; readonly extremity: number }> = [];
  for (const member of members) {
    if (member.id === leader.id) continue;
    const trust = relationshipScore(leader.relationships, member.id);
    const grudge = leader.feud?.byId.get(member.id) ?? 0;
    scored.push({
      view: {
        peerId: member.id,
        trust,
        grudge,
        sameHousehold: householdId != null && member.householdId === householdId,
        sameCommunity: true,
        isCandidateTarget: false,
      },
      extremity: Math.abs(trust - NEUTRAL_TRUST) + grudge,
    });
  }
  const chosen = scored
    .sort((a, b) => (b.extremity !== a.extremity ? b.extremity - a.extremity : a.view.peerId - b.view.peerId))
    .slice(0, RELATIONSHIP_BUDGET)
    .map((e) => e.view);
  chosen.sort((a, b) => a.peerId - b.peerId);
  return chosen;
}

export function buildVoteRequest(
  leader: ConsultedAgent,
  community: Community,
  members: readonly VoterView[],
  candidates: readonly ScoredChoice[],
  bdiChoiceIndex: number,
  tick: number,
  decision: Readonly<Record<string, number | string>>,
): RationalizerRequest {
  return {
    site: "governance-vote",
    agentId: leader.id,
    tick,
    genome: summarizeGenome(leader),
    beliefs: summarizeBeliefs(leader),
    needs: summarizeNeeds(leader),
    relationships: summarizeVoterRelationships(leader, members),
    standing: {
      communityId: community.id,
      memberCount: community.members.length,
      standing: community.standing[leader.id] ?? null,
      isLeader: community.leaderId === leader.id,
    },
    candidates: toRequestCandidates(candidates),
    bdiChoiceIndex,
    candidateFingerprint: candidateFingerprint(candidates),
    decision,
  };
}
