export type DayPhase = "commute" | "work" | "gather" | "sleep";

export interface DayPhaseBoundary {
  readonly phase: DayPhase;
  readonly start: number;
  readonly end: number;
}

export const DAY_PHASE_BOUNDARIES: readonly DayPhaseBoundary[] = [
  { phase: "commute", start: 0, end: 0.15 },
  { phase: "work", start: 0.15, end: 0.7 },
  { phase: "gather", start: 0.7, end: 0.9 },
  { phase: "sleep", start: 0.9, end: 1 },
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

  const lastIndex = DAY_PHASE_BOUNDARIES.length - 1;
  for (let i = 0; i <= lastIndex; i++) {
    const boundary = DAY_PHASE_BOUNDARIES[i]!;
    if (fractionOfDay < boundary.end || i === lastIndex) {
      const span = boundary.end - boundary.start;
      const rawFraction = span > 0 ? (fractionOfDay - boundary.start) / span : 0;
      const fractionThroughPhase = Math.min(1, Math.max(0, rawFraction));
      return { phase: boundary.phase, dayOfRun, fractionThroughPhase };
    }
  }

  /* istanbul ignore next -- unreachable: the loop's last-index branch above
   * always matches before falling off the end. */
  return DEFAULT_RESULT;
}
