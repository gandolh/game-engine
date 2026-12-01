import type { MeshModel } from "../types";
import { house, healer } from "./dwellings";
import { bakery, woodcutter, sawmill, smith } from "./work";
import { chapel, market, publicSquare, townHall, well } from "./civic";
import { storehouse, tradingpost } from "./trade";
import { mill, millAnimationFrames, quarry, mine } from "./industry";
import { watchpost, tower, garrison, keep } from "./military";
import { farm } from "./land";
import { litMeshModels } from "./lit";

export const MESH_MODELS: readonly MeshModel[] = [
  house(),
  healer(),
  bakery(),
  woodcutter(),
  sawmill(),
  smith(),
  chapel(),
  market(),
  publicSquare(),
  townHall(),
  well(),
  storehouse(),
  tradingpost(),
  mill(),
  quarry(),
  mine(),
  watchpost(),
  tower(),
  garrison(),
  keep(),
  farm(),
];

export const MILL_ANIMATION_FRAMES: readonly MeshModel[] = millAnimationFrames();

export const LIT_MESH_MODELS: readonly MeshModel[] = litMeshModels();
