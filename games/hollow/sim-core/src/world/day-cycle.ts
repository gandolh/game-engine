export type DayPhase = "commute" | "work" | "gather" | "sleep";

export interface DayPhaseBoundary {
  readonly phase: DayPhase;
  readonly start: number;
  readonly end: number;
}

const SLEEP: DayPhaseBoundary = { phase: "sleep", start: 0.9, end: 1 };

export const DAY_PHASE_BOUNDARIES: readonly DayPhaseBoundary[] = [
  { phase: "commute", start: 0, end: 0.15 },
  { phase: "work", start: 0.15, end: 0.7 },
  { phase: "gather", start: 0.7, end: 0.9 },
  SLEEP,
];

export interface DayPhaseResult {
  readonly phase: DayPhase;
  readonly dayOfRun: number;
  readonly fractionThroughPhase: number;
}

const DEFAULT_RESULT: DayPhaseResult = {
  phase: "commute",
  dayOfRun: 0,
  fractionThroughPhase: 0,
};

export function dayPhase(tick: number, ticksPerDay: number): DayPhaseResult {
  if (!(ticksPerDay > 0) || !Number.isFinite(ticksPerDay)) {
    return DEFAULT_RESULT;
  }

  const dayOfRun = Math.floor(tick / ticksPerDay);
  const tickIntoDay = tick - dayOfRun * ticksPerDay;
  const fractionOfDay = tickIntoDay / ticksPerDay;

  const boundary = DAY_PHASE_BOUNDARIES.find((b) => fractionOfDay < b.end) ?? SLEEP;
  const span = boundary.end - boundary.start;
  const rawFraction = span > 0 ? (fractionOfDay - boundary.start) / span : 0;
  const fractionThroughPhase = Math.min(1, Math.max(0, rawFraction));
  return { phase: boundary.phase, dayOfRun, fractionThroughPhase };
}
