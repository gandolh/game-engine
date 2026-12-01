import type { FsmState, Beliefs, Desires, Intentions, Personality, AgentInbox } from "@engine/core";
import type { Needs, RelationshipLedger } from "@engine/core/agent";
import type { HollowAgent } from "./agent";
import type { Inventory } from "./inventory";
import type { Genome } from "./genome";
import type { Lifecycle } from "./lifecycle";
import type { Skills } from "./skills";
import type { Feud } from "./feud";
import type { Occupation } from "./occupation";
import type { Disease } from "./disease";
import type { Corpse } from "./corpse";

export type HollowFsmState = "PERCEIVE" | "ACT";

export interface HollowEntity {
  id?: number;
  fsm?: FsmState<HollowFsmState>;
  beliefs?: Beliefs;
  desires?: Desires;
  intentions?: Intentions;
  personality?: Personality;
  inbox?: AgentInbox;
  agent?: HollowAgent;
  needs?: Needs;
  inventory?: Inventory;
  relationships?: RelationshipLedger;
  communityId?: number | null;
  genome?: Genome;
  lifecycle?: Lifecycle;
  householdId?: number | null;
  skills?: Skills;
  feud?: Feud;
  occupation?: Occupation;
  disease?: Disease;
  corpse?: Corpse;
  [key: string]: unknown;
}
