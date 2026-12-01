export const BASELINE_TICKS_PER_DAY = 20;

export function scaleTicks(baseTicks: number, ticksPerDay: number): number {
  return Math.max(1, Math.round((baseTicks * ticksPerDay) / BASELINE_TICKS_PER_DAY));
}
