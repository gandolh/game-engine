import { getProductionDef } from "@citadel/sim-core";
import type { BuildingSnapshot } from "@citadel/sim-core";

export function needsRoadConnection(type: string): boolean {
  const def = getProductionDef(type);
  if (def === undefined) return false;
  if (def.isRoad === true || def.isWall === true || def.isGate === true) return false;
  return def.workerSlots > 0 || def.isHousing === true || def.isStorage === true;
}

export function disconnectedBuildings(buildings: readonly BuildingSnapshot[]): BuildingSnapshot[] {
  const out: BuildingSnapshot[] = [];
  for (const b of buildings) {
    if (b.connected) continue;
    if (!needsRoadConnection(b.type)) continue;
    out.push(b);
  }
  return out;
}
