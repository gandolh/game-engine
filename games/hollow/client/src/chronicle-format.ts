import { agentName } from "./agent-name";
import { ONT_FAMILY, ONT_COMMUNITY, ONT_SOCIAL, ONT_STARVATION, ONT_SHOCK } from "@hollow/sim-core/protocols";
import type { Shock, FamineShock, BoomShock, DisasterShock, PlagueShock } from "@hollow/sim-core/protocols";
import type { ChronicleEvent } from "@hollow/sim-core/observe";

function num(ev: ChronicleEvent, key: string): number | undefined {
  const v = ev[key];
  return typeof v === "number" ? v : undefined;
}

function str(ev: ChronicleEvent, key: string): string | undefined {
  const v = ev[key];
  return typeof v === "string" ? v : undefined;
}

function bool(ev: ChronicleEvent, key: string): boolean | undefined {
  const v = ev[key];
  return typeof v === "boolean" ? v : undefined;
}

function numArr(ev: ChronicleEvent, key: string): number[] {
  const v = ev[key];
  return Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
}

function shockField(ev: ChronicleEvent): Shock | undefined {
  const s = ev["shock"];
  if (s !== null && typeof s === "object" && "kind" in s) return s as Shock;
  return undefined;
}

export const CHRONICLE_CATEGORIES = [
  "births",
  "deaths",
  "pairings",
  "community",
  "cooperation",
  "antagonism",
  "famine",
  "other",
] as const;

export type ChronicleCategory = (typeof CHRONICLE_CATEGORIES)[number];

const COMMUNITY_ONTOLOGIES: ReadonlySet<string> = new Set(Object.values(ONT_COMMUNITY));
const COOP_ONTOLOGIES: ReadonlySet<string> = new Set([
  ONT_SOCIAL.GIFT,
  ONT_SOCIAL.SHARE,
  ONT_SOCIAL.HELP,
  ONT_SOCIAL.TEACH,
  ONT_SOCIAL.TRADE,
]);
const ANTAG_ONTOLOGIES: ReadonlySet<string> = new Set([
  ONT_SOCIAL.STEAL,
  ONT_SOCIAL.STEAL_DETECTED,
  ONT_SOCIAL.SABOTAGE,
  ONT_SOCIAL.RUMOR,
  ONT_SOCIAL.ATTACK,
]);
const SHOCK_ONTOLOGIES: ReadonlySet<string> = new Set(Object.values(ONT_SHOCK));

export function chronicleCategory(ontology: string): ChronicleCategory {
  if (ontology === ONT_FAMILY.BIRTH) return "births";
  if (ontology === ONT_FAMILY.DEATH) return "deaths";
  if (ontology === ONT_FAMILY.BONDED) return "pairings";
  if (COMMUNITY_ONTOLOGIES.has(ontology)) return "community";
  if (COOP_ONTOLOGIES.has(ontology)) return "cooperation";
  if (ANTAG_ONTOLOGIES.has(ontology)) return "antagonism";
  if (ontology === ONT_STARVATION.ONSET) return "famine";
  if (SHOCK_ONTOLOGIES.has(ontology)) return "famine";
  return "other";
}

