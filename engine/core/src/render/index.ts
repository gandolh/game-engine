export { hash21, valueNoise21, fbm3, hash2, valueNoise2d, fbm, hillshadeFrom, SHADER_NOISE_CONSTANTS } from "./noise";
export type { HeightSampler, HillshadeWeights } from "./noise";
export { TILE } from "./tile";
export { Camera2D, MIN_ZOOM, MAX_ZOOM, expSmooth } from "./camera";
export type { CameraConfig } from "./camera";
export type { Sprite, Ctx2D } from "./sprite-types";
export { ParticleSystem } from "./particles";
export type { ParticleEmitOptions, ParticleShape } from "./particles";
export { RainField } from "./rain-field";
export type { RainFieldConfig, RainViewRect, WeatherKind } from "./rain-field";
export {
  EDG32,
  EDG,
  EDG32_SET,
  isEdg32,
  normalizeHex,
  rgbOf,
  nearestEdg32,
  APOLLO,
  APOLLO_SET,
  RESURRECT64,
  RESURRECT64_SET,
  nearestSwatch,
} from "./palette";
export type { Edg32Color, ApolloColor, Resurrect64Color } from "./palette";
export { MAX_DEVICE_PIXEL_RATIO, effectiveDpr } from "./dpr";

export type {
  RendererLike,
  WashOptions,
  WeatherLike,
  DecorateFn,
  CloudOptions,
  LightOverlay,
  LightPool,
  UIQuad,
} from "./renderer";
export type { ViewUniform } from "./view-uniform";
export { drawUIQuad } from "./ui-draw";
export { showUnsupportedNotice, WEBGL2_UNAVAILABLE_MESSAGE } from "./unsupported-notice";
export type { UnsupportedNoticeColors } from "./unsupported-notice";
export { resolveStaticRegion, staticBlitRect } from "./static-region";
export type { StaticRegion, StaticBlit } from "./static-region";
export {
  DEFAULT_PATCH_SIZE,
  SINGLE_TEXTURE_MAX,
  RING_BAKES_PER_FRAME,
  patchSizeFor,
  patchGrid,
  patchKey,
  patchRect,
  visiblePatchRange,
  planPatches,
  spriteBounds,
  spritesInRect,
  slicePatches,
  validatePatchManifest,
} from "./static-patches";
export type {
  PatchGrid,
  PatchRange,
  PatchPlan,
  PatchManifest,
  PatchManifestEntry,
  PatchSource,
  PatchedImage,
  StaticLayerInfo,
} from "./static-patches";
export {
  lerp,
  // Exported with no external caller today — it is used internally by `computeSnapshotAlpha` and
  clampAlpha,
  computeSnapshotAlpha,
  lerpEntityPositions,
  SnapshotInterpBuffer,
} from "./snapshot-interp";
export type { InterpEntityLike, InterpPosition } from "./snapshot-interp";
export type { WebGl2Renderer } from "./webgl2/renderer";
export { createRenderer } from "./create-renderer";
export type { CreateRendererOptions } from "./create-renderer";
