import type { CombatAction, EnemyResult, GameSnapshot, PlayerResult } from "@mathquest/sim-core";

export type FxEvent =
  | { readonly kind: "fizzle" }
  | { readonly kind: "landed"; readonly action: CombatAction; readonly amount: number }
  | { readonly kind: "enemy_hit"; readonly amount: number; readonly blocked: number };

export function detectFxEvents(prev: GameSnapshot | null, next: GameSnapshot): FxEvent[] {
  if (prev === null || prev.mode !== "combat") return [];
  const before = prev.combat;
  let player: PlayerResult;
  let enemy: EnemyResult;
  if (next.mode === "combat") {
    const after = next.combat;
    if (after.phase === "teach" && before.phase !== "teach") {
      return after.lastPlayer.kind === "fizzle" ? [{ kind: "fizzle" }] : [];
    }
    if (after.turn <= before.turn) return [];
    player = after.lastPlayer;
    enemy = after.lastEnemy;
  } else {
    if (next.run.lastFight === null) return [];
    player = next.run.lastFight.lastPlayer;
    enemy = next.run.lastFight.lastEnemy;
  }
  const events: FxEvent[] = [];
  if (before.phase !== "teach" && player.kind === "landed") {
    events.push({ kind: "landed", action: player.action, amount: player.amount });
  }
  if (enemy.kind === "enemy_hit") events.push({ kind: "enemy_hit", amount: enemy.amount, blocked: enemy.blocked });
  return events;
}
