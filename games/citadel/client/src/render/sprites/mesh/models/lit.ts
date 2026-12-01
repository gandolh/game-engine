import { buildingLitFrameName } from "../../recipes/buildings";
import type { Mesh, MeshModel, MaterialKey } from "../types";
import { house, healer } from "./dwellings";
import { bakery, smith } from "./work";

function remapMaterials(mesh: Mesh, overrides: Partial<Record<MaterialKey, MaterialKey>>): Mesh {
  return {
    positions: mesh.positions,
    tris: mesh.tris.map((t) => ({ ...t, material: overrides[t.material] ?? t.material })),
  };
}

function withLitMaterials(
  model: MeshModel,
  type: string,
  overrides: Partial<Record<MaterialKey, MaterialKey>>,
): MeshModel {
  return { ...model, name: buildingLitFrameName(type), mesh: remapMaterials(model.mesh, overrides) };
}

const WINDOW_LIT: Partial<Record<MaterialKey, MaterialKey>> = { window: "lampGlow" };

export function litMeshModels(): readonly MeshModel[] {
  return [
    withLitMaterials(house(), "house", WINDOW_LIT),
    withLitMaterials(bakery(), "bakery", WINDOW_LIT),
    withLitMaterials(smith(), "smith", { window: "lampGlow", signal: "hotEmber" }),
    withLitMaterials(healer(), "healer", WINDOW_LIT),
  ];
}
