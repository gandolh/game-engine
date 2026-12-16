import type { Camera2D } from "../camera";
import type { LoadedAtlasImage } from "../../assets/loader";
import type { ParticleSystem } from "../particles";
import type {
  RendererLike,
  WashOptions,
  WeatherLike,
  DecorateFn,
  Sprite,
  LightOverlay,
  UIQuad,
  CloudOptions,
} from "../renderer";
import { drawUIQuad } from "../ui-draw";
import type { StaticRegion } from "../static-region";
import type { PatchedImage, StaticLayerInfo } from "../static-patches";
import { EDG } from "../palette";
import { effectiveDpr } from "../dpr";
import type { ViewUniform } from "../view-uniform";
import { GlContext } from "./gl-context";
import { GlAtlasStore } from "./gl-atlas-store";
import { SpriteBatch } from "./sprite-batch";
import type { GlSpriteInstance } from "./sprite-batch";
import { ShadowBatch } from "./shadow-batch";
import { Overlay2D } from "../overlay-2d";
import { StaticLayerPass } from "./static-layer-pass";
import { TileChunkPass } from "./tile-chunk-pass";
import type { TileChunkDecor } from "./tile-chunk-pass";
import { WaterPass } from "./water-pass";
import type { VisibleRect } from "./static-layer-pass";
import { ParticleBatch } from "./particle-batch";
import { WeatherPass } from "./weather-pass";
import { TintPass } from "./tint-pass";
import { CloudShadowPass } from "./cloud-shadow-pass";
import { OverlayLightPass } from "./overlay-light-pass";
import type { OverlayLightView } from "./overlay-light-pass";
import { UiQuadPass, screenSpaceView } from "./ui-quad-pass";
import { RainField } from "../rain-field";
import { GhostGrid, ghostCoveredLinear, ghostLinearWork, GHOST_GRID_MIN_WORK } from "./ghost-grid";
import { SpriteSorter } from "../sprite-sort";

const CULL_MARGIN = 32;
const GHOST_ALPHA = 0.4;
const GHOST_UI_LAYER = 80;

interface ShadowRecord {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
}

interface DrawGroup {
  texture: WebGLTexture | null;
  atlasId: string;
  first: number;
  count: number;
}

function hexToRgbaFloats(hex: string, alpha = 1): [number, number, number, number] {
  let c = hex.trim();
  if (c.startsWith("#")) c = c.slice(1);
  if (c.length === 3) c = c.charAt(0) + c.charAt(0) + c.charAt(1) + c.charAt(1) + c.charAt(2) + c.charAt(2);
  const n = parseInt(c, 16);
  return [((n >> 16) & 0xff) / 255, ((n >> 8) & 0xff) / 255, (n & 0xff) / 255, alpha];
}

function tintFloats(
  inst: { r: number; g: number; b: number; a: number },
  tintRgba: number | undefined,
  spriteAlpha: number,
): void {
  const t = tintRgba !== undefined ? tintRgba >>> 0 : 0xffffffff;
  inst.r = ((t >>> 24) & 0xff) / 255;
  inst.g = ((t >>> 16) & 0xff) / 255;
  inst.b = ((t >>> 8) & 0xff) / 255;
  inst.a = spriteAlpha;
}

/**
 * The engine's single render backend.
 *
 * Almost everything here is backend-neutral CPU work — viewport culling, z-sorting,
 * per-atlas draw-group coalescing, the ghost/occluder redraw pass, and the UI
 * draw-list. Only the last stretch of `endFrame` talks to GL. That split is why the
 * WebGPU→WebGL2 migration was tractable: the expensive logic never knew which API
 * it was feeding.
 *
 * **Provenance references in this directory.** Comments here cite `../webgpu/*.ts`
 * and `*.wgsl` files ("port of", "literal translation of", "mirrors"). Those files
 * were this code's source and were **deleted 2026-08-18** with the backend — they
 * are history recoverable from git, not paths to open. See
 * corpus/briefs/engine/superseded/webgpu/TOMBSTONE.md.
 *
 * **Draw order is load-bearing.** water → static → shadows → sprites (grouped by
 * atlas) → GPU particles → GPU weather → additive overlay light → cloud → day/night
 * wash → screen-space UI quads (instanced; sweep-04), then the 2D overlay canvas on
 * top for the CPU effects fallback. Reordering produces a plausible-looking but
 * wrong frame — e.g. night glows darkened by the very wash they are meant to lift,
 * or UI buried under the world.
 *
 * The UI is the one pass with TWO homes. It normally draws last on the GL canvas
 * through `UiQuadPass`; on a frame where the `Overlay2D` canvas also paints (CPU
 * particles/weather), it falls back to the pre-sweep-04 `drawUIQuad` flush on that
 * overlay instead, because the overlay is stacked above the GL canvas and would
 * otherwise cover it. See `_overlayWillPaint`.
 */
