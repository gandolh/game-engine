import { easeOutCubic, easeOutQuad, smoothstep } from "@engine/core/animation";
import type { CombatAction, CombatSnapshot, EnemyResult, GameSnapshot, PlayerResult } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";

export const BLOCK_NUMBER_COLOR = MATE_PAL.white;

export type FxEvent =
  | { readonly kind: "fizzle" }
  | { readonly kind: "landed"; readonly action: CombatAction; readonly amount: number; readonly blocked: number }
  | { readonly kind: "enemy_hit"; readonly amount: number; readonly blocked: number }
  | { readonly kind: "enemy_guard"; readonly block: number };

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
    events.push({ kind: "landed", action: player.action, amount: player.amount, blocked: player.blocked });
  }
  if (enemy.kind === "enemy_hit") events.push({ kind: "enemy_hit", amount: enemy.amount, blocked: enemy.blocked });
  if (enemy.kind === "enemy_guard") events.push({ kind: "enemy_guard", block: enemy.block });
  return events;
}

export function finalCombatView(last: CombatSnapshot, next: GameSnapshot): CombatSnapshot {
  const fight = next.run.lastFight;
  if (fight === null) return last;
  const player = fight.lastPlayer;
  const struck = last.phase !== "teach" && player.kind === "landed" && player.action === "attack" ? player.amount : 0;
  return {
    ...last,
    warrior: { ...last.warrior, hp: next.run.warriorHp, block: 0 },
    enemy: { ...last.enemy, hp: next.mode === "run_lost" ? Math.max(0, last.enemy.hp - struck) : 0 },
    turn: last.turn + 1,
    lastPlayer: fight.lastPlayer,
    lastEnemy: fight.lastEnemy,
  };
}

export const ENEMY_EVENT_AT_MS = 450;
export const FINAL_HOLD_MS = 700;
export const NUMBER_SCALE = 2;
export const NUMBER_RISE_PX = 24;

const LUNGE_PX = 10;
const LUNGE_OUT_MS = 80;
const LUNGE_BACK_MS = 160;
const RECOIL_PX = 6;
const RECOIL_HOLD_MS = 90;
const RECOIL_BACK_MS = 150;
const SHAKE_MIN_AMOUNT = 8;
const SHAKE_FULL_AMOUNT = 12;
const MAX_SHAKE_PX = 3;
const SHAKE_MS = 250;
const NUMBER_MS = 700;
const NUMBER_FADE_MS = 300;

export type FxTarget = "hero" | "enemy";

interface Strike {
  readonly target: FxTarget;
  readonly at: number;
  readonly amount: number;
}

interface Popup {
  readonly target: FxTarget;
  readonly at: number;
  readonly text: string;
  readonly color: string;
  readonly row: number;
}

export interface FxTimeline {
  readonly lunges: readonly number[];
  readonly strikes: readonly Strike[];
  readonly popups: readonly Popup[];
}

export interface FxSprite {
  readonly dx: number;
  readonly tint: string | undefined;
}

export interface BattleFx {
  readonly hero: FxSprite;
  readonly enemy: FxSprite;
  readonly shakeX: number;
  readonly shakeY: number;
}

export interface FxNumber {
  readonly target: FxTarget;
  readonly text: string;
  readonly color: string;
  readonly rise: number;
  readonly alpha: number;
  readonly row: number;
}

export interface FxFrame extends BattleFx {
  readonly numbers: readonly FxNumber[];
}

