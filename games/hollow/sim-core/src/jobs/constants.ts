import { SURPLUS_FOOD_THRESHOLD } from "../social/deliberation-constants";
import type { JobRole } from "../components";

export const JOBS_ASSIGN_INTERVAL_TICKS = 50;

export const ASSIGNABLE_JOB_ROLES: readonly [JobRole, ...JobRole[]] = [
  "food-gatherer",
  "material-gatherer",
  "crafter",
  "teacher",
  "caretaker",
  "grave-digger",
  "medic",
];

export const ROLE_CRAFTER_MATERIAL_WEIGHT = 0.7;
export const ROLE_CRAFTER_CURIOSITY_WEIGHT = 0.3;
export const ROLE_TEACHER_CURIOSITY_WEIGHT = 0.6;
export const ROLE_TEACHER_SOCIABILITY_WEIGHT = 0.4;
export const ROLE_CARETAKER_LOYALTY_WEIGHT = 0.6;
export const ROLE_CARETAKER_SOCIABILITY_WEIGHT = 0.4;
export const ROLE_GRAVEDIGGER_INDUSTRIOUSNESS_WEIGHT = 0.6;
export const ROLE_GRAVEDIGGER_LOYALTY_WEIGHT = 0.4;
export const ROLE_MEDIC_CURIOSITY_WEIGHT = 0.6;
export const ROLE_MEDIC_LOYALTY_WEIGHT = 0.4;

export const JOBS_DEMAND_PERCAPITA_TARGET = 5;
export const JOBS_DEMAND_BIAS_WEIGHT = 0.3;

export const JOBS_CORPSE_DEMAND_TARGET = 4;
export const JOBS_SICK_DEMAND_TARGET = 2;
export const JOBS_GRAVEDIGGER_DEMAND_BIAS_WEIGHT = 0.7;
export const JOBS_MEDIC_DEMAND_BIAS_WEIGHT = 0.6;

export const ROLE_CARE_FIT_SCALE = 0.5;

export const JOBS_PRODUCTION_SURPLUS_FRACTION = 0.5;
export const JOBS_FOOD_WORK_SESSION_TARGET = SURPLUS_FOOD_THRESHOLD * 2;

export const ROLE_SHARE_BIAS = 0.15;
export const ROLE_TEACH_BIAS = 0.15;
export const ROLE_TEACH_COMMUNITY_BONUS = 0.2;
export const ROLE_CARETAKER_BIAS = 0.15;
export const ROLE_CARETAKER_NEEDY_SELECTION_WEIGHT = 0.2;
