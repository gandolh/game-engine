import type { Ctx2D } from "./sprite-types";
import type { ViewUniform } from "./view-uniform";
import { effectiveDpr } from "./dpr";

export class Overlay2D {
  /** overlay must NOT clear to a solid color */
  readonly clearColorIsTransparent = true as const;

  /** The 2D context handed to particles, weather, and wash draws. */
  readonly ctx: Ctx2D;

  private readonly overlayCanvas: HTMLCanvasElement;

  /**
   * Creates and CSS-positions a new `<canvas>` as a sibling of `baseCanvas`.
   *
   * `baseCanvas` is whatever GPU canvas this overlay stacks over (a WebGL2 canvas
   * going forward). The overlay canvas shares the same CSS box as it:
   *   - same position/left/top (copied from baseCanvas.style at construction time)
   *   - same CSS width/height (kept in sync every `beginFrame`)
   *   - `pointer-events: none` so it never intercepts input
   *   - `z-index` one above the base canvas so it renders on top
   *
   * If `baseCanvas.parentElement` is null (detached / test context) the overlay is
   * created and fully usable; it simply isn't inserted into the DOM.
   */
  constructor(baseCanvas: HTMLCanvasElement) {
    const overlay = document.createElement("canvas");

    const baseStyle = baseCanvas.style;
    overlay.style.position = baseStyle.position || "absolute";
    overlay.style.left = baseStyle.left || "0";
    overlay.style.top = baseStyle.top || "0";

    overlay.style.pointerEvents = "none";

    const baseZ = parseInt(baseCanvas.style.zIndex || "0", 10);
    overlay.style.zIndex = String(isNaN(baseZ) ? 1 : baseZ + 1);

    if (baseCanvas.parentElement !== null) {
      baseCanvas.parentElement.insertBefore(overlay, baseCanvas.nextSibling);
    }

    const ctx2d = overlay.getContext("2d");
    if (!ctx2d) throw new Error("Overlay2D: failed to acquire 2d context for overlay canvas");
    ctx2d.imageSmoothingEnabled = false;

    this.overlayCanvas = overlay;
    this.ctx = ctx2d;
  }

  /**
   * Must be called once per frame, before any drawing.
   *
   * Matches the overlay canvas's device-pixel size to the base (GPU) canvas using the
   * same DPR rule used throughout the renderer stack (see `effectiveDpr` in `./dpr`,
   * also used by `GlContext.resize` / `WebGl2Renderer.beginFrame`):
   *
   *   dpr = effectiveDpr()
   *   canvas.width  = floor(clientW * dpr)
   *   canvas.height = floor(clientH * dpr)
   *
   * The overlay CSS width/height is also kept in sync every frame so window resize and
   * DPR changes (e.g. moving the window to a high-DPI display) are handled automatically.
   *
   * Clears to **transparent** (NOT a solid colour — the GPU canvas provides the
   * background).  The caller must not rely on the previous frame's content surviving.
   *
   * `clientW` / `clientH` are the base canvas's CSS size as the caller read it at the start of
   * the frame. The overlay does not read them itself: it is drawn at the end of the frame, after
   * the UI may have written the accessibility mirror, and a size read there forces the browser to
   * lay the page out a second time (brief 66).
   */
  beginFrame(clientW: number, clientH: number): void {
    const dpr = effectiveDpr();

    const desiredW = Math.max(1, Math.floor(clientW * dpr));
    const desiredH = Math.max(1, Math.floor(clientH * dpr));

    const cssW = `${clientW}px`;
    const cssH = `${clientH}px`;
    if (this.overlayCanvas.style.width !== cssW) this.overlayCanvas.style.width = cssW;
    if (this.overlayCanvas.style.height !== cssH) this.overlayCanvas.style.height = cssH;

    if (this.overlayCanvas.width !== desiredW || this.overlayCanvas.height !== desiredH) {
      this.overlayCanvas.width = desiredW;
      this.overlayCanvas.height = desiredH;
    }

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, desiredW, desiredH);
  }

  /**
   * Applies the same world→screen transform the GPU sprite pass uses, so particles and
   * weather (authored in world pixels) are positioned identically on both surfaces.
   *
   * The transform exactly mirrors `WebGl2Renderer.endFrame`:
   *
   *   ctx.setTransform(scaleX, 0, 0, scaleY, offsetX, offsetY)
   *
   * where the four values come from the screen-pixel `ViewUniform` variant the renderer
   * computes from the camera each frame (see `view-uniform.ts`'s header comment — this is
   * the POSITIVE-scale, device-pixel-offset variant, not the GPU clip-space one).
   *
   * ViewUniform field semantics assumed here:
   *   scaleX / scaleY  — world-px → canvas device-px scale factors
   *   offsetX / offsetY — pan in device pixels (already pixel-snapped by the renderer
   *                        when `pixelSnap` is true)
   *
   * offsetX/offsetY must be expressed in **device pixels** (not CSS pixels), consistent
   * with how the GPU pass uses the sibling clip-space view. If a caller computes them in
   * a different unit, it must convert before calling `applyWorldTransform`.
   */
  applyWorldTransform(view: ViewUniform): void {
    this.ctx.setTransform(view.scaleX, 0, 0, view.scaleY, view.offsetX, view.offsetY);
    this.ctx.imageSmoothingEnabled = false;
  }

  /**
   * Resets the canvas transform to screen (identity) space so the caller can paint the
   * day/night wash across the full canvas extent without a world-space transform in effect.
   */
  resetTransform(): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
