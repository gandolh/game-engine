import type { Rng } from "@engine/core";

export function rollEnemyIntent(rng: Rng, base: number, roll: number): number {
  return base + rng.int(0, roll);
}
