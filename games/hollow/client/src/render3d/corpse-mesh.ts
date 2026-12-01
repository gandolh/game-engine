import { box, merge, translate, type Mesh } from "@engine/core/render3d";
import { WHITE_TINT } from "./materials";
import { sicklyTint } from "./disease-tint";

const BODY_LEN = 0.85;
const BODY_WIDTH = 0.38;
const BODY_HEIGHT = 0.16;

const HEAD_LEN = 0.28;
const HEAD_WIDTH = 0.3;
const HEAD_HEIGHT = 0.13;
const HEAD_OVERLAP = 0.85;

export function buildCorpseMesh(): Mesh {
  const body = translate(box([BODY_LEN, BODY_WIDTH, BODY_HEIGHT], "corpseShroud"), [-BODY_LEN / 2, -BODY_WIDTH / 2, 0]);
  const head = translate(box([HEAD_LEN, HEAD_WIDTH, HEAD_HEIGHT], "corpseShroud"), [
    -BODY_LEN / 2 - HEAD_LEN * HEAD_OVERLAP,
    -HEAD_WIDTH / 2,
    0,
  ]);
  return merge(body, head);
}

export function corpseTint(rotting: boolean): readonly [number, number, number, number] {
  return rotting ? sicklyTint(WHITE_TINT) : WHITE_TINT;
}