export class WebGl2Renderer implements RendererLike {
  readonly camera: Camera2D;
  clearColor: string;
  pixelSnap: boolean;

  private readonly _canvas: HTMLCanvasElement;
  private readonly _glCtx: GlContext;
  private _store: GlAtlasStore;
  private _batch: SpriteBatch;
  private _shadowBatch: ShadowBatch;
  private readonly _overlay: Overlay2D;
  private _staticPass: StaticLayerPass;
  /** The tile-chunk spike (corpus brief 21): when built, it draws in place of the static layer. */
  private _tileChunks: TileChunkPass | null = null;
  private _waterPass: WaterPass;
  private _particleBatch: ParticleBatch;
  private _weatherPass: WeatherPass;
  private _tintPass: TintPass;
  private _cloudPass: CloudShadowPass;
  private _overlayLightPass: OverlayLightPass;

  private _cloudOpts: CloudOptions | undefined = undefined;

  useGpuEffects = true;

  private readonly _atlases: Map<string, LoadedAtlasImage> = new Map();

  private _queue: Sprite[] = [];
  private _queueLen = 0;
  /** The canvas's CSS size, read once in `beginFrame`. */
  private _clientW = 0;
  private _clientH = 0;
  private readonly _sorter = new SpriteSorter();

  private _shadowQueue: ShadowRecord[] = [];
  private _shadowLen = 0;

  private _uiQueue: UIQuad[] = [];
  private _uiLen = 0;
  private _uiActive = false;

  private readonly _uiPass = new UiQuadPass();

  profileUi = false;
  lastUiFlush = { ms: 0, quads: 0 };

  lastUiDraw = { gpu: false, groups: 0, instances: 0 };

  lastDrawStats = { groups: 0, ghostGroups: 0, sprites: 0, atlases: 0, sortMs: 0, ghostMs: 0 };

  private _occludableIdx: number[] = [];
  private readonly _ghostGrid = new GhostGrid();
  ghostUsesGrid = false;

  private _groups: DrawGroup[] = [];
  private _groupLen = 0;
  /** `_textureOf`'s one-entry memo, cleared at the start of every frame's grouping. */
  private _lastTextureId: string | null = null;
  private _lastTexture: WebGLTexture | null = null;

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

  private _cullLeft = -Infinity;
  private _cullRight = Infinity;
  private _cullTop = -Infinity;
  private _cullBottom = Infinity;

  private _staticLayerW = 0;
  private _staticLayerH = 0;

  private _bakeArgs:
    | {
        sprites: readonly Sprite[];
        worldWidth: number;
        worldHeight: number;
        decorate?: DecorateFn;
        region?: StaticRegion;
      }
    | PatchedImage
    | undefined = undefined;

  private _waterPatternArgs:
    | {
        frame: string;
        atlasId: string;
        tileSize: number;
        pixelScale?: number;
      }
    | undefined = undefined;

  private _waterDepthMaskArgs:
    | {
        data: Uint8Array;
        tilesX: number;
        tilesY: number;
        worldWidthPx: number;
        worldHeightPx: number;
        tilePxSize: number;
      }
    | undefined = undefined;

  private _waterScroll = { x: 0, y: 0 };
  private _waterSwell = { alpha: 0, x: 0, y: 0 };

  /** True between `webglcontextlost` and the end of the rebuild. Hosts may show
   *  a "restoring" hint; frames are skipped while it holds. */
  private _restoring = false;

  /** Fires when the GL context is lost, and again once state has been rebuilt.
   *  `lost === true` means rendering has stopped; `false` means it resumed. */
  onContextStateChange: ((lost: boolean) => void) | undefined = undefined;

