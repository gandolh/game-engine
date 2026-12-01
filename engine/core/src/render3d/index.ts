/**
 * Public surface of the engine's pure 3D layer: mesh geometry, column-major
 * mat4 math, an orbit camera, and screen-ray picking. Entirely headless/pure
 * — no GPU/WebGPU code lives here (that's a separate subsystem that consumes
 * these types).
 */
export type { Vec3, Tri, Mesh } from "./types";

export {
  add,
  sub,
  cross,
  dot,
  normalize,
  translate,
  scale,
  rotateX,
  rotateY,
  rotateZ,
  merge,
  boundsOf,
  quad,
  box,
  cylinder,
  cone,
  pyramid,
  gable,
  disc,
} from "./geometry";

export type { Mat4 } from "./mat4";
export {
  identity,
  multiply,
  perspective,
  lookAt,
  invert,
  transformPoint,
  translation,
  scaling,
  rotationZ,
} from "./mat4";

export { OrbitCamera } from "./camera3d";
export type { OrbitCameraConfig, OrbitTargetBounds } from "./camera3d";

export type { Ray } from "./pick";
export { rayFromScreen, rayIntersectAABB, rayIntersectTriangle, pickNearest } from "./pick";

export type { Material, InstanceInput } from "./buffers";
export {
  FLOATS_PER_VERTEX,
  FLOATS_PER_INSTANCE,
  FLOATS_PER_MATERIAL,
  materialIndexMap,
  packMesh,
  packInstance,
  packInstances,
  packMaterials,
  instanceAABB,
} from "./buffers";

export { GlDevice3d as Device3d, createGlDevice3d as createDevice3d } from "./webgl2/device3d";

export { PipelineCache } from "./webgl2/pipeline-cache";
export type { Pipeline3d } from "./webgl2/pipeline-cache";

export { SceneRenderer3D, MeshHandle, MAX_MATERIALS } from "./webgl2/renderer3d";
export type { DrawCall3d, Frame3d, SceneRendererOptions } from "./webgl2/renderer3d";
