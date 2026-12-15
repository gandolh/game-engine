import type { BuildingSnapshot, VillagerSnapshot } from "@citadel/sim-core";

export interface BuildingSelection {
  readonly x: number;
  readonly y: number;
}

export function buildingAtTile(
  buildings: readonly BuildingSnapshot[],
  tx: number,
  ty: number,
): BuildingSnapshot | null {
  for (const b of buildings) {
    if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) return b;
  }
  return null;
}

export function findSelected(
  buildings: readonly BuildingSnapshot[],
  selection: BuildingSelection,
): BuildingSnapshot | null {
  for (const b of buildings) {
    if (b.x === selection.x && b.y === selection.y) return b;
  }
  return null;
}

export function villagersInside(
  building: BuildingSnapshot,
  villagers: readonly VillagerSnapshot[],
): readonly VillagerSnapshot[] {
  return villagers
    .filter(
      (v) =>
        v.fsm === "work" &&
        v.x >= building.x &&
        v.x < building.x + building.w &&
        v.y >= building.y &&
        v.y < building.y + building.h,
    )
    .sort((a, b) => a.id - b.id);
}
