export const ONT_STARVATION = {
  ONSET: "starvation-onset",
} as const;

export type StarvationOntology = (typeof ONT_STARVATION)[keyof typeof ONT_STARVATION];

export interface StarvationOnsetBody {
  agentId: number;
  tick: number;
}
