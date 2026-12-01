import { CITADEL_PAL as EDG } from "./citadel-palette";
import type { RendererLike } from "@engine/core";
import { TILE_SIZE } from "@citadel/sim-core";
import type { BuildingSnapshot } from "@citadel/sim-core";
import { packTint, quadToSprite } from "./quads";
import type { QuadSpec } from "./quads";

const LAYER_WEAR = 11;

const WEAR_SOOT_MAX_ALPHA = 0.55;
const WEAR_CRACK_MAX_ALPHA = 0.5;

export function wearFactor(b: BuildingSnapshot, clockMs = 0): number {
  if (b.burning) {
    const ramped = Math.min(1, Math.max(0, clockMs) / 4000);
    return 0.4 + 0.6 * ramped;
  }
  if (b.onFire) return 0.25;
  return 0;
}

export function wearOverlayQuads(b: BuildingSnapshot, factor: number): QuadSpec[] {
  if (factor <= 0) return [];
  const f = Math.min(1, factor);
  const px = b.x * TILE_SIZE;
  const py = b.y * TILE_SIZE;
  const pw = b.w * TILE_SIZE;
  const ph = b.h * TILE_SIZE;

  const quads: QuadSpec[] = [];

  const sootAlpha = Math.round(0xff * WEAR_SOOT_MAX_ALPHA * f);
  quads.push({
    x: px,
    y: py,
    width: pw,
    height: ph,
    tintRgba: packTint(EDG.ink, sootAlpha),
  });

  if (f >= 0.5) {
    const crackAlpha = Math.round(0xff * WEAR_CRACK_MAX_ALPHA * f);
    const crackHex = EDG.woodDark;
    const thick = Math.max(1, TILE_SIZE * 0.12);
    quads.push({
      x: px + pw * 0.2,
      y: py,
      width: pw * 0.6,
      height: thick,
      tintRgba: packTint(crackHex, crackAlpha),
    });
    const corner = Math.min(pw, ph) * 0.3;
    quads.push({
      x: px + pw - corner,
      y: py + ph - corner,
      width: corner,
      height: corner,
      tintRgba: packTint(crackHex, crackAlpha),
    });
  }
  return quads;
}

export function pushWearOverlay(renderer: RendererLike, buildings: readonly BuildingSnapshot[], clockMs = 0): void {
  for (const b of buildings) {
    const factor = wearFactor(b, clockMs);
    if (factor <= 0) continue;
    for (const q of wearOverlayQuads(b, factor)) {
      renderer.push(quadToSprite(q, LAYER_WEAR));
    }
  }
}