  private constructor(
    canvas: HTMLCanvasElement,
    camera: Camera2D,
    glCtx: GlContext,
    store: GlAtlasStore,
    batch: SpriteBatch,
    shadowBatch: ShadowBatch,
    overlay: Overlay2D,
    staticPass: StaticLayerPass,
    waterPass: WaterPass,
    particleBatch: ParticleBatch,
    weatherPass: WeatherPass,
    tintPass: TintPass,
    cloudPass: CloudShadowPass,
    overlayLightPass: OverlayLightPass,
  ) {
    this.camera = camera;
    this.clearColor = EDG.black;
    this.pixelSnap = true;
    this._canvas = canvas;
    this._glCtx = glCtx;
    this._store = store;
    this._batch = batch;
    this._shadowBatch = shadowBatch;
    this._overlay = overlay;
    this._staticPass = staticPass;
    this._waterPass = waterPass;
    this._particleBatch = particleBatch;
    this._weatherPass = weatherPass;
    this._tintPass = tintPass;
    this._cloudPass = cloudPass;
    this._overlayLightPass = overlayLightPass;

    glCtx.onContextLost(() => {
      this._restoring = true;
      this.onContextStateChange?.(true);
    });
    glCtx.onContextRestored(() => {
      this._rebuildGpuState();
      this._restoring = false;
      this.onContextStateChange?.(false);
    });
  }

  /**
   * Re-create every GPU object after a context restore, then replay the retained
   * CPU-side inputs.
   *
   * A restored context hands back the SAME `gl` object, but every texture, buffer,
   * program and VAO it previously vended is gone and cannot be read back — so recovery
   * is necessarily "rebuild, then replay", not "repair". That is why the bake calls and
   * water state are retained on the way in.
   *
   * `Overlay2D` is deliberately NOT rebuilt: it is a 2D canvas, unaffected by GL context
   * loss. Only GL-owned state is re-created here.
   */
  private _rebuildGpuState(): void {
    const glCtx = this._glCtx;
    const gl = glCtx.gl;

    this._store = new GlAtlasStore(gl);
    this._batch = new SpriteBatch(gl);
    this._shadowBatch = new ShadowBatch(gl);
    this._staticPass = new StaticLayerPass(glCtx, this._textureLimit);
    this._waterPass = new WaterPass(glCtx);
    this._particleBatch = new ParticleBatch(glCtx);
    this._weatherPass = new WeatherPass(glCtx);
    this._tintPass = new TintPass(gl);
    this._cloudPass = new CloudShadowPass(gl);
    this._overlayLightPass = new OverlayLightPass(gl);

    this._groupLen = 0;
    for (const grp of this._groups) grp.texture = null;
    this._uiPass.reset();

    for (const atlas of this._atlases.values()) this._store.add(atlas);

    const bake = this._bakeArgs;
    if (bake && "manifest" in bake) {
      this._staticPass.bakeImage(bake);
    } else if (bake) {
      this._staticPass.bake(bake.sprites, this._atlases, bake.worldWidth, bake.worldHeight, bake.decorate, bake.region);
    }
    const wp = this._waterPatternArgs;
    if (wp) {
      this._waterPass.bakePattern(this._atlases, wp.frame, wp.atlasId, wp.tileSize, wp.pixelScale);
    }
    const dm = this._waterDepthMaskArgs;
    if (dm) {
      this._waterPass.setDepthMask(dm.data, dm.tilesX, dm.tilesY, dm.worldWidthPx, dm.worldHeightPx, dm.tilePxSize);
    }
    this._waterPass.setScroll(this._waterScroll.x, this._waterScroll.y);
    this._waterPass.setSwell(this._waterSwell.alpha, this._waterSwell.x, this._waterSwell.y);
    this._tileChunks?.restore();
  }

  /** True while the GL context is lost / mid-rebuild. Frames are skipped; the sim is
   *  unaffected. Hosts can use this to show a "restoring graphics" hint. */
  get isRestoring(): boolean {
    return this._restoring;
  }

  /** The host's cap on the static layer's texture size (see `CreateRendererOptions.textureLimit`). */
  private _textureLimit = Number.POSITIVE_INFINITY;

  static create(canvas: HTMLCanvasElement, camera: Camera2D, textureLimit = Number.POSITIVE_INFINITY): WebGl2Renderer {
    const glCtx = GlContext.create(canvas);
    const { gl } = glCtx;

    const store = new GlAtlasStore(gl);
    const batch = new SpriteBatch(gl);
    const shadowBatch = new ShadowBatch(gl);
    const overlay = new Overlay2D(canvas);
    const staticPass = new StaticLayerPass(glCtx, textureLimit);
    const waterPass = new WaterPass(glCtx);
    const particleBatch = new ParticleBatch(glCtx);
    const weatherPass = new WeatherPass(glCtx);
    const tintPass = new TintPass(gl);
    const cloudPass = new CloudShadowPass(gl);
    const overlayLightPass = new OverlayLightPass(gl);

    const renderer = new WebGl2Renderer(
      canvas,
      camera,
      glCtx,
      store,
      batch,
      shadowBatch,
      overlay,
      staticPass,
      waterPass,
      particleBatch,
      weatherPass,
      tintPass,
      cloudPass,
      overlayLightPass,
    );
    renderer._textureLimit = textureLimit;
    return renderer;
  }

