import { cone, cylinder, merge, translate, type Mesh } from "@engine/core/render3d";

const STONE_RADIUS = 1.6;
const STONE_HEIGHT = 0.35;
const STONE_SEGS = 8;

const FLAME_SEGS = 6;

function flame(dx: number, dy: number, radius: number, height: number): Mesh {
  return translate(cone(radius, height, FLAME_SEGS, "hearthFire"), [dx, dy, STONE_HEIGHT]);
}

export function buildHearthMesh(): Mesh {
  const stoneBase = cylinder(STONE_RADIUS, STONE_HEIGHT, STONE_SEGS, "rock");
  const core = flame(0, 0, 0.55, 1.1);
  const flankA = flame(0.35, 0.2, 0.34, 0.8);
  const flankB = flame(-0.32, -0.25, 0.3, 0.7);
  return merge(stoneBase, core, flankA, flankB);
}
