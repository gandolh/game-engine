export {
  personalityRegistry,
  registerPersonality,
  buildNeighborIndex,
  buildCorpseIndex,
  buildSickIndex,
} from "./registry";
export type {
  HollowDeliberationContext,
  HollowDeliberator,
  NeighborView,
  CorpseTargetView,
  SickTargetView,
} from "./registry";
export { VILLAGER_KIND } from "./villager";
export { chooseSocialAction, enumerateSocialActions, bestCandidateIndex } from "./social-verbs";
export type { ScoredChoice, SocialAgent, ChooseSocialActionOptions } from "./social-verbs";

import "./villager";
