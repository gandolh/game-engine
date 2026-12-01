import type { PixelRecipe } from "../types";
import { MESH_MODELS } from "../mesh/models";
import { MILL_FRAME_COUNT, millFrameName } from "./buildings";
import { UNIT_RECIPES, FRAME_VILLAGER, FRAME_RAIDER } from "./units";
import { FX_RECIPES, FLAME_FRAME_COUNT, flameFrameName } from "./fx";

export { MILL_FRAME_COUNT, millFrameName, buildingLitFrameName, LIT_BUILDING_TYPES } from "./buildings";
export {
  UNIT_RECIPES,
  FRAME_VILLAGER,
  FRAME_RAIDER,
  FRAME_PEDESTRIAN,
  UNIT_FRAME_COUNT,
  unitFrameAt,
  villagerFrameName,
  raiderFrameName,
  ROLE_ACCESSORY_JOBS,
  villagerRoleFrameName,
  villagerNameForJob,
} from "./units";
export { FRAME_DIAMOND, FRAME_ROAD, FRAME_BRIDGE, FLAME_FRAME_COUNT, flameFrameName } from "./fx";

export const ALL_RECIPES: readonly PixelRecipe[] = [...UNIT_RECIPES, ...FX_RECIPES];

export const BUILDING_FRAME_PREFIX = "bld/";

export function buildingFrameName(type: string): string {
  return `${BUILDING_FRAME_PREFIX}${type}`;
}

export const BUILDING_SPRITE_TYPES: ReadonlySet<string> = new Set(
  MESH_MODELS.map((m) => m.name.slice(BUILDING_FRAME_PREFIX.length)).filter((type) => !type.includes("@")),
);

export function millFrameAt(clockMs: number, periodMs = 2400): string {
  const phase = (((clockMs % periodMs) + periodMs) % periodMs) / periodMs;
  const i = Math.floor(phase * MILL_FRAME_COUNT) % MILL_FRAME_COUNT;
  return millFrameName(i);
}

export { FRAME_VILLAGER as VILLAGER_FRAME, FRAME_RAIDER as RAIDER_FRAME };

export function flameFrameAt(clockMs: number, periodMs = 360, phaseMs = 0): string {
  const t = clockMs + phaseMs;
  const phase = (((t % periodMs) + periodMs) % periodMs) / periodMs;
  const i = Math.floor(phase * FLAME_FRAME_COUNT) % FLAME_FRAME_COUNT;
  return flameFrameName(i);
}
