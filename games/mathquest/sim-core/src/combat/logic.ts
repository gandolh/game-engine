import type { Rng } from "@engine/core";
import { GUARD_BLOCK, HEAVY_EXTRA } from "./constants";
import type { IntentKind } from "./types";

export interface EnemyIntent {
  readonly kind: IntentKind;
  /** The hit for a strike or heavy, the block for a guard. */
  readonly amount: number;
}

export function rollEnemyIntent(rng: Rng, kind: IntentKind, base: number, roll: number): EnemyIntent {
  switch (kind) {
    case "strike":
      return { kind, amount: base + rng.int(0, roll) };
    case "heavy":
      return { kind, amount: base + rng.int(0, roll) + HEAVY_EXTRA };
    case "guard":
      return { kind, amount: GUARD_BLOCK };
  }
}
