import type { ConsiderInput, ScoredChoice, SocialRationalizer } from "../agents/deliberation-types";
import type { Community } from "../community";
import { buildRationalizerRequest, buildVoteRequest, type ConsultedAgent, type VoterView } from "./request";
import { isSignificantDecision } from "./policy";
import { validateRationalizerResult, type AnchorOptions, type RationalizerRejectionReason } from "./validate";
import type { Rationalizer, RationalizerRequest, RationalizerResult, RationalizerSite } from "./types";

export const DEFAULT_REQUEST_TIMEOUT_TICKS = 50;

export const DEFAULT_MAX_IN_FLIGHT = 8;

export const DEFAULT_MAX_DECISION_LOG = 4096;

export interface RationalizerSeamOptions {
  readonly requestTimeoutTicks?: number;
  readonly maxInFlight?: number;
  readonly maxDecisionLog?: number;
  readonly strictCandidateSet?: boolean;
}

export interface RationalizerDecision {
  readonly tick: number;
  readonly site: RationalizerSite;
  readonly agentId: number;
  readonly requestTick: number;
  readonly provider: string;
  readonly outcome: "adopted" | "kept-default" | "declined" | "rejected";
  readonly reason: RationalizerRejectionReason | null;
  readonly rationale: string;
  readonly bdiKind: string;
  readonly chosenKind: string;
}

export interface ConsiderVoteInput {
  readonly leader: ConsultedAgent;
  readonly community: Community;
  readonly members: readonly VoterView[];
  readonly tick: number;
  readonly candidates: readonly ScoredChoice[];
  readonly bdiChoiceIndex: number;
  readonly live: boolean;
  readonly decision: Readonly<Record<string, number | string>>;
  readonly timeoutTicks: number;
}

interface InFlight {
  readonly request: RationalizerRequest;
  readonly timeoutTicks: number;
}

interface Parked {
  readonly result: RationalizerResult;
  readonly timeoutTicks: number;
}

function keyOf(site: RationalizerSite, id: number): string {
  return `${site}:${id}`;
}

function requestKey(request: RationalizerRequest): string {
  return request.site === "governance-vote"
    ? keyOf(request.site, request.standing.communityId ?? -1)
    : keyOf(request.site, request.agentId);
}

export class RationalizerSeam implements SocialRationalizer {
  private readonly provider: Rationalizer;

  private readonly requestTimeoutTicks: number;
  private readonly maxInFlight: number;
  private readonly maxDecisionLog: number;
  private readonly anchorOptions: AnchorOptions;

  private readonly inFlight = new Map<string, InFlight>();
  private readonly arrived = new Map<string, Parked>();
  private decisions: RationalizerDecision[] = [];
  private droppedDecisions = 0;
  private lastDrainedTick = -1;

  constructor(provider: Rationalizer, opts: RationalizerSeamOptions = {}) {
    this.provider = provider;

    this.requestTimeoutTicks = opts.requestTimeoutTicks ?? DEFAULT_REQUEST_TIMEOUT_TICKS;
    this.maxInFlight = opts.maxInFlight ?? DEFAULT_MAX_IN_FLIGHT;
    this.maxDecisionLog = opts.maxDecisionLog ?? DEFAULT_MAX_DECISION_LOG;
    this.anchorOptions = { strictCandidateSet: opts.strictCandidateSet ?? false };
  }

  get providerName(): string {
    return this.provider.name;
  }

  get inFlightCount(): number {
    return this.inFlight.size;
  }

  drain(tick: number): void {
    if (tick === this.lastDrainedTick) return;
    this.lastDrainedTick = tick;

    for (const result of this.provider.poll()) {
      const key = requestKey(result.request);
      const timeoutTicks = this.inFlight.get(key)?.timeoutTicks ?? this.requestTimeoutTicks;
      this.inFlight.delete(key);
      this.arrived.set(key, { result, timeoutTicks });
    }

    this.expire(tick);
  }

  private expire(tick: number): void {
    for (const [key, entry] of this.inFlight) {
      if (entry.request.tick < tick - entry.timeoutTicks) this.inFlight.delete(key);
    }
    for (const [key, entry] of this.arrived) {
      if (entry.result.request.tick >= tick - entry.timeoutTicks) continue;
      this.arrived.delete(key);
      const request = entry.result.request;
      if (request.site === "governance-vote") {
        const bdiKind = request.candidates[request.bdiChoiceIndex]?.kind ?? "";
        this.record({
          tick,
          site: request.site,
          agentId: request.agentId,
          requestTick: request.tick,
          provider: this.provider.name,
          outcome: "rejected",
          reason: "expired",
          rationale: "",
          bdiKind,
          chosenKind: bdiKind,
        });
      }
    }
  }

