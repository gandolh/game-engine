import type { MessageBus } from "@engine/core";
import {
  ONT_FAMILY,
  ONT_COMMUNITY,
  ONT_SOCIAL,
  ONT_STARVATION,
  ONT_GOVERNANCE,
  ONT_FEUD,
  ONT_JOBS,
  ONT_MORTALITY,
} from "../protocols";
import {
  RATIONALE_MAX_CHARS,
  type RationalizerDecision,
  type RationalizerRejectionReason,
  type RationalizerSite,
} from "../rationalize";

export interface ChronicleEvent {
  readonly tick: number;
  readonly ontology: string;
  readonly [key: string]: unknown;
}

export interface DeathsByCause {
  oldAge: number;
  starvation: number;
  violence: number;
  disease: number;
}

export interface Chronicle {
  events(): readonly ChronicleEvent[];
  deathsByCause(): Readonly<DeathsByCause>;
  droppedCount(): number;
  captureRationalizerDecisions(decisions: readonly RationalizerDecision[]): void;
}

export const ONT_RATIONALIZE = {
  DECISION: "rationalize.decision",
} as const;

export type RationalizeOntology = (typeof ONT_RATIONALIZE)[keyof typeof ONT_RATIONALIZE];

export interface RationalizeDecisionBody {
  tick: number;
  site: RationalizerSite;
  agentId: number;
  requestTick: number;
  provider: string;
  outcome: "adopted" | "kept-default" | "declined" | "rejected";
  reason: RationalizerRejectionReason | null;
  rationale: string;
  bdiKind: string;
  chosenKind: string;
}

export const CHRONICLE_CAP = 50_000;

const ALL_SOCIAL_ONTOLOGIES: readonly string[] = Object.values(ONT_SOCIAL);
const ALL_FAMILY_ONTOLOGIES: readonly string[] = Object.values(ONT_FAMILY);
const ALL_COMMUNITY_ONTOLOGIES: readonly string[] = Object.values(ONT_COMMUNITY);
const ALL_GOVERNANCE_ONTOLOGIES: readonly string[] = Object.values(ONT_GOVERNANCE);
const ALL_FEUD_ONTOLOGIES: readonly string[] = Object.values(ONT_FEUD);
const ALL_JOBS_ONTOLOGIES: readonly string[] = Object.values(ONT_JOBS);
const ALL_MORTALITY_ONTOLOGIES: readonly string[] = Object.values(ONT_MORTALITY);

function bodyTick(body: Record<string, unknown>): number {
  const t = body["tick"];
  return typeof t === "number" ? t : 0;
}

export function createChronicle(bus: MessageBus, cap: number = CHRONICLE_CAP): Chronicle {
  const ring: ChronicleEvent[] = new Array(cap);
  let head = 0;
  let size = 0;
  let dropped = 0;
  let materialized: readonly ChronicleEvent[] | null = null;
  const deaths: DeathsByCause = { oldAge: 0, starvation: 0, violence: 0, disease: 0 };

  function pushEvent(ev: ChronicleEvent): void {
    if (size < cap) {
      ring[size] = ev;
      size++;
    } else {
      ring[head] = ev;
      head = (head + 1) % cap;
      dropped++;
    }
    materialized = null;
  }

  function materialize(): readonly ChronicleEvent[] {
    if (materialized) return materialized;
    const out: ChronicleEvent[] = new Array(size);
    for (let i = 0; i < size; i++) {
      out[i] = ring[(head + i) % cap] as ChronicleEvent;
    }
    materialized = out;
    return out;
  }

  const capture =
    (ontology: string) =>
    (msg: { body: Record<string, unknown> }): void => {
      pushEvent({ tick: bodyTick(msg.body), ontology, ...msg.body });
    };

  for (const ontology of ALL_FAMILY_ONTOLOGIES) {
    bus.subscribeOntology(ontology, capture(ontology));
  }
  for (const ontology of ALL_COMMUNITY_ONTOLOGIES) {
    bus.subscribeOntology(ontology, capture(ontology));
  }
  for (const ontology of ALL_SOCIAL_ONTOLOGIES) {
    bus.subscribeOntology(ontology, capture(ontology));
  }
  for (const ontology of ALL_GOVERNANCE_ONTOLOGIES) {
    bus.subscribeOntology(ontology, capture(ontology));
  }
  for (const ontology of ALL_FEUD_ONTOLOGIES) {
    bus.subscribeOntology(ontology, capture(ontology));
  }
  for (const ontology of ALL_JOBS_ONTOLOGIES) {
    bus.subscribeOntology(ontology, capture(ontology));
  }
  for (const ontology of ALL_MORTALITY_ONTOLOGIES) {
    bus.subscribeOntology(ontology, capture(ontology));
  }
  bus.subscribeOntology(ONT_STARVATION.ONSET, capture(ONT_STARVATION.ONSET));

  bus.subscribeOntology(ONT_FAMILY.DEATH, (msg) => {
    const cause = msg.body["cause"];
    if (cause === "oldAge") deaths.oldAge++;
    else if (cause === "starvation") deaths.starvation++;
    else if (cause === "violence") deaths.violence++;
    else if (cause === "disease") deaths.disease++;
  });

  function captureRationalizerDecisions(decisions: readonly RationalizerDecision[]): void {
    for (const d of decisions) {
      pushEvent({
        tick: d.tick,
        ontology: ONT_RATIONALIZE.DECISION,
        site: d.site,
        agentId: d.agentId,
        requestTick: d.requestTick,
        provider: d.provider,
        outcome: d.outcome,
        reason: d.reason,
        rationale: d.rationale.slice(0, RATIONALE_MAX_CHARS),
        bdiKind: d.bdiKind,
        chosenKind: d.chosenKind,
      });
    }
  }

  return {
    events: () => materialize(),
    deathsByCause: () => deaths,
    droppedCount: () => dropped,
    captureRationalizerDecisions,
  };
}

export function countByOntology(events: readonly ChronicleEvent[], ontology: string): number {
  let n = 0;
  for (const e of events) if (e.ontology === ontology) n++;
  return n;
}