  addAtlas(atlas: LoadedAtlasImage): void {
    if (!this._glCtx.isLost()) {
      const gl = this._glCtx.gl;
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      const { id, width, height } = atlas.manifest;
      if (width > max || height > max) {
        throw new RangeError(
          `addAtlas: atlas "${id}" is ${width}x${height}px but this device's MAX_TEXTURE_SIZE is ${max}px. ` +
            `Pack the atlas into rows or sheets no larger than that.`,
        );
      }
    }
    this._atlases.set(atlas.manifest.id, atlas);
    if (this._glCtx.isLost()) return;
    this._store.add(atlas);
  }

  setAtlas(atlas: LoadedAtlasImage): void {
    this.addAtlas(atlas);
  }

  getAtlas(id: string): LoadedAtlasImage | undefined {
    return this._atlases.get(id);
  }

  bakeStaticLayer(
    sprites: readonly Sprite[],
    worldWidth: number,
    worldHeight: number,
    decorate?: DecorateFn,
    region?: StaticRegion,
  ): void {
    if (this._atlases.size === 0) throw new Error("bakeStaticLayer: addAtlas must be called first");
    this._bakeArgs = {
      sprites,
      worldWidth,
      worldHeight,
      ...(decorate ? { decorate } : {}),
      ...(region ? { region } : {}),
    };
    if (this._glCtx.isLost()) return;
    this._staticPass.bake(sprites, this._atlases, worldWidth, worldHeight, decorate, region);
    this._staticLayerW = Math.max(1, Math.ceil(worldWidth));
    this._staticLayerH = Math.max(1, Math.ceil(worldHeight));
  }

  /**
   * The tile-chunk spike (corpus brief 21): draw `sprites` as chunks of tiles from the atlas, in place of
   * the baked static layer, until `clearStaticLayer`. Drops any baked layer and its texture. The pass is
   * returned so the host can read its stats; it lives as long as the renderer, and replays itself after a
   * context restore. Not part of `RendererLike`: a host feature-detects it.
   */
  bakeTileChunks(
    sprites: readonly Sprite[],
    worldWidth: number,
    worldHeight: number,
    tileSize: number,
    decor?: TileChunkDecor,
  ): TileChunkPass {
    if (this._atlases.size === 0) throw new Error("bakeTileChunks: addAtlas must be called first");
    this.clearStaticLayer();
    this._staticLayerW = Math.max(1, Math.ceil(worldWidth));
    this._staticLayerH = Math.max(1, Math.ceil(worldHeight));
    this._tileChunks ??= new TileChunkPass(this._glCtx, () => this._store);
    this._tileChunks.build(sprites, this._atlases, worldWidth, worldHeight, tileSize, decor);
    return this._tileChunks;
  }

  bakeWaterPattern(frame: string, atlasId: string, tileSize: number, pixelScale?: number): void {
    if (this._atlases.size === 0) throw new Error("bakeWaterPattern: addAtlas must be called first");
    this._waterPatternArgs = { frame, atlasId, tileSize, ...(pixelScale !== undefined ? { pixelScale } : {}) };
    if (this._glCtx.isLost()) return;
    this._waterPass.bakePattern(this._atlases, frame, atlasId, tileSize, pixelScale);
  }

  setWaterScroll(offsetX: number, offsetY: number): void {
    this._waterScroll.x = offsetX;
    this._waterScroll.y = offsetY;
    this._waterPass.setScroll(offsetX, offsetY);
  }

  setWaterSwell(alpha: number, offsetX: number, offsetY: number): void {
    this._waterSwell.alpha = alpha;
    this._waterSwell.x = offsetX;
    this._waterSwell.y = offsetY;
    this._waterPass.setSwell(alpha, offsetX, offsetY);
  }

