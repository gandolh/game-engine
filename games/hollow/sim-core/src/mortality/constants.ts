export const STARVATION_DEATH_DAYS = 3;

export const CORPSE_ROT_DELAY_DAYS = 2;

export const DISEASE_SPREAD_RADIUS = 2;
export const DISEASE_INFECT_PROB_PER_TICK = 0.008;

export const DISEASE_MORTALITY_PROB_PER_DAY = 0.1;
export const DISEASE_SELF_RECOVERY_DAYS = 5;
export const DISEASE_MEDIC_RECOVERY_DAYS = 2;

export const MEDIC_MAX_TREATMENTS_PER_DAY = 3;

export function daysToTicks(days: number, ticksPerDay: number): number {
  if (!(ticksPerDay > 0) || !Number.isFinite(ticksPerDay)) return 0;
  return Math.round(days * ticksPerDay);
}

export function isDayBoundary(tick: number, ticksPerDay: number): boolean {
  if (!(ticksPerDay > 0) || !Number.isFinite(ticksPerDay)) return false;
  return tick > 0 && tick % ticksPerDay === 0;
}
