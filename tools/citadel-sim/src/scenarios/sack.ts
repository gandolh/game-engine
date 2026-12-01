import { isWalkable } from "@citadel/sim-core";
import type { CitadelCommand, TerrainGrid } from "@citadel/sim-core";
import { findClear } from "./helpers";

const SACK_COL_PITCH = 4;
const SACK_ROW_PITCH = 5;

const SACK_LATTICE: ReadonlyArray<ReadonlyArray<string>> = [
  ["mill", "farm", "farm", "mill"],
  ["bakery", "storehouse", "well", "bakery"],
  ["chapel", "house", "house", "market"],
  ["house", "watchpost", "healer", "house"],
  ["well", "house", "house", "chapel"],
];

export interface SackPlan {
  readonly cmds: CitadelCommand[];
  readonly keep: { x: number; y: number };
}

export function buildSackScenario(terrain: TerrainGrid): SackPlan {
  const cx = Math.floor(terrain.width / 2);
  const cy = Math.floor(terrain.height / 2);

  const REGION_W = 17;
  const REGION_H = 31;
  const region = findClear(terrain, REGION_W, REGION_H, cx - 8, cy - 15);
  const X = region.x + 1;
  const Y = region.y + 1;

  const cmds: CitadelCommand[] = [];
  const footprint = new Set<number>();
  const claim = (x: number, y: number, w: number, h: number): void => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) footprint.add((y + dy) * terrain.width + (x + dx));
  };

  for (let row = 0; row < SACK_LATTICE.length; row++) {
    const slots = SACK_LATTICE[row]!;
    for (let col = 0; col < slots.length; col++) {
      const type = slots[col]!;
      const x = X + col * SACK_COL_PITCH;
      const y = Y + row * SACK_ROW_PITCH;
      cmds.push({ type: "placeBuilding", payload: { buildingType: type, x, y } });
      const size = SACK_FOOTPRINTS[type] ?? { w: 2, h: 2 };
      claim(x, y, size.w, size.h);
    }
  }

  const keep = { x: X + 4, y: Y + 25 };

  const roadTiles: Array<{ x: number; y: number }> = [];
  const push = (x: number, y: number): void => {
    if (!isWalkable(terrain, x, y)) return;
    if (footprint.has(y * terrain.width + x)) return;
    roadTiles.push({ x, y });
  };
  const townBottom = Y + (SACK_LATTICE.length - 1) * SACK_ROW_PITCH + 2;
  for (let y = Y - 1; y <= townBottom + 1; y++) {
    for (let x = X - 1; x <= X + 3 * SACK_COL_PITCH + 2; x++) push(x, y);
  }
  for (let y = townBottom + 2; y < keep.y; y++) push(keep.x + 1, y);
  for (let y = keep.y - 1; y <= keep.y + 3; y++) {
    for (let x = keep.x - 1; x <= keep.x + 3; x++) {
      if (x >= keep.x && x < keep.x + 3 && y >= keep.y && y < keep.y + 3) continue;
      push(x, y);
    }
  }

  cmds.push({ type: "placeRoad", payload: { tiles: roadTiles } });
  return { cmds, keep };
}

const SACK_FOOTPRINTS: Readonly<Record<string, { w: number; h: number }>> = {
  house: { w: 2, h: 2 },
  farm: { w: 3, h: 3 },
  mill: { w: 2, h: 2 },
  bakery: { w: 2, h: 2 },
  storehouse: { w: 3, h: 2 },
  chapel: { w: 2, h: 2 },
  market: { w: 2, h: 2 },
  watchpost: { w: 2, h: 2 },
  well: { w: 1, h: 1 },
  healer: { w: 2, h: 2 },
};
