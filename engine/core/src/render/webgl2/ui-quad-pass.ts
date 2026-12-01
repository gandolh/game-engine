import type { UIQuad } from "../renderer";
import type { LoadedAtlasImage } from "../../assets/loader";
import type { ViewUniform } from "../view-uniform";
import { rgbOf } from "../palette";
import type { GlAtlasStore } from "./gl-atlas-store";
import type { GlSpriteInstance, SpriteBatch } from "./sprite-batch";

interface UiDrawGroup {
  texture: WebGLTexture | null;
  first: number;
  count: number;
}

const rgbCache = new Map<string, readonly [number, number, number]>();

function floatsOf(hex: string): readonly [number, number, number] {
  const hit = rgbCache.get(hex);
  if (hit !== undefined) return hit;
  const [r, g, b] = rgbOf(hex);
  const parsed = [r / 255, g / 255, b / 255] as const;
  rgbCache.set(hex, parsed);
  return parsed;
}

const WHITE = [1, 1, 1] as const;

const warnedMessages = new Set<string>();
function warnMissing(message: string): void {
  if (warnedMessages.has(message)) return;
  warnedMessages.add(message);
  console.warn(message);
}

/**
 * The screen-space `ViewUniform` that maps DEVICE pixels (origin top-left, y
 * down) onto clip space, for a drawing buffer of `canvasW` x `canvasH`.
 *
 * Same convention as every other pass (see ../view-uniform.ts): `scaleY` is
 * ALREADY NEGATIVE — the y-flip is baked in here and must not be re-applied in
 * `sprite.vert.glsl`.
 *
 *   x = 0        -> clipX = -1      x = canvasW -> clipX = +1
 *   y = 0        -> clipY = +1      y = canvasH -> clipY = -1
 *
 * `timeSec`/`windStrength` are zeroed rather than inherited: UI instances always
 * carry `swayAmp = 0`, which zeroes the wind term outright, so passing the
 * world's animated values would only make an identical frame look
 * time-dependent to anyone reading a capture.
 */
export function screenSpaceView(canvasW: number, canvasH: number): ViewUniform {
  return {
    scaleX: 2 / canvasW,
    scaleY: -2 / canvasH,
    offsetX: -1,
    offsetY: 1,
    timeSec: 0,
    windStrength: 0,
  };
}

export class UiQuadPass {
  private readonly _groups: UiDrawGroup[] = [];
  private _groupLen = 0;

  /** Instances packed by the last `pack()` call (quads that were skipped do not count). */
  private _instanceCount = 0;

  private readonly _inst: GlSpriteInstance = {
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    u0: 0,
    v0: 0,
    u1: 0,
    v1: 0,
    rotation: 0,
    flipX: 0,
    r: 1,
    g: 1,
    b: 1,
    a: 1,
    swayPhase: 0,
    swayAmp: 0,
  };

  /** Number of draw groups the last `pack()` produced (the `drawArraysInstanced` count). */
  get groupCount(): number {
    return this._groupLen;
  }

  /** Number of quads the last `pack()` actually turned into instances. */
  get instanceCount(): number {
    return this._instanceCount;
  }