export function planFx(events: readonly FxEvent[], startMs: number): FxTimeline {
  const lunges: number[] = [];
  const strikes: Strike[] = [];
  const popups: Omit<Popup, "row">[] = [];
  const popup = (target: FxTarget, at: number, text: string, color: string): void => {
    popups.push({ target, at, text, color });
  };
  const rowOf = (p: Omit<Popup, "row">): number => {
    const starts = [...new Set(popups.filter((q) => q.target === p.target).map((q) => q.at))];
    return starts.length - 1 - starts.indexOf(p.at);
  };
  for (const event of events) {
    switch (event.kind) {
      case "fizzle":
        break;
      case "landed": {
        const at = startMs;
        if (event.action === "attack") {
          lunges.push(at);
          if (event.amount > 0) {
            strikes.push({ target: "enemy", at: at + LUNGE_OUT_MS, amount: event.amount });
            popup("enemy", at + LUNGE_OUT_MS, `-${event.amount}`, MATE_PAL.yellow);
          }
          if (event.blocked > 0) popup("enemy", at + LUNGE_OUT_MS, `◆ ${event.blocked}`, BLOCK_NUMBER_COLOR);
        } else if (event.amount > 0) {
          if (event.action === "heal") popup("hero", at, `+${event.amount}`, MATE_PAL.green);
          else popup("hero", at, `◆ ${event.amount}`, BLOCK_NUMBER_COLOR);
        }
        break;
      }
      case "enemy_hit": {
        const at = startMs + ENEMY_EVENT_AT_MS;
        if (event.amount > 0) {
          strikes.push({ target: "hero", at, amount: event.amount });
          popup("hero", at, `-${event.amount}`, MATE_PAL.red);
        }
        if (event.blocked > 0) popup("hero", at, `◆ ${event.blocked}`, BLOCK_NUMBER_COLOR);
        break;
      }
      case "enemy_guard":
        // A guard is no hit: no recoil, no shake, just the block it raised.
        popup("enemy", startMs + ENEMY_EVENT_AT_MS, `◆ ${event.block}`, BLOCK_NUMBER_COLOR);
        break;
    }
  }
  return { lunges, strikes, popups: popups.map((p) => ({ ...p, row: rowOf(p) })) };
}

function lungeOffset(e: number): number {
  if (e < 0) return 0;
  if (e < LUNGE_OUT_MS) return LUNGE_PX * easeOutQuad(e / LUNGE_OUT_MS);
  if (e < LUNGE_OUT_MS + LUNGE_BACK_MS) return LUNGE_PX * (1 - smoothstep((e - LUNGE_OUT_MS) / LUNGE_BACK_MS));
  return 0;
}

function recoilOffset(e: number): number {
  if (e < 0) return 0;
  if (e < RECOIL_HOLD_MS) return RECOIL_PX;
  if (e < RECOIL_HOLD_MS + RECOIL_BACK_MS) return RECOIL_PX * (1 - easeOutCubic((e - RECOIL_HOLD_MS) / RECOIL_BACK_MS));
  return 0;
}

function shakeDisplacement(e: number, amount: number): number {
  if (e < 0 || e >= SHAKE_MS || amount < SHAKE_MIN_AMOUNT) return 0;
  const trauma = Math.min(1, amount / SHAKE_FULL_AMOUNT) * (1 - e / SHAKE_MS);
  return trauma * trauma * MAX_SHAKE_PX;
}

export function sampleFx(timeline: FxTimeline, nowMs: number, reducedMotion: boolean): FxFrame {
  let heroDx = 0;
  let enemyDx = 0;
  let heroTint: string | undefined;
  let enemyTint: string | undefined;
  let shakeX = 0;
  let shakeY = 0;
  for (const at of timeline.lunges) heroDx += lungeOffset(nowMs - at);
  for (const strike of timeline.strikes) {
    const e = nowMs - strike.at;
    const held = e >= 0 && e < RECOIL_HOLD_MS;
    if (strike.target === "hero") {
      heroDx -= recoilOffset(e);
      if (held) heroTint = MATE_PAL.salmon;
    } else {
      enemyDx += recoilOffset(e);
      if (held) enemyTint = MATE_PAL.salmon;
    }
    const d = shakeDisplacement(e, strike.amount);
    shakeX += Math.sin(e * 0.137) * d;
    shakeY += Math.sin(e * 0.173) * d;
  }
  const numbers: FxNumber[] = [];
  for (const p of timeline.popups) {
    const e = nowMs - p.at;
    if (e < 0 || e >= NUMBER_MS) continue;
    const fadeFrom = NUMBER_MS - NUMBER_FADE_MS;
    numbers.push({
      target: p.target,
      text: p.text,
      color: p.color,
      rise: reducedMotion ? 0 : NUMBER_RISE_PX * easeOutCubic(e / NUMBER_MS),
      alpha: e < fadeFrom ? 1 : 1 - (e - fadeFrom) / NUMBER_FADE_MS,
      row: p.row,
    });
  }
  return {
    hero: { dx: reducedMotion ? 0 : heroDx, tint: heroTint },
    enemy: { dx: reducedMotion ? 0 : enemyDx, tint: enemyTint },
    shakeX: reducedMotion ? 0 : shakeX,
    shakeY: reducedMotion ? 0 : shakeY,
    numbers,
  };
}