  setWaterDepthMask(
    data: Uint8Array,
    tilesX: number,
    tilesY: number,
    worldWidthPx: number,
    worldHeightPx: number,
    tilePxSize: number,
  ): void {
    this._waterDepthMaskArgs = { data, tilesX, tilesY, worldWidthPx, worldHeightPx, tilePxSize };
    if (this._glCtx.isLost()) return;
    this._waterPass.setDepthMask(data, tilesX, tilesY, worldWidthPx, worldHeightPx, tilePxSize);
  }

  bakeStaticImage(image: PatchedImage): void {
    this._bakeArgs = image;
    this._staticLayerW = image.manifest.width;
    this._staticLayerH = image.manifest.height;
    if (this._glCtx.isLost()) return;
    this._staticPass.bakeImage(image);
  }

  staticLayerInfo(): StaticLayerInfo {
    return this._staticPass.info();
  }

  clearStaticLayer(): void {
    this._bakeArgs = undefined;
    this._staticPass.clear();
    this._tileChunks?.clear();
    this._staticLayerW = 0;
    this._staticLayerH = 0;
  }

  setCloudOptions(opts: CloudOptions): void {
    this._cloudOpts = opts;
  }

  beginFrame(): void {
    // The frame's one read of the canvas's CSS size; `endFrame` hands it to the 2D overlay
    // rather than reading it again after the UI has written to the page.
    this._clientW = this._canvas.clientWidth;
    this._clientH = this._canvas.clientHeight;
    this._glCtx.resize(this._clientW, this._clientH);

    this._queueLen = 0;
    this._shadowLen = 0;
    this._uiLen = 0;

    const { camera } = this;
    const halfX = camera.worldUnitsX / 2;
    const halfY = camera.worldUnitsY / 2;
    this._cullLeft = camera.centerX - halfX - CULL_MARGIN;
    this._cullRight = camera.centerX + halfX + CULL_MARGIN;
    this._cullTop = camera.centerY - halfY - CULL_MARGIN;
    this._cullBottom = camera.centerY + halfY + CULL_MARGIN;
  }

  private _inView(x: number, y: number): boolean {
    return x >= this._cullLeft && x <= this._cullRight && y >= this._cullTop && y <= this._cullBottom;
  }

  push(sprite: Sprite): void {
    const halfW = sprite.width / 2;
    const halfH = sprite.height / 2;
    if (
      sprite.x + halfW < this._cullLeft ||
      sprite.x - halfW > this._cullRight ||
      sprite.y + halfH < this._cullTop ||
      sprite.y - halfH > this._cullBottom
    )
      return;
    this._sorter.setKey(this._queueLen, sprite.layer, sprite.sortY ?? sprite.y);
    this._queue[this._queueLen] = sprite;
    this._queueLen += 1;
  }

  pushShadow(x: number, y: number, rx: number, ry: number, alpha: number): void {
    if (!this._inView(x, y)) return;
    let rec = this._shadowQueue[this._shadowLen];
    if (rec === undefined) {
      rec = { x, y, rx, ry, alpha };
      this._shadowQueue[this._shadowLen] = rec;
    } else {
      rec.x = x;
      rec.y = y;
      rec.rx = rx;
      rec.ry = ry;
      rec.alpha = alpha;
    }
    this._shadowLen += 1;
  }

  beginUI(): void {
    this._uiActive = true;
    this._uiLen = 0;
  }

  pushUI(quad: UIQuad): void {
    if (!this._uiActive) return;
    this._uiQueue[this._uiLen] = quad;
    this._uiLen += 1;
  }

  endUI(): void {
    this._uiActive = false;
  }

  private _ghostCovered(queueIdx: number, g: Sprite): boolean {
    if (!this.ghostUsesGrid) return ghostCoveredLinear(this._queue, this._queueLen, queueIdx, g, GHOST_UI_LAYER);
    return this._ghostGrid.covered(queueIdx, g);
  }

  private _recordGroup(atlasId: string, first: number, count: number): void {
    let rec = this._groups[this._groupLen];
    if (rec === undefined) {
      rec = { texture: null, atlasId: "", first: 0, count: 0 };
      this._groups[this._groupLen] = rec;
    }
    rec.texture = this._store.texture(atlasId);
    rec.atlasId = atlasId;
    rec.first = first;
    rec.count = count;
    this._groupLen += 1;
  }

