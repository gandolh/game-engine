import type { RasterizedRecipe } from "../rasterize";
import { renderMeshModel } from "./render";
import { MESH_MODELS, MILL_ANIMATION_FRAMES, LIT_MESH_MODELS } from "./models";

export { renderMeshModel } from "./render";
export { MESH_MODELS, MILL_ANIMATION_FRAMES, LIT_MESH_MODELS } from "./models";
export { MATERIALS } from "./materials";
export * from "./geometry";
export type { Mesh, Tri, MeshModel, Vec3, MaterialKey } from "./types";

export const MESH_OVERRIDES: ReadonlyMap<string, RasterizedRecipe> = new Map(
  [...MESH_MODELS, ...MILL_ANIMATION_FRAMES, ...LIT_MESH_MODELS].map((m) => [m.name, renderMeshModel(m)] as const),
);
