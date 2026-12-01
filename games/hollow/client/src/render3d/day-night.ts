import { dayFraction, daylightFactor } from "@engine/core/sim";
import type { Vec3 } from "@engine/core/render3d";
import { dayPhase, type DayPhase } from "@hollow/sim-core/world";

export interface DayNightState {
  readonly dayNight: number;
  readonly sunDir: Vec3;
  readonly ambient: number;
}

const NIGHT_AMBIENT = 0.22;
const DAY_AMBIENT = 0.42;

export function dayNightPhase(tick: number, ticksPerDay: number): number {
  return dayFraction(tick, ticksPerDay);
}

export function dayNightFromPhase(phase: number): DayNightState {
  const dayNight = daylightFactor(phase);
  const ambient = NIGHT_AMBIENT + (DAY_AMBIENT - NIGHT_AMBIENT) * dayNight;
  const angle = phase * Math.PI * 2 - Math.PI / 2;
  const sunDir: Vec3 = [Math.cos(angle) * 0.6, 0.5, Math.max(0.05, Math.sin(angle))];
  return { dayNight, ambient, sunDir };
}

const WASH_PHASE_ANCHOR: Readonly<Record<DayPhase, number>> = {
  commute: 0.12,
  work: 0.4,
  gather: 0.63,
  sleep: 0.88,
};
const WASH_PHASE_WIDTH: Readonly<Record<DayPhase, number>> = {
  commute: 0.28,
  work: 0.23,
  gather: 0.25,
  sleep: 0.24,
};

export function simDayPhaseWash(tick: number, ticksPerDay: number): number {
  const { phase, fractionThroughPhase } = dayPhase(tick, ticksPerDay);
  const wash = WASH_PHASE_ANCHOR[phase] + fractionThroughPhase * WASH_PHASE_WIDTH[phase];
  return ((wash % 1) + 1) % 1;
}