  /** Dev-only (sweep-05): number of distinct atlases bound across
   *  `this._groups[0, groupLen)`. Only called from inside the `profileUi`
   *  guard in `endFrame`, so it costs nothing in production frames. */
  private _countDistinctAtlases(groupLen: number): number {
    const seen = new Set<WebGLTexture | null>();
    for (let idx = 0; idx < groupLen; idx += 1) {
      const grp = this._groups[idx];
      if (grp === undefined) continue;
      seen.add(grp.texture);
    }
    return seen.size;
  }

  /** The texture an atlas id draws from, remembering the last lookup: runs of one sheet are common. */
  private _textureOf(atlasId: string): WebGLTexture {
    if (atlasId !== this._lastTextureId || this._lastTexture === null) {
      this._lastTexture = this._store.texture(atlasId);
      this._lastTextureId = atlasId;
    }
    return this._lastTexture;
  }

  private _packSprite(s: Sprite, sx: number, sy: number, ox: number, oy: number, alpha: number): number {
    const liftedY = s.z ? s.y - s.z : s.y;
    const inst = this._inst;
    inst.x = this.pixelSnap ? (Math.round(s.x * sx + ox) - ox) / sx : s.x;
    inst.y = this.pixelSnap ? (Math.round(liftedY * sy + oy) - oy) / sy : liftedY;
    inst.w = s.width;
    inst.h = s.height;

    this._store.uvInto(s.atlasId, s.frame, inst);
    inst.rotation = s.rotation;
    inst.flipX = s.flipX ? 1 : 0;

    tintFloats(inst, s.tintRgba, alpha);

    inst.swayPhase = s.swayPhase ?? 0;
    inst.swayAmp = s.swayAmp ?? 0;

    return this._batch.add(inst);
  }

  /**
   * Will the `Overlay2D` canvas actually PAINT this frame (CPU particles / CPU
   * weather), as opposed to just being cleared?
   *
   * This decides which UI path runs, and it exists for exactly one reason:
   * composite order. `Overlay2D` is a second canvas CSS-stacked one z-index
   * ABOVE the GL canvas, so anything drawn on it lands over everything GL draws.
   * Until sweep-04 the UI flush was the LAST thing painted on that overlay, i.e.
   * above the CPU effects. Moving it onto the GL canvas would silently bury it
   * under them on any frame the overlay paints.
   *
   * In every shipping configuration this returns false — `useGpuEffects` is
   * never turned off by any game, and Farm/Citadel both pass a `RainField`,
   * which goes to the GPU weather pass — so the GPU UI path is the one that
   * runs. The fallback is here so the dev-only CPU-effects switch and a custom
   * `WeatherLike` stay CORRECT rather than merely untested.
   *
   * Mirrors the condition on the overlay block at the tail of `endFrame`; the two
   * must not drift apart.
   */
  private _overlayWillPaint(particles?: ParticleSystem, weather?: WeatherLike): boolean {
    if (!this.useGpuEffects) {
      return (particles !== undefined && particles.count > 0) || (weather !== undefined && weather.count > 0);
    }
    return weather !== undefined && !(weather instanceof RainField) && weather.count > 0;
  }

