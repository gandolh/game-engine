export {
  personalityRegistry,
  registerPersonality,
  buildNeighborIndex,
  buildCorpseIndex,
  buildSickIndex,
} from "./registry";
export type { HollowDeliberator } from "./registry";
export type {
  HollowDeliberationContext,
  NeighborView,
  CorpseTargetView,
  SickTargetView,
  ScoredChoice,
  SocialAgent,
} from "./deliberation-types";
export { VILLAGER_KIND } from "./villager";
export { chooseSocialAction, enumerateSocialActions, bestCandidateIndex } from "./social-verbs";
export type { ChooseSocialActionOptions } from "./social-verbs";

import "./villager";
