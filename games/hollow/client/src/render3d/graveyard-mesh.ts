import { box, merge, translate, type Mesh } from "@engine/core/render3d";

const HEADSTONE_W = 0.22;
const HEADSTONE_D = 0.1;

function headstone(dx: number, dy: number, h: number): Mesh {
  return translate(box([HEADSTONE_W, HEADSTONE_D, h], "headstone"), [dx - HEADSTONE_W / 2, dy - HEADSTONE_D / 2, 0]);
}

const FENCE_POST_SIZE = 0.12;
const FENCE_POST_H = 0.4;
const FENCE_HALF_EXTENT = 1.1;

function fencePost(dx: number, dy: number): Mesh {
  return translate(box([FENCE_POST_SIZE, FENCE_POST_SIZE, FENCE_POST_H], "woodDark"), [
    dx - FENCE_POST_SIZE / 2,
    dy - FENCE_POST_SIZE / 2,
    0,
  ]);
}

export function buildGraveyardMesh(): Mesh {
  const stoneA = headstone(-0.4, -0.15, 0.55);
  const stoneB = headstone(0.05, 0.25, 0.45);
  const stoneC = headstone(0.45, -0.2, 0.5);

  const postNE = fencePost(FENCE_HALF_EXTENT, FENCE_HALF_EXTENT);
  const postNW = fencePost(-FENCE_HALF_EXTENT, FENCE_HALF_EXTENT);
  const postSE = fencePost(FENCE_HALF_EXTENT, -FENCE_HALF_EXTENT);
  const postSW = fencePost(-FENCE_HALF_EXTENT, -FENCE_HALF_EXTENT);

  return merge(stoneA, stoneB, stoneC, postNE, postNW, postSE, postSW);
}
