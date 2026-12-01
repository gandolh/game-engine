import type { ResourceKind } from "../world";

export type ShockKind = "famine" | "boom" | "disaster" | "plague";

export interface FamineShock {
  readonly kind: "famine";
  readonly resourceKind: ResourceKind;
  readonly factor: number;
  readonly durationTicks: number;
}

export interface BoomShock {
  readonly kind: "boom";
  readonly resourceKind: ResourceKind;
  readonly factor: number;
  readonly durationTicks: number;
}

export interface DisasterShock {
  readonly kind: "disaster";
  readonly resourceKind: ResourceKind;
}

export interface PlagueShock {
  readonly kind: "plague";
  readonly need: string;
  readonly amountPerTick: number;
  readonly durationTicks: number;
}

export type Shock = FamineShock | BoomShock | DisasterShock | PlagueShock;

export interface Intervention {
  readonly seq: number;
  readonly tick: number;
  readonly shock: Shock;
}

export const ONT_SHOCK = {
  FAMINE: "shock.famine",
  BOOM: "shock.boom",
  DISASTER: "shock.disaster",
  PLAGUE: "shock.plague",
} as const;

export type ShockOntology = (typeof ONT_SHOCK)[keyof typeof ONT_SHOCK];

export interface ShockAppliedBody {
  readonly tick: number;
  readonly seq: number;
  readonly shock: Shock;
}

export function shockOntology(kind: ShockKind): ShockOntology {
  switch (kind) {
    case "famine":
      return ONT_SHOCK.FAMINE;
    case "boom":
      return ONT_SHOCK.BOOM;
    case "disaster":
      return ONT_SHOCK.DISASTER;
    case "plague":
      return ONT_SHOCK.PLAGUE;
  }
}
