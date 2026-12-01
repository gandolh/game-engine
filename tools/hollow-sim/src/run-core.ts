import { bootstrapHollowSim } from "@hollow/sim-core/sim-bootstrap";
import type { HollowSimOptions } from "@hollow/sim-core/sim-bootstrap";
import type { LineageEntry } from "@hollow/sim-core/lineage";
import { ONT_COMMUNITY } from "@hollow/sim-core/protocols";
import {
  createChronicle,
  countByOntology,
  sumSocialCounts,
  COOP_VERBS,
  ANTAG_VERBS,
  MetricsSampler,
  type ChronicleEvent,
  type DeathsByCause,
  type MetricsRow,
} from "@hollow/sim-core/observe";
import { loadPersonaSeed, applyPersonaSeed, personaSeedToSimOptions } from "./persona";
import { loadInterventionLog } from "./intervention-log";

export interface RunOptions {
  simOptions: HollowSimOptions;
  ticksPerYear: number;
  maxYears: number;
  personaSeedPath?: string;
  interventionLogPath?: string;
  chronicleCap?: number;
}

export interface RunSummary {
  readonly seed: number;
  readonly ticksRun: number;
  readonly generationsOfDescent: number;
  readonly finalPopulation: number;
  readonly totalBirths: number;
  readonly deathsByCause: Readonly<DeathsByCause>;
  readonly totalCoopEvents: number;
  readonly totalAntagEvents: number;
  readonly communitiesFormed: number;
  readonly communitiesDissolved: number;
  readonly droppedEventCount: number;
}

export const HOLLOW_CLI_CHRONICLE_CAP = 250_000;

export interface RunResult {
  readonly metricsRows: MetricsRow[];
  readonly events: ChronicleEvent[];
  readonly lineage: LineageEntry[];
  readonly summary: RunSummary;
}

export function runResearch(opts: RunOptions): RunResult {
  const personaSeed = opts.personaSeedPath !== undefined ? loadPersonaSeed(opts.personaSeedPath) : undefined;
  const simOptions: HollowSimOptions = personaSeed
    ? { ...opts.simOptions, ...personaSeedToSimOptions(personaSeed) }
    : opts.simOptions;

  const sim = bootstrapHollowSim(simOptions);
  const chronicle = createChronicle(sim.bus, opts.chronicleCap ?? HOLLOW_CLI_CHRONICLE_CAP);

  if (personaSeed) applyPersonaSeed(sim, personaSeed);

  if (opts.interventionLogPath !== undefined) {
    sim.loadInterventionLog(loadInterventionLog(opts.interventionLogPath));
  }

  const metricsRows: MetricsRow[] = [];
  const sampler = new MetricsSampler();

  metricsRows.push(sampler.sample(sim, chronicle, 0));

  const totalTicks = opts.maxYears * opts.ticksPerYear;
  for (let tick = 1; tick <= totalTicks; tick++) {
    sim.tick();
    const decisions = sim.rationalizer?.drainDecisions();
    if (decisions !== undefined && decisions.length > 0) {
      chronicle.captureRationalizerDecisions(decisions);
    }
    if (tick % opts.ticksPerYear === 0) {
      metricsRows.push(sampler.sample(sim, chronicle, tick / opts.ticksPerYear));
    }
  }

  const finalSnap = sim.getSnapshot();
  const events = [...chronicle.events()];
  const deathsByCause = { ...chronicle.deathsByCause() };

  return {
    metricsRows,
    events,
    lineage: sim.lineage.all(),
    summary: {
      seed: simOptions.seed,
      ticksRun: finalSnap.tick,
      generationsOfDescent: sim.lineage.generationsOfDescent(),
      finalPopulation: finalSnap.aliveCount,
      totalBirths: finalSnap.bornCount,
      deathsByCause,
      totalCoopEvents: sumSocialCounts(finalSnap.socialCounts, COOP_VERBS),
      totalAntagEvents: sumSocialCounts(finalSnap.socialCounts, ANTAG_VERBS),
      communitiesFormed: countByOntology(events, ONT_COMMUNITY.FORMED),
      communitiesDissolved: countByOntology(events, ONT_COMMUNITY.DISSOLVED),
      droppedEventCount: chronicle.droppedCount(),
    },
  };
}
