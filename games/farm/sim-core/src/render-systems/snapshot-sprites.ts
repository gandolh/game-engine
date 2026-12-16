import type { RendererLike } from "@engine/core";
import type { Season } from "../protocols/weather";
import { frameToAtlasId, resolveFrameAndBob } from "./frames";
import { TILE } from "@engine/core/render";

function foliageSway(frame: string, wx: number, wy: number): { swayAmp: number; swayPhase: number } | undefined {
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor(wy / TILE);

  const hash = (Math.imul(tx, 2654435761) ^ Math.imul(ty, 2246822519)) >>> 0;
  const phase = (hash / 0x100000000) * (Math.PI * 2);

  if (frame.startsWith("crop/")) {
    return { swayAmp: 0.5, swayPhase: phase };
  }
  if (
    frame.startsWith("structure/tree") ||
    frame.startsWith("structure/fruit-tree") ||
    frame.startsWith("structure/bush") ||
    frame === "decoration/bush"
  ) {
    return { swayAmp: 1.0, swayPhase: phase };
  }
  return undefined;
}

/** A rectangle in world pixels: the frame's view, as `render-loop.ts` computes it for the decor and the weather. */
export interface WorldRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/**
 * How far everything one snapshot sprite draws reaches from its position: the sprite (half a tile, 1.1 tiles wide at
 * an action's pop, moved by the idle bob of 1.3 px and a sway of at most 1 px), the bubble (up to 1.5 tiles above),
 * the health bar (up to 0.84 tiles above) and the shadow (0.35 tiles below). Two tiles covers them all with room.
 */
const SPRITE_REACH = 2 * TILE;

/** The renderer's own margin around the camera box (`CULL_MARGIN` in engine/core's webgl2/renderer.ts). */
export const RENDERER_CULL_MARGIN = 32;

/**
 * A snapshot sprite whose position lies further than this outside the view is skipped before any work: nothing it
 * draws can reach the renderer's cull box. A sprite's z lift is added to it on the side it lifts toward.
 */
export const SNAPSHOT_CULL_MARGIN = SPRITE_REACH + RENDERER_CULL_MARGIN;

/**
 * Pushes the snapshot's sprites (and each one's shadow, bubble and health bar) and the meet markers.
 *
 * With `view`, a sprite whose position lies more than `SNAPSHOT_CULL_MARGIN` outside it is skipped before its frame
 * is resolved (brief 67): the renderer would cull everything it draws anyway. The renderer still culls what is
 * pushed, so the survivors are exactly those of a call without `view`, in the same order.
 */
export function pushSnapshotSprites(
  renderer: RendererLike,
  sprites: import("../snapshot").SnapshotSprite[],
  meets: import("../snapshot").SnapshotMeet[],
  farmerPositions: Map<number, { x: number; y: number }>,
  nowMs: number = 0,
  season: Season = "spring",
  playerId: number | null = null,
  view?: WorldRect,
): void {
  const meetFarmerIds = new Set<number>(meets.map((m) => m.farmerId));

  const left = view ? view.left - SNAPSHOT_CULL_MARGIN : -Infinity;
  const right = view ? view.right + SNAPSHOT_CULL_MARGIN : Infinity;
  const top = view ? view.top - SNAPSHOT_CULL_MARGIN : -Infinity;
  const bottom = view ? view.bottom + SNAPSHOT_CULL_MARGIN : Infinity;

  for (const s of sprites) {
    if (s.x < left || s.x > right || s.y < top) continue;
    // A lifted sprite is drawn higher than its position, so it may reach the view from further below.
    if (s.y > bottom && (s.z === undefined || s.z <= 0 || s.y - s.z * TILE > bottom)) continue;

    const { frame, bobY, scale } = resolveFrameAndBob(s, nowMs, season);
    const size = scale ? TILE * scale : TILE;

    const zPx = s.z ? s.z * TILE : 0;
    if (s.id !== null) {
      const HEIGHT_FADE_PX = TILE * 3;
      const t = zPx > 0 ? Math.max(0, 1 - zPx / HEIGHT_FADE_PX) : 1;
      if (t > 0) {
        renderer.pushShadow(s.x, s.y + TILE * 0.35, TILE * 0.32 * t, TILE * 0.12 * t, 0.45 * t);
      }
    }

    const isAnimatedEntity = s.id !== null && (frame.startsWith("farmer/") || frame.startsWith("npc/"));
    const sway = isAnimatedEntity ? undefined : foliageSway(frame, s.x, s.y);
    renderer.push({
      x: s.x,
      y: s.y + bobY,
      ...(zPx > 0 ? { z: zPx } : {}),
      ...(s.id !== null && s.id === playerId ? { occludable: true } : {}),
      ...(sway !== undefined ? { swayAmp: sway.swayAmp, swayPhase: sway.swayPhase } : {}),
      width: size,
      height: size,
      frame,
      atlasId: frameToAtlasId(frame),
      rotation: s.rotation,
      layer: s.layer,
      alpha: s.alpha,
      flipX: s.flipX ?? false,
      tintRgba: s.tintRgba ?? 0xffffffff,
    });

    if (s.bubble !== null && s.bubble !== undefined && s.id !== null && !meetFarmerIds.has(s.id)) {
      renderer.push({
        x: s.x,
        y: s.y - TILE,
        width: TILE,
        height: TILE,
        frame: s.bubble,
        atlasId: "items-ui",
        rotation: 0,
        layer: 89,
        alpha: 1,
      });
    }

    if (s.healthFrac !== undefined && s.id !== null) {
      const BAR_W = TILE * 0.875;
      const BAR_H = TILE * 0.1875;
      const barY = s.y - TILE * 0.75;
      renderer.push({
        x: s.x,
        y: barY,
        width: BAR_W,
        height: BAR_H,
        frame: "indicator/hpbar-bg",
        atlasId: "items-ui",
        rotation: 0,
        layer: 88,
        alpha: 1,
      });
      const frac = s.healthFrac;
      if (frac > 0) {
        const fillW = BAR_W * frac;

        renderer.push({
          x: s.x - (BAR_W - fillW) / 2,
          y: barY,
          width: fillW,
          height: BAR_H,
          frame: "indicator/hpbar-fill",
          atlasId: "items-ui",
          rotation: 0,
          layer: 88,
          alpha: 1,
        });
      }
    }
  }

  for (const meet of meets) {
    const pos = farmerPositions.get(meet.farmerId);
    if (!pos) continue;
    renderer.push({
      x: pos.x,
      y: pos.y - TILE,
      width: TILE,
      height: TILE,
      frame: "indicator/meet",
      atlasId: "items-ui",
      rotation: 0,
      layer: 90,
      alpha: 1,
    });
  }
}