  endFrame(wash?: WashOptions, particles?: ParticleSystem, weather?: WeatherLike, overlay?: LightOverlay): void {
    if (this._glCtx.isLost() || this._restoring) return;
    if (this._atlases.size === 0 && this._bakeArgs === undefined) return;

    const { camera } = this;
    const canvas = this._canvas;
    const canvasW = canvas.width;
    const canvasH = canvas.height;

    const sx = canvasW / camera.worldUnitsX;
    const sy = canvasH / camera.worldUnitsY;
    const left = camera.centerX - camera.worldUnitsX / 2;
    const top = camera.centerY - camera.worldUnitsY / 2;
    const ox = this.pixelSnap ? Math.round(-left * sx) : -left * sx;
    const oy = this.pixelSnap ? Math.round(-top * sy) : -top * sy;

    const nowSec = performance.now() / 1000;

    const view: ViewUniform = {
      scaleX: (sx * 2) / canvasW,
      scaleY: (-sy * 2) / canvasH,
      offsetX: (ox * 2) / canvasW - 1,
      offsetY: 1 - (oy * 2) / canvasH,
      timeSec: nowSec,
      windStrength: 1.0 + 0.15 * Math.sin(nowSec * 0.37),
    };

    const overlayView: ViewUniform = {
      scaleX: sx,
      scaleY: sy,
      offsetX: ox,
      offsetY: oy,
      timeSec: 0,
      windStrength: 1,
    };

    const visL = Math.max(0, left);
    const visT = Math.max(0, top);
    const visR = Math.min(this._staticLayerW, left + camera.worldUnitsX);
    const visB = Math.min(this._staticLayerH, top + camera.worldUnitsY);
    const visRect: VisibleRect = { visL, visT, visR, visB };

    this._batch.setView(view);
    this._shadowBatch.setView(view);
    this._staticPass.setView(view);
    this._waterPass.setView(view);
    this._cloudPass.setView(view);

    if (this._queue.length !== this._queueLen) this._queue.length = this._queueLen;
    const sortT0 = this.profileUi ? performance.now() : 0;
    this._sorter.sort(this._queue, this._queueLen);
    const sortMs = this.profileUi ? performance.now() - sortT0 : 0;

    this._batch.begin();
    this._groupLen = 0;
    this._lastTextureId = null;
    this._lastTexture = null;
    let occludableCount = 0;

    let i = 0;
    while (i < this._queueLen) {
      const s = this._queue[i];
      if (s === undefined) {
        i++;
        continue;
      }
      const currentAtlas = s.atlasId;
      const currentTexture = this._textureOf(currentAtlas);
      const groupFirst = this._batch.count;

      let j = i;
      while (j < this._queueLen) {
        const sp = this._queue[j];
        if (sp === undefined || (sp.atlasId !== currentAtlas && this._textureOf(sp.atlasId) !== currentTexture)) break;

        if (sp.occludable) {
          this._occludableIdx[occludableCount] = j;
          occludableCount += 1;
        }

        this._packSprite(sp, sx, sy, ox, oy, sp.alpha);
        j++;
      }

      const groupCount = this._batch.count - groupFirst;
      if (groupCount > 0) {
        this._recordGroup(currentAtlas, groupFirst, groupCount);
      }

      i = j;
    }

    const mainGroupLen = this._groupLen;
    const ghostT0 = this.profileUi ? performance.now() : 0;
    this.ghostUsesGrid = ghostLinearWork(this._queueLen, this._occludableIdx, occludableCount) >= GHOST_GRID_MIN_WORK;
    if (this.ghostUsesGrid) {
      this._ghostGrid.build(this._queue, this._queueLen, this._occludableIdx, occludableCount, GHOST_UI_LAYER);
    }

    let k = 0;
    while (k < occludableCount) {
      const gi = this._occludableIdx[k];
      if (gi === undefined) {
        k += 1;
        continue;
      }
      const g = this._queue[gi];
      if (g === undefined) {
        k += 1;
        continue;
      }
      if (!this._ghostCovered(gi, g)) {
        k += 1;
        continue;
      }

      const currentAtlas = g.atlasId;
      const currentTexture = this._textureOf(currentAtlas);
      const groupFirst = this._batch.count;

      let m = k;
      while (m < occludableCount) {
        const mi = this._occludableIdx[m];
        if (mi === undefined) {
          m += 1;
          continue;
        }
        const gm = this._queue[mi];
        if (gm === undefined) {
          m += 1;
          continue;
        }
        if (gm.atlasId !== currentAtlas && this._textureOf(gm.atlasId) !== currentTexture) break;
        if (!this._ghostCovered(mi, gm)) {
          m += 1;
          continue;
        }
        this._packSprite(gm, sx, sy, ox, oy, GHOST_ALPHA);
        m += 1;
      }

      const groupCount = this._batch.count - groupFirst;
      if (groupCount > 0) this._recordGroup(currentAtlas, groupFirst, groupCount);
      k = m;
    }

    const ghostMs = this.profileUi ? performance.now() - ghostT0 : 0;

    const uiDpr = this._uiLen > 0 ? effectiveDpr() : 1;
    const uiOnGpu = this._uiLen > 0 && !this._overlayWillPaint(particles, weather);
    let uiFlushMs = 0;
    if (uiOnGpu) {
      const packT0 = this.profileUi ? performance.now() : 0;
      this._uiPass.pack(this._batch, this._store, this._atlases, this._uiQueue, this._uiLen, uiDpr);
      if (this.profileUi) uiFlushMs += performance.now() - packT0;
    } else {
      this._uiPass.reset();
    }

    this._batch.upload();

    this._shadowBatch.begin();
    if (this._shadowLen > 0) {
      const [shR, shG, shB] = hexToRgbaFloats(EDG.black);
      for (let si = 0; si < this._shadowLen; si += 1) {
        const sh = this._shadowQueue[si];
        if (sh === undefined) continue;
        this._shadowBatch.add(sh.x, sh.y, sh.rx, sh.ry, shR, shG, shB, sh.alpha);
      }
    }
    this._shadowBatch.upload();

    const gl = this._glCtx.gl;
    const [cr, cg, cb] = hexToRgbaFloats(this.clearColor);
    gl.clearColor(cr, cg, cb, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const zoomedOut = sx < 1;
    this._waterPass.draw(this._glCtx, view, visRect, zoomedOut);
    if (this._tileChunks?.built === true) this._tileChunks.draw(this._glCtx, view, visRect);
    else this._staticPass.draw(this._glCtx, view, visRect);

    this._shadowBatch.draw(gl);

    if (this._groupLen > 0) {
      this._batch.beginPass(gl);
      for (let gIdx = 0; gIdx < this._groupLen; gIdx += 1) {
        const grp = this._groups[gIdx];
        if (grp === undefined || grp.texture === null) continue;
        this._batch.drawRange(gl, grp.texture, grp.first, grp.count);
      }
      this._batch.endPass(gl);
    }

    if (this.useGpuEffects) {
      if (particles && particles.count > 0) {
        this._particleBatch.draw(this._glCtx, view, particles);
      }

      if (weather instanceof RainField && weather.count > 0) {
        this._weatherPass.draw(this._glCtx, view, weather);
      }
    }

    const overlayLightView: OverlayLightView = { sx, sy, ox, oy };
    this._overlayLightPass.draw(overlay, overlayLightView, canvasW, canvasH);

    if (this._cloudOpts !== undefined && this._cloudOpts.coverage > 0.001) {
      this._cloudPass.draw(gl, this._cloudOpts);
    }
    this._cloudOpts = undefined;

    if (wash && wash.alpha > 0.001) {
      this._tintPass.draw(wash.color, wash.alpha);
    }

    if (uiOnGpu) {
      const drawT0 = this.profileUi ? performance.now() : 0;
      this._uiPass.draw(gl, this._batch, screenSpaceView(canvasW, canvasH));
      if (this.profileUi) uiFlushMs += performance.now() - drawT0;
    }

    this._overlay.beginFrame(this._clientW, this._clientH);
    const overlayCtx = this._overlay.ctx;

    if (!this.useGpuEffects || (weather && !(weather instanceof RainField) && weather.count > 0)) {
      this._overlay.applyWorldTransform(overlayView);
      if (!this.useGpuEffects) {
        if (particles && particles.count > 0) particles.draw(overlayCtx);
        if (weather && weather.count > 0) weather.draw(overlayCtx);
      } else if (weather && weather.count > 0) {
        weather.draw(overlayCtx);
      }
    }

    if (!uiOnGpu && this._uiLen > 0) {
      const cpuT0 = this.profileUi ? performance.now() : 0;
      this._overlay.resetTransform();
      overlayCtx.imageSmoothingEnabled = false;
      overlayCtx.globalCompositeOperation = "source-over";
      for (let ui = 0; ui < this._uiLen; ui += 1) {
        const quad = this._uiQueue[ui];
        if (quad === undefined) throw new Error(`renderer: UI queue slot ${ui} of ${this._uiLen} is empty`);
        drawUIQuad(overlayCtx, this._atlases, quad, uiDpr);
      }
      overlayCtx.globalAlpha = 1;
      if (this.profileUi) uiFlushMs += performance.now() - cpuT0;
    }
    if (this.profileUi) {
      this.lastUiFlush.ms = uiFlushMs;
      this.lastUiFlush.quads = this._uiLen;

      this.lastUiDraw.gpu = uiOnGpu;
      this.lastUiDraw.groups = uiOnGpu ? this._uiPass.groupCount : 0;
      this.lastUiDraw.instances = uiOnGpu ? this._uiPass.instanceCount : 0;

      this.lastDrawStats.sprites = this._queueLen;
      this.lastDrawStats.groups = mainGroupLen;
      this.lastDrawStats.ghostGroups = this._groupLen - mainGroupLen;
      this.lastDrawStats.atlases = this._countDistinctAtlases(mainGroupLen);
      this.lastDrawStats.sortMs = sortMs;
      this.lastDrawStats.ghostMs = ghostMs;
    }
  }
}

export function createWebGl2Renderer(canvas: HTMLCanvasElement, camera: Camera2D): RendererLike {
  return WebGl2Renderer.create(canvas, camera);
}
