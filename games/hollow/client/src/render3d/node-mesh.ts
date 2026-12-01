import { box, cone, cylinder, merge, scale as scaleMesh, translate, type Mesh } from "@engine/core/render3d";

export function resourceNodeFullness(stock: number, maxStock: number): number {
  if (maxStock <= 0) return 0;
  const f = stock / maxStock;
  return f < 0 ? 0 : f > 1 ? 1 : f;
}

export const MIN_NODE_SCALE = 0.35;

export function fullnessScale(fullness: number): number {
  return MIN_NODE_SCALE + (1 - MIN_NODE_SCALE) * fullness;
}

function buildFoodNodeBaseMesh(): Mesh {
  const bush = (dx: number, dy: number, s: number): Mesh =>
    translate(scaleMesh(box([1, 1, 0.5], "cropLeaf"), [s, s, 1]), [dx, dy, 0]);
  const berry = (dx: number, dy: number, s: number): Mesh =>
    translate(cylinder(0.1 * s, 0.14, 6, "cropFruit"), [dx, dy, 0.5]);
  return merge(
    bush(-0.3, -0.2, 0.9),
    bush(0.35, -0.1, 0.7),
    bush(0, 0.35, 0.8),
    berry(-0.3, -0.2, 0.9),
    berry(0.35, -0.1, 0.7),
    berry(0, 0.35, 0.8),
  );
}

function buildMaterialNodeBaseMesh(): Mesh {
  return cone(0.6, 0.9, 6, "rock");
}

export function baseNodeMeshFor(kind: string): Mesh {
  return kind === "food" ? buildFoodNodeBaseMesh() : buildMaterialNodeBaseMesh();
}

export function nodeMeshFor(kind: string, stock: number, maxStock: number): Mesh {
  const s = fullnessScale(resourceNodeFullness(stock, maxStock));
  return scaleMesh(baseNodeMeshFor(kind), s);
}