  /**
   * Append `quads[0, quadLen)` to `batch`, coalescing consecutive same-texture
   * quads into draw groups.
   *
   * MUST be called before the caller's `batch.upload()`, and the group ranges it
   * records are only valid until the next `batch.begin()`.
   *
   * Quads are packed in SUBMISSION ORDER with no sorting — UI is painter-ordered
   * (a panel background must land under its own glyphs), exactly as the CPU
   * flush was. That is also why groups are runs rather than a per-atlas bucket:
   * sorting by texture would reorder overlapping panels.
   */
  pack(
    batch: SpriteBatch,
    store: GlAtlasStore,
    atlases: ReadonlyMap<string, LoadedAtlasImage>,
    quads: readonly UIQuad[],
    quadLen: number,
    dpr: number,
  ): void {
    this._groupLen = 0;
    this._instanceCount = 0;

    let runTexture: WebGLTexture | null = null;
    let runFirst = 0;
    let runCount = 0;

    const flushRun = (): void => {
      if (runCount === 0 || runTexture === null) return;
      let rec = this._groups[this._groupLen];
      if (rec === undefined) {
        rec = { texture: null, first: 0, count: 0 };
        this._groups[this._groupLen] = rec;
      }
      rec.texture = runTexture;
      rec.first = runFirst;
      rec.count = runCount;
      this._groupLen += 1;
      runCount = 0;
      runTexture = null;
    };

    for (let qi = 0; qi < quadLen; qi += 1) {
      const quad = quads[qi];
      if (quad === undefined) continue;

      const alpha = quad.alpha ?? 1;
      if (alpha <= 0 || quad.width <= 0 || quad.height <= 0) continue;

      const inst = this._inst;
      let texture: WebGLTexture;

      if (quad.atlasId !== undefined && quad.frame !== undefined) {
        const atlas = atlases.get(quad.atlasId);
        if (atlas === undefined) {
          warnMissing(`uiQuadPass: atlas sheet "${quad.atlasId}" not loaded (frame "${quad.frame}")`);
          continue;
        }
        if (atlas.manifest.frames[quad.frame] === undefined) {
          warnMissing(`uiQuadPass: frame "${quad.frame}" not in atlas "${quad.atlasId}"`);
          continue;
        }
        store.uvInto(quad.atlasId, quad.frame, inst);
        texture = store.texture(quad.atlasId);
      } else if (quad.color !== undefined) {
        inst.u0 = 0;
        inst.v0 = 0;
        inst.u1 = 1;
        inst.v1 = 1;
        texture = store.whiteTexture();
      } else {
        continue;
      }

      const rgb = quad.color !== undefined ? floatsOf(quad.color) : WHITE;
      inst.r = rgb[0];
      inst.g = rgb[1];
      inst.b = rgb[2];
      inst.a = alpha;

      inst.x = (quad.x + quad.width / 2) * dpr;
      inst.y = (quad.y + quad.height / 2) * dpr;
      inst.w = quad.width * dpr;
      inst.h = quad.height * dpr;

      if (texture !== runTexture) {
        flushRun();
        runTexture = texture;
        runFirst = batch.count;
      }
      batch.add(inst);
      runCount += 1;
      this._instanceCount += 1;
    }

    flushRun();
  }

  /**
   * Draw the groups recorded by the last `pack()`.
   *
   * Brackets the whole group loop in one `beginPass`/`endPass` (the sweep-05
   * structure): everything invariant — program, view uniforms, texture unit,
   * blend mode, VAO — is set once, and each group issues only its texture bind
   * and attribute re-point.
   *
   * `setView` is re-issued here because the caller set the WORLD view on this
   * same batch earlier in the frame. That is safe: the world groups have already
   * been drawn by the time this runs, and `endFrame` re-sets the world view at
   * the top of every frame.
   */
  draw(gl: WebGL2RenderingContext, batch: SpriteBatch, view: ViewUniform): void {
    if (this._groupLen === 0) return;

    batch.setView(view);
    batch.beginPass(gl);
    for (let gi = 0; gi < this._groupLen; gi += 1) {
      const grp = this._groups[gi];
      if (grp === undefined || grp.texture === null) continue;
      batch.drawRange(gl, grp.texture, grp.first, grp.count);
    }
    batch.endPass(gl);
  }

  /** Drop cached texture handles — call when the GL context was lost and every
   *  handle this pass recorded is dead. Groups are rebuilt from scratch each
   *  frame anyway; this just makes a stale handle unreachable in between. */
  reset(): void {
    this._groupLen = 0;
    this._instanceCount = 0;
    for (const grp of this._groups) grp.texture = null;
  }
}
