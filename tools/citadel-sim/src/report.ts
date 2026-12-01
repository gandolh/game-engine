import { writeFileSync } from "node:fs";
import {
  capReportEvents,
  type RunReport,
  type RunReportEvent,
  type RunReportEventLog,
  type RunReportMeta,
} from "@engine/core/sim";
import { getProductionDef, type BuildingSnapshot, type RenderSnapshot } from "@citadel/sim-core";

export interface CitadelDaySummary {
  readonly day: number;
  readonly season: string;
  readonly tier: string;
  readonly pop: number;
  readonly popCap: number;
  readonly happiness: number;
  readonly breadStock: number;
  readonly woodStock: number;
  readonly buildingsNonRoad: number;
  readonly activeFires: number;
  readonly outbreakActive: boolean;
  readonly threatLevel: number;
}

export interface CitadelBuildingCounts {
  readonly nonRoad: Readonly<Record<string, number>>;
  readonly road: number;
  readonly wall: number;
  readonly gate: number;
}

export interface CitadelEndState {
  readonly tier: string;
  readonly population: number;
  readonly popCap: number;
  readonly happiness: number;
  readonly stockpiles: Readonly<Record<string, number>>;
  readonly buildings: CitadelBuildingCounts;
  readonly keepPresent: boolean;
  readonly keepSacked: boolean;
  readonly threatLevel: number;
  readonly defensiveStrength: number;
  readonly gameOver: boolean;
}

export interface CitadelComparisonEndState {
  readonly comparison: {
    readonly unmitigated: CitadelEndState;
    readonly mitigated: CitadelEndState;
  };
}

export type CitadelRunReport = RunReport<CitadelDaySummary, CitadelEndState>;
export type CitadelComparisonRunReport = RunReport<CitadelDaySummary, CitadelComparisonEndState>;

function bucketBuildings(buildings: readonly BuildingSnapshot[]): {
  counts: CitadelBuildingCounts;
  nonRoadTotal: number;
} {
  const nonRoad: Record<string, number> = {};
  let road = 0;
  let wall = 0;
  let gate = 0;
  let nonRoadTotal = 0;
  for (const b of buildings) {
    const prod = getProductionDef(b.type);
    if (prod?.isRoad === true) {
      road++;
      continue;
    }
    if (prod?.isWall === true) {
      wall++;
      continue;
    }
    if (prod?.isGate === true) {
      gate++;
      continue;
    }
    nonRoad[b.type] = (nonRoad[b.type] ?? 0) + 1;
    nonRoadTotal++;
  }
  return { counts: { nonRoad, road, wall, gate }, nonRoadTotal };
}

export function summarizeDay(snap: RenderSnapshot): CitadelDaySummary {
  const { nonRoadTotal } = bucketBuildings(snap.buildings);
  return {
    day: snap.day,
    season: snap.season,
    tier: snap.tier,
    pop: snap.population,
    popCap: snap.popCap,
    happiness: snap.happiness,
    breadStock: snap.stockpiles["bread"] ?? 0,
    woodStock: snap.stockpiles["wood"] ?? 0,
    buildingsNonRoad: nonRoadTotal,
    activeFires: snap.activeFires,
    outbreakActive: snap.outbreakActive,
    threatLevel: snap.threatLevel,
  };
}

export function summarizeEndState(snap: RenderSnapshot): CitadelEndState {
  const { counts } = bucketBuildings(snap.buildings);
  return {
    tier: snap.tier,
    population: snap.population,
    popCap: snap.popCap,
    happiness: snap.happiness,
    stockpiles: snap.stockpiles,
    buildings: counts,
    keepPresent: snap.keepPresent,
    keepSacked: snap.keepSacked,
    threatLevel: snap.threatLevel,
    defensiveStrength: snap.defensiveStrength,
    gameOver: snap.gameOver,
  };
}

export function createCitadelEventCollector(): {
  absorb: (snap: RenderSnapshot) => void;
  finish: () => RunReportEventLog;
} {
  let lastSeq = 0;
  const collected: RunReportEvent[] = [];
  let missed = 0;
  return {
    absorb(snap: RenderSnapshot): void {
      const delta = snap.eventsSeq - lastSeq;
      if (delta > 0) {
        const tail = snap.recentEvents;
        if (delta <= tail.length) {
          for (const text of tail.slice(tail.length - delta)) {
            collected.push({ tick: snap.tick, day: snap.day, text });
          }
        } else {
          missed += delta - tail.length;
          for (const text of tail) {
            collected.push({ tick: snap.tick, day: snap.day, text });
          }
        }
      }
      lastSeq = snap.eventsSeq;
    },
    finish(): RunReportEventLog {
      const capped = capReportEvents(collected);
      return { ...capped, missed };
    },
  };
}

export interface CitadelReportMetaInput {
  readonly scenario: string;
  readonly seed: number;
  readonly ticksPerDay: number;
  readonly daysSimulated: number;
}

function buildMeta(input: CitadelReportMetaInput): RunReportMeta {
  return {
    game: "citadel",
    scenario: input.scenario,
    seed: input.seed,
    ticksPerDay: input.ticksPerDay,
    daysSimulated: input.daysSimulated,
  };
}

export function buildCitadelRunReport(
  meta: CitadelReportMetaInput,
  timeline: readonly CitadelDaySummary[],
  events: RunReportEventLog,
  endState: CitadelEndState,
  outcome: { readonly gameOver: boolean; readonly note?: string },
): CitadelRunReport {
  return {
    meta: buildMeta(meta),
    timeline,
    events,
    endState,
    outcome: { gameOver: outcome.gameOver, ...(outcome.note !== undefined ? { note: outcome.note } : {}) },
  };
}

export function buildCitadelComparisonRunReport(
  meta: CitadelReportMetaInput,
  timeline: readonly CitadelDaySummary[],
  events: RunReportEventLog,
  comparison: { readonly unmitigated: CitadelEndState; readonly mitigated: CitadelEndState },
  outcome: { readonly gameOver: boolean; readonly note?: string },
): CitadelComparisonRunReport {
  return {
    meta: buildMeta(meta),
    timeline,
    events,
    endState: { comparison },
    outcome: { gameOver: outcome.gameOver, ...(outcome.note !== undefined ? { note: outcome.note } : {}) },
  };
}

export function emitCitadelReport(
  report: CitadelRunReport | CitadelComparisonRunReport,
  reportFile: string | undefined,
): void {
  const payload = JSON.stringify(report, null, 2) + "\n";
  if (reportFile !== undefined) {
    writeFileSync(reportFile, payload);
    console.error(`wrote report to ${reportFile}`);
  } else {
    process.stdout.write(payload);
  }
}