export function chronicleEventActors(ev: ChronicleEvent): number[] {
  const o = ev.ontology;
  switch (o) {
    case ONT_FAMILY.BONDED: {
      const a = num(ev, "partnerAId");
      const b = num(ev, "partnerBId");
      return [a, b].filter((x): x is number => x !== undefined);
    }
    case ONT_FAMILY.BIRTH: {
      const child = num(ev, "childId");
      const pa = num(ev, "parentAId");
      const pb = num(ev, "parentBId");
      return [child, pa, pb].filter((x): x is number => x !== undefined);
    }
    case ONT_FAMILY.DEATH:
    case ONT_FAMILY.STAGE_CHANGED:
    case ONT_STARVATION.ONSET: {
      const id = num(ev, "agentId");
      return id !== undefined ? [id] : [];
    }
    case ONT_COMMUNITY.FORMED:
    case ONT_COMMUNITY.MERGED:
    case ONT_COMMUNITY.DISSOLVED:
      return numArr(ev, "memberIds");
    case ONT_COMMUNITY.JOINED:
    case ONT_COMMUNITY.LEFT: {
      const id = num(ev, "agentId");
      return id !== undefined ? [id] : [];
    }
    case ONT_COMMUNITY.SPLIT:
      return [...numArr(ev, "keptMemberIds"), ...numArr(ev, "newMemberIds"), ...numArr(ev, "strandedAgentIds")];
    case ONT_SOCIAL.SHARE: {
      const actor = num(ev, "actorId");
      return actor !== undefined ? [actor] : [];
    }
    case ONT_SOCIAL.GIFT:
    case ONT_SOCIAL.HELP:
    case ONT_SOCIAL.TEACH:
    case ONT_SOCIAL.TRADE:
    case ONT_SOCIAL.STEAL:
    case ONT_SOCIAL.STEAL_DETECTED:
    case ONT_SOCIAL.SABOTAGE:
    case ONT_SOCIAL.RUMOR:
    case ONT_SOCIAL.ATTACK: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      return [actor, target].filter((x): x is number => x !== undefined);
    }
    default:
      return [];
  }
}

export interface ChronicleFormatOptions {
  readonly ticksPerDay: number;
}

function agentOrFallback(id: number | undefined): string {
  return id !== undefined ? agentName(id) : "someone";
}

function causeLabel(cause: string | undefined): string {
  if (cause === "oldAge") return "old age";
  if (cause === "starvation") return "starvation";
  if (cause === "violence") return "violence";
  return "unknown cause";
}

