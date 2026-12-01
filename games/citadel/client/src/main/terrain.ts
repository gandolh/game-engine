import { generateTerrain, WORLD_WIDTH, WORLD_HEIGHT } from "@citadel/sim-core";
import type { TerrainGrid } from "@citadel/sim-core";
import { SEED } from "./constants";

export const terrain: TerrainGrid = generateTerrain(SEED, WORLD_WIDTH, WORLD_HEIGHT);
