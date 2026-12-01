import type { HollowEntity } from "../components";
import { MEDIC_MAX_TREATMENTS_PER_DAY } from "./constants";

export function medicTreatsRemaining(
  agent: HollowEntity,
  dayOfRun: number,
  cap: number = MEDIC_MAX_TREATMENTS_PER_DAY,
): number {
  const a = agent.agent;
  if (!a) return 0;
  const used = a.medicTreatDay === dayOfRun ? (a.medicTreatsToday ?? 0) : 0;
  return Math.max(0, cap - used);
}

export function recordMedicTreatment(agent: HollowEntity, dayOfRun: number): void {
  const a = agent.agent;
  if (!a) return;
  if (a.medicTreatDay !== dayOfRun) {
    a.medicTreatDay = dayOfRun;
    a.medicTreatsToday = 0;
  }
  a.medicTreatsToday = (a.medicTreatsToday ?? 0) + 1;
}
