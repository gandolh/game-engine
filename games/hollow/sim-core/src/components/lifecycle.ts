export type Stage = "child" | "adult" | "elder";

export interface Lifecycle {
  birthTick: number;
  ageTicks: number;
  stage: Stage;
}

export interface StageThresholds {
  childAdultTicks: number;
  adultElderTicks: number;
}

export function stageForAge(ageTicks: number, thresholds: StageThresholds): Stage {
  if (ageTicks < thresholds.childAdultTicks) return "child";
  if (ageTicks < thresholds.adultElderTicks) return "adult";
  return "elder";
}
