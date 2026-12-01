import type { LoadedAtlasImage } from "../assets/loader";
import { createOffscreen } from "./raster2d";
import type { Ctx2D } from "./sprite-types";
import { rgbOf } from "./palette";
import type { UIQuad } from "./renderer";

/**
 * Shared screen-space UI quad rasterizer used by every renderer backend.
 *
 * The single backend (`WebGl2Renderer`, via the `Overlay2D`
 * screen-space canvas) drive their UI layer through this single helper so the two
 * backends paint identically. The supplied `ctx` MUST already be in identity
 * (screen) transform; this helper applies its own `dpr` scaling so the caller
 * passes CSS-pixel quad coordinates while the backing store is device pixels.
 *
 * UI draws after the world + wash, so the caller is responsible for ordering.
 * Quads are drawn in submission order with no sorting.
 */
export function drawUIQuad(ctx: Ctx2D, atlases: Map<string, LoadedAtlasImage>, quad: UIQuad, dpr: number): void {
  const alpha = quad.alpha ?? 1;
  if (alpha <= 0 || quad.width <= 0 || quad.height <= 0) return;

  const dx = quad.x * dpr;
  const dy = quad.y * dpr;
  const dw = quad.width * dpr;
  const dh = quad.height * dpr;

  ctx.globalAlpha = alpha;

  if (quad.atlasId !== undefined && quad.frame !== undefined) {
    const atlas = atlases.get(quad.atlasId);
    if (!atlas) {
      warnMissing(`drawUIQuad: atlas sheet "${quad.atlasId}" not loaded (frame "${quad.frame}")`);
      ctx.globalAlpha = 1;
      return;
    }
    if (atlas.manifest.frames[quad.frame] === undefined) {
      warnMissing(`drawUIQuad: frame "${quad.frame}" not in atlas "${quad.atlasId}"`);
      ctx.globalAlpha = 1;
      return;
    }
    const r = atlas.frameRect(quad.frame);

    const rgb = quad.color !== undefined ? rgbHex(quad.color) : 0xffffff;
    if (rgb !== 0xffffff) {
      const tinted = tintedFrame(atlas, quad.frame, r, rgb);
      if (tinted !== null) {
        ctx.drawImage(tinted, 0, 0, r.w, r.h, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
        return;
      }
    }
    ctx.drawImage(atlas.bitmap, r.x, r.y, r.w, r.h, dx, dy, dw, dh);
  } else if (quad.color !== undefined) {
    ctx.fillStyle = quad.color;
    ctx.fillRect(dx, dy, dw, dh);
  }

  ctx.globalAlpha = 1;
}

const warnedMessages = new Set<string>();
function warnMissing(message: string): void {
  if (warnedMessages.has(message)) return;
  warnedMessages.add(message);
  console.warn(message);
}

function rgbHex(hex: string): number {
  const [r, g, b] = rgbOf(hex);
  return ((r << 16) | (g << 8) | b) >>> 0;
}

const TINT_CACHE_CAP_PER_ATLAS = 4096;
const tintCaches = new WeakMap<LoadedAtlasImage, Map<string, OffscreenCanvas | HTMLCanvasElement>>();

function tintedFrame(
  atlas: LoadedAtlasImage,
  frame: string,
  r: { x: number; y: number; w: number; h: number },
  rgb: number,
): OffscreenCanvas | HTMLCanvasElement | null {
  let cache = tintCaches.get(atlas);
  if (cache === undefined) {
    cache = new Map();
    tintCaches.set(atlas, cache);
  }
  const key = `${frame}/${rgb}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  let canvas: OffscreenCanvas | HTMLCanvasElement;
  try {
    canvas = createOffscreen(r.w, r.h);
  } catch {
    return null;
  }
  const bctx = canvas.getContext("2d") ?? null;
  if (bctx === null) return null;

  bctx.globalAlpha = 1;
  bctx.globalCompositeOperation = "source-over";
  bctx.drawImage(atlas.bitmap, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  bctx.globalCompositeOperation = "multiply";
  bctx.fillStyle = `#${rgb.toString(16).padStart(6, "0")}`;
  bctx.fillRect(0, 0, r.w, r.h);
  bctx.globalCompositeOperation = "destination-in";
  bctx.drawImage(atlas.bitmap, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  bctx.globalCompositeOperation = "source-over";

  if (cache.size >= TINT_CACHE_CAP_PER_ATLAS) cache.clear();
  cache.set(key, canvas);
  return canvas;
}
