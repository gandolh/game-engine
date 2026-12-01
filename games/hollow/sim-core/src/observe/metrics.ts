import { BEHAVIOR_GENES } from "../components";
import { FEUD_START_THRESHOLD } from "../social";
import type { BootedHollowSim, HollowSnapshot } from "../sim-bootstrap";

export interface LivingAgentRead {
  readonly id: number;
  readonly wealth: number;
  readonly behavior: Readonly<Record<string, number>>;
  readonly relationshipScores: readonly number[];
  readonly feudScores?: readonly number[];
}

export function readLivingAgents(sim: BootedHollowSim): LivingAgentRead[] {
  const out: LivingAgentRead[] = [];
  for (const e of sim.world.query("genome", "relationships", "needs")) {
    const wealthNeed = e.needs.byKind["wealth"];
    out.push({
      id: e.id ?? -1,
      wealth: wealthNeed ? wealthNeed.value : 0,
      behavior: e.genome.behavior,
      relationshipScores: [...e.relationships.byId.values()],
      feudScores: e.feud ? [...e.feud.byId.values()] : [],
    });
  }
  out.sort((a, b) => a.id - b.id);
  return out;
}

export function gini(values: readonly number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  let numerator = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const x = sorted[i]!;
    numerator += (2 * (i + 1) - n - 1) * x;
    sum += x;
  }
  if (sum === 0) return 0;
  return numerator / (n * sum);
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

export function meanPairwiseTrust(agents: readonly LivingAgentRead[]): number {
  const all: number[] = [];
  for (const a of agents) {
    for (const score of a.relationshipScores) all.push(score);
  }
  return mean(all);
}

export function wealthGini(agents: readonly LivingAgentRead[]): number {
  return gini(agents.map((a) => a.wealth));
}

export function meanGenes(agents: readonly LivingAgentRead[]): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const gene of BEHAVIOR_GENES) {
    const values: number[] = [];
    for (const a of agents) {
      const v = a.behavior[gene];
      if (v !== undefined) values.push(v);
    }
    out[gene] = mean(values);
  }
  return out;
}

export function activeFeudCount(
  agents: readonly LivingAgentRead[],
  startThreshold: number = FEUD_START_THRESHOLD,
): number {
  let n = 0;
  for (const a of agents) {
    for (const grudge of a.feudScores ?? []) {
      if (grudge >= startThreshold) n++;
    }
  }
  return n;
}

export interface CommunityStats {
  readonly count: number;
  readonly meanSize: number;
}

export function communityStats(snapshot: HollowSnapshot): CommunityStats {
  const sizes = snapshot.communities.map((c) => c.members.length);
  return { count: snapshot.communities.length, meanSize: mean(sizes) };
}

export const COOP_VERBS = ["gift", "share", "help", "teach", "trade"] as const;
export const ANTAG_VERBS = ["steal", "sabotage", "rumor", "attack"] as const;

export function sumSocialCounts(socialCounts: Readonly<Record<string, number>>, verbs: readonly string[]): number {
  let total = 0;
  for (const verb of verbs) total += socialCounts[verb] ?? 0;
  return total;
}