  consider(input: ConsiderInput): ScoredChoice {
    const { agent, ctx, candidates, bdiChoiceIndex } = input;
    return this.decide({
      site: "social",
      agentId: agent.id,
      tick: ctx.tick,
      candidates,
      bdiChoiceIndex,
      key: keyOf("social", agent.id),
      significant: () => isSignificantDecision(candidates),
      build: () => buildRationalizerRequest(agent, ctx, candidates, bdiChoiceIndex),
      timeoutTicks: this.requestTimeoutTicks,
    });
  }

  considerVote(input: ConsiderVoteInput): ScoredChoice {
    const { leader, community, members, tick, candidates, bdiChoiceIndex, decision } = input;
    return this.decide({
      site: "governance-vote",
      agentId: leader.id,
      tick,
      candidates,
      bdiChoiceIndex,
      key: keyOf("governance-vote", community.id),
      significant: () => input.live,
      build: () => buildVoteRequest(leader, community, members, candidates, bdiChoiceIndex, tick, decision),
      timeoutTicks: input.timeoutTicks,
    });
  }

  private decide(args: {
    readonly site: RationalizerSite;
    readonly agentId: number;
    readonly tick: number;
    readonly candidates: readonly ScoredChoice[];
    readonly bdiChoiceIndex: number;
    readonly key: string;
    readonly significant: () => boolean;
    readonly build: () => RationalizerRequest;
    readonly timeoutTicks: number;
  }): ScoredChoice {
    const { candidates, bdiChoiceIndex } = args;
    const bdi = candidates[bdiChoiceIndex];
    if (!bdi) {
      const [first] = candidates;
      if (first === undefined) throw new Error(`rationalizer: no ${args.site} candidates for agent ${args.agentId}`);
      return first;
    }

    const key = args.key;
    const parked = this.arrived.get(key);
    if (parked !== undefined) {
      this.arrived.delete(key);
      return this.applyAnswer(parked.result, args.tick, candidates, bdiChoiceIndex, bdi);
    }

    if (!this.inFlight.has(key) && this.inFlight.size < this.maxInFlight && args.significant()) {
      const request = args.build();
      this.inFlight.set(key, { request, timeoutTicks: args.timeoutTicks });
      this.provider.submit(request);
    }

    return bdi;
  }

  private applyAnswer(
    result: RationalizerResult,
    tick: number,
    candidates: readonly ScoredChoice[],
    bdiChoiceIndex: number,
    bdi: ScoredChoice,
  ): ScoredChoice {
    const outcome = validateRationalizerResult(result, result.request.agentId, candidates, this.anchorOptions);

    if (!outcome.accepted) {
      this.record({
        tick,
        site: result.request.site,
        agentId: result.request.agentId,
        requestTick: result.request.tick,
        provider: this.provider.name,
        outcome: "rejected",
        reason: outcome.reason,
        rationale: "",
        bdiKind: bdi.kind,
        chosenKind: bdi.kind,
      });
      return bdi;
    }

    const agreedWithSubstrate =
      outcome.choiceIndex === null ||
      (outcome.offeredIndex !== null &&
        outcome.offeredIndex !== undefined &&
        outcome.offeredIndex === result.request.bdiChoiceIndex);

    if (agreedWithSubstrate) {
      this.record({
        tick,
        site: result.request.site,
        agentId: result.request.agentId,
        requestTick: result.request.tick,
        provider: this.provider.name,
        outcome: outcome.choiceIndex === null ? "declined" : "kept-default",
        reason: null,
        rationale: outcome.rationale,
        bdiKind: bdi.kind,
        chosenKind: bdi.kind,
      });
      return bdi;
    }

    const chosen = candidates[outcome.choiceIndex];
    if (chosen === undefined) {
      throw new Error(`rationalizer: accepted choice ${outcome.choiceIndex} of ${candidates.length} candidates`);
    }
    this.record({
      tick,
      site: result.request.site,
      agentId: result.request.agentId,
      requestTick: result.request.tick,
      provider: this.provider.name,
      outcome: outcome.choiceIndex === bdiChoiceIndex ? "kept-default" : "adopted",
      reason: null,
      rationale: outcome.rationale,
      bdiKind: bdi.kind,
      chosenKind: chosen.kind,
    });
    return chosen;
  }

  private record(decision: RationalizerDecision): void {
    if (this.decisions.length >= this.maxDecisionLog) {
      this.decisions.shift();
      this.droppedDecisions++;
    }
    this.decisions.push(decision);
  }

  drainDecisions(): readonly RationalizerDecision[] {
    const batch = this.decisions;
    this.decisions = [];
    return batch;
  }

  get droppedDecisionCount(): number {
    return this.droppedDecisions;
  }
}
