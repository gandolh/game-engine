import { WORLD_WIDTH, WORLD_HEIGHT } from "@farm/sim-core/world/regions";

export interface BootConfig {
  seed: number;
  tickRateHz: number;
  ticksPerDay: number;
  maxDays: number;
}

export const CONFIG: BootConfig = {
  seed: 0xc0ffee,
  tickRateHz: 20,

  ticksPerDay: 1200,
  maxDays: 100,
};

export { TILE } from "@engine/core/render";
import { TILE } from "@engine/core/render";

export const DEFAULT_ZOOM = 3;

export const PROFILE_ENABLED =
  typeof location !== "undefined" &&
  (new URLSearchParams(location.search).has("profile") || new URLSearchParams(location.search).has("bench"));

export const CAMERA_CONFIG = {
  worldUnitsX: WORLD_WIDTH * TILE,
  worldUnitsY: WORLD_HEIGHT * TILE,
  centerX: (WORLD_WIDTH * TILE) / 2,
  centerY: (WORLD_HEIGHT * TILE) / 2,
} as const;
