import type { UISurface } from "@engine/ui";
import type { EnemySprite } from "@mathquest/sim-core";
import { COMBAT_ATLAS_ID, COMBAT_SPRITES } from "@mathquest/atlas-recipes";
import { MATE_PAL } from "../render/mate-palette";

export function spriteScale(u: number): number {
  return Math.max(2, Math.floor(u));
}

export function frameScale(u: number, sprite: { height: number; units: number }): number {
  return Math.max(2, Math.floor((u * sprite.units) / sprite.height));
}

function shadow(s: UISurface, cx: number, baseY: number, halfW: number): void {
  s.rect(cx - halfW + 3, baseY - 2, halfW * 2, 6, MATE_PAL.ink, 0.28);
  s.rect(cx - halfW * 0.7 + 3, baseY + 1, halfW * 1.4, 3, MATE_PAL.ink, 0.28);
}

function drawCreature(
  s: UISurface,
  frame: string,
  cx: number,
  baseY: number,
  u: number,
  shadowUnits: number,
  tint?: string,
): void {
  const sprite = COMBAT_SPRITES[frame];
  if (sprite === undefined) return;
  const k = frameScale(u, sprite);
  const x = Math.round(cx) - sprite.anchorX * k;
  const y = Math.round(baseY) - sprite.height * k;
  shadow(s, Math.round(cx), Math.round(baseY), shadowUnits * spriteScale(u));
  s.sprite(x, y, sprite.width * k, sprite.height * k, COMBAT_ATLAS_ID, frame, 1, tint);
}

function frameTop(frame: string, baseY: number, u: number): number {
  const sprite = COMBAT_SPRITES[frame];
  if (sprite === undefined) return Math.round(baseY);
  return Math.round(baseY) - sprite.height * frameScale(u, sprite);
}

export function heroTop(baseY: number, u: number): number {
  return frameTop("hero", baseY, u);
}

export function enemyTop(sprite: EnemySprite, baseY: number, u: number): number {
  return frameTop(`enemy/${sprite}`, baseY, u);
}

export function drawHero(s: UISurface, cx: number, baseY: number, u: number, tint?: string): void {
  drawCreature(s, "hero", cx, baseY, u, 8, tint);
}

export const ENEMY_SPRITE_DRAW: Record<
  EnemySprite,
  (s: UISurface, cx: number, baseY: number, u: number, tint?: string) => void
> = {
  dragon: (s, cx, baseY, u, tint) => drawCreature(s, "enemy/dragon", cx, baseY, u, 11, tint),
  balaur: (s, cx, baseY, u, tint) => drawCreature(s, "enemy/balaur", cx, baseY, u, 12, tint),
  strigoi: (s, cx, baseY, u, tint) => drawCreature(s, "enemy/strigoi", cx, baseY, u, 6, tint),
  varcolac: (s, cx, baseY, u, tint) => drawCreature(s, "enemy/varcolac", cx, baseY, u, 8, tint),
  capcaun: (s, cx, baseY, u, tint) => drawCreature(s, "enemy/capcaun", cx, baseY, u, 11, tint),
  muma: (s, cx, baseY, u, tint) => drawCreature(s, "enemy/muma", cx, baseY, u, 8, tint),
};
