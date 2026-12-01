export const ONT_SOCIAL = {
  GIFT: "social.gift",
  SHARE: "social.share",
  HELP: "social.help-labor",
  TEACH: "social.teach",
  TRADE: "social.trade",
  STEAL: "social.steal",
  STEAL_DETECTED: "social.steal-detected",
  SABOTAGE: "social.sabotage",
  RUMOR: "social.rumor",
  ATTACK: "social.attack",
} as const;

export type SocialOntology = (typeof ONT_SOCIAL)[keyof typeof ONT_SOCIAL];

export interface GiftBody {
  actorId: number;
  targetId: number;
  good: string;
  amount: number;
  tick: number;
}

export interface ShareBody {
  actorId: number;
  communityId: number;
  good: string;
  amount: number;
  tick: number;
}

export interface HelpLaborBody {
  actorId: number;
  targetId: number;
  good: string;
  amount: number;
  tick: number;
}

export interface TeachBody {
  actorId: number;
  targetId: number;
  skill: string;
  before: number;
  after: number;
  tick: number;
}

export interface TradeBody {
  actorId: number;
  targetId: number;
  offerGood: string;
  offerAmount: number;
  wantGood: string;
  wantAmount: number;
  accepted: boolean;
  tick: number;
}

export interface StealBody {
  actorId: number;
  targetId: number;
  good: string;
  amount: number;
  detected: boolean;
  tick: number;
}

export interface StealDetectedBody {
  actorId: number;
  targetId: number;
  actorGx: number;
  actorGy: number;
  tick: number;
}

export interface SabotageBody {
  actorId: number;
  targetId: number;
  good: string;
  amountDestroyed: number;
  detected: boolean;
  tick: number;
}

export interface RumorBody {
  actorId: number;
  targetId: number;
  actorGx: number;
  actorGy: number;
  tick: number;
}

export interface AttackBody {
  actorId: number;
  targetId: number;
  lethal: boolean;
  tick: number;
}