function article(word: string): string {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

function bodyLine(ev: ChronicleEvent): string {
  const o = ev.ontology;
  switch (o) {
    case ONT_FAMILY.BONDED: {
      const a = num(ev, "partnerAId");
      const b = num(ev, "partnerBId");
      return `${agentOrFallback(a)} and ${agentOrFallback(b)} bond`;
    }
    case ONT_FAMILY.BIRTH: {
      const child = num(ev, "childId");
      const pa = num(ev, "parentAId");
      const pb = num(ev, "parentBId");
      return `${agentOrFallback(pa)} and ${agentOrFallback(pb)} welcome ${agentOrFallback(child)}`;
    }
    case ONT_FAMILY.DEATH: {
      const id = num(ev, "agentId");
      const cause = str(ev, "cause");
      return `${agentOrFallback(id)} dies (${causeLabel(cause)})`;
    }
    case ONT_FAMILY.STAGE_CHANGED: {
      const id = num(ev, "agentId");
      const stage = str(ev, "stage") ?? "adult";
      return `${agentOrFallback(id)} grows into ${article(stage)} ${stage}`;
    }
    case ONT_COMMUNITY.FORMED: {
      const id = num(ev, "communityId");
      const members = numArr(ev, "memberIds");
      return `Community #${id ?? "?"} forms (${members.length} members)`;
    }
    case ONT_COMMUNITY.JOINED: {
      const id = num(ev, "communityId");
      const agentId = num(ev, "agentId");
      return `${agentOrFallback(agentId)} joins community #${id ?? "?"}`;
    }
    case ONT_COMMUNITY.LEFT: {
      const id = num(ev, "communityId");
      const agentId = num(ev, "agentId");
      return `${agentOrFallback(agentId)} leaves community #${id ?? "?"}`;
    }
    case ONT_COMMUNITY.SPLIT: {
      const originalId = num(ev, "originalId");
      const newId = num(ev, "newId");
      return `Community #${originalId ?? "?"} splits into #${originalId ?? "?"} and #${newId ?? "?"}`;
    }
    case ONT_COMMUNITY.MERGED: {
      const keptId = num(ev, "keptId");
      const absorbedId = num(ev, "absorbedId");
      return `Community #${absorbedId ?? "?"} merges into #${keptId ?? "?"}`;
    }
    case ONT_COMMUNITY.DISSOLVED: {
      const id = num(ev, "communityId");
      return `Community #${id ?? "?"} dissolves`;
    }
    case ONT_SOCIAL.GIFT: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      const good = str(ev, "good") ?? "goods";
      return `${agentOrFallback(actor)} gifts ${good} to ${agentOrFallback(target)}`;
    }
    case ONT_SOCIAL.SHARE: {
      const actor = num(ev, "actorId");
      const communityId = num(ev, "communityId");
      const good = str(ev, "good") ?? "goods";
      return `${agentOrFallback(actor)} shares ${good} with community #${communityId ?? "?"}`;
    }
    case ONT_SOCIAL.HELP: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      return `${agentOrFallback(actor)} helps ${agentOrFallback(target)}`;
    }
    case ONT_SOCIAL.TEACH: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      const skill = str(ev, "skill") ?? "a skill";
      return `${agentOrFallback(actor)} teaches ${agentOrFallback(target)} ${skill}`;
    }
    case ONT_SOCIAL.TRADE: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      const accepted = bool(ev, "accepted");
      return `${agentOrFallback(actor)} trades with ${agentOrFallback(target)}${accepted === false ? " (declined)" : ""}`;
    }
    case ONT_SOCIAL.STEAL: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      const detected = bool(ev, "detected");
      return `${agentOrFallback(actor)} steals from ${agentOrFallback(target)}${detected ? " (caught)" : ""}`;
    }
    case ONT_SOCIAL.STEAL_DETECTED: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      return `${agentOrFallback(target)} catches ${agentOrFallback(actor)} stealing`;
    }
    case ONT_SOCIAL.SABOTAGE: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      const detected = bool(ev, "detected");
      return `${agentOrFallback(actor)} sabotages ${agentOrFallback(target)}${detected ? " (caught)" : ""}`;
    }
    case ONT_SOCIAL.RUMOR: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      return `${agentOrFallback(actor)} spreads a rumor about ${agentOrFallback(target)}`;
    }
    case ONT_SOCIAL.ATTACK: {
      const actor = num(ev, "actorId");
      const target = num(ev, "targetId");
      const lethal = bool(ev, "lethal");
      return `${agentOrFallback(actor)} attacks ${agentOrFallback(target)}${lethal ? " (fatal)" : ""}`;
    }
    case ONT_STARVATION.ONSET: {
      const id = num(ev, "agentId");
      return `${agentOrFallback(id)} begins starving`;
    }
    case ONT_SHOCK.FAMINE: {
      const shock = shockField(ev) as FamineShock | undefined;
      return `Famine strikes: ${shock?.resourceKind ?? "resource"} regen x${shock ? shock.factor.toFixed(2) : "?"} for ${shock?.durationTicks ?? "?"} ticks`;
    }
    case ONT_SHOCK.BOOM: {
      const shock = shockField(ev) as BoomShock | undefined;
      return `Boom: ${shock?.resourceKind ?? "resource"} regen x${shock ? shock.factor.toFixed(2) : "?"} for ${shock?.durationTicks ?? "?"} ticks`;
    }
    case ONT_SHOCK.DISASTER: {
      const shock = shockField(ev) as DisasterShock | undefined;
      return `Disaster destroys a ${shock?.resourceKind ?? "resource"} node`;
    }
    case ONT_SHOCK.PLAGUE: {
      const shock = shockField(ev) as PlagueShock | undefined;
      return `Plague drains ${shock?.need ?? "a need"} (${shock ? shock.amountPerTick : "?"}/tick for ${shock?.durationTicks ?? "?"} ticks)`;
    }
    default:
      return `Event: ${o}`;
  }
}

export function formatChronicleEvent(ev: ChronicleEvent, opts: ChronicleFormatOptions): string {
  const year = opts.ticksPerDay > 0 ? Math.floor(ev.tick / opts.ticksPerDay) : 0;
  return `Y${year}  ${bodyLine(ev)}`;
}
