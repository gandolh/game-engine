export const ONT_COMMUNITY = {
  FORMED: "community.formed",
  JOINED: "community.joined",
  LEFT: "community.left",
  SPLIT: "community.split",
  MERGED: "community.merged",
  DISSOLVED: "community.dissolved",
} as const;

export type CommunityOntology = (typeof ONT_COMMUNITY)[keyof typeof ONT_COMMUNITY];

export interface CommunityFormedBody {
  communityId: number;
  memberIds: number[];
  tick: number;
}

export interface CommunityJoinedBody {
  communityId: number;
  agentId: number;
  tick: number;
}

export interface CommunityLeftBody {
  communityId: number;
  agentId: number;
  tick: number;
}

export interface CommunitySplitBody {
  originalId: number;
  newId: number;
  keptMemberIds: number[];
  newMemberIds: number[];
  strandedAgentIds: number[];
  tick: number;
}

export interface CommunityMergedBody {
  keptId: number;
  absorbedId: number;
  memberIds: number[];
  tick: number;
}

export interface CommunityDissolvedBody {
  communityId: number;
  memberIds: number[];
  tick: number;
}
