export const JOB_ROLES = [
  "food-gatherer",
  "material-gatherer",
  "crafter",
  "teacher",
  "caretaker",
  "grave-digger",
  "medic",
  "unassigned",
] as const;
export type JobRole = (typeof JOB_ROLES)[number];

export interface Occupation {
  role: JobRole;
}

export function makeOccupation(): Occupation {
  return { role: "unassigned" };
}
