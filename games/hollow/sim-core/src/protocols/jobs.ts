import type { JobRole } from "../components";

export const ONT_JOBS = {
  ROLE_CHANGED: "jobs.role-changed",
} as const;

export type JobsOntology = (typeof ONT_JOBS)[keyof typeof ONT_JOBS];

export interface RoleChangedBody {
  agentId: number;
  communityId: number | null;
  oldRole: JobRole;
  newRole: JobRole;
  tick: number;
}
