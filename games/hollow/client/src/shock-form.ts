import { NEED_REST } from "@hollow/sim-core/economy";
import type { ResourceKind } from "@hollow/sim-core/world";
import type { Shock, ShockKind } from "@hollow/sim-core/protocols";

export const SHOCK_KINDS: readonly ShockKind[] = ["famine", "boom", "disaster", "plague"];

export interface ShockFormState {
  readonly kind: ShockKind;
  readonly resourceKind: ResourceKind;
  readonly factor: number;
  readonly durationTicks: number;
  readonly need: string;
  readonly amountPerTick: number;
}

export function defaultShockFormState(kind: ShockKind = "famine"): ShockFormState {
  return {
    kind,
    resourceKind: "food",
    factor: kind === "boom" ? 2 : 0.3,
    durationTicks: 120,
    need: NEED_REST,
    amountPerTick: 1,
  };
}

export function buildShock(form: ShockFormState): Shock {
  switch (form.kind) {
    case "famine":
      return {
        kind: "famine",
        resourceKind: form.resourceKind,
        factor: form.factor,
        durationTicks: form.durationTicks,
      };
    case "boom":
      return { kind: "boom", resourceKind: form.resourceKind, factor: form.factor, durationTicks: form.durationTicks };
    case "disaster":
      return { kind: "disaster", resourceKind: form.resourceKind };
    case "plague":
      return { kind: "plague", need: form.need, amountPerTick: form.amountPerTick, durationTicks: form.durationTicks };
  }
}
