import type { GameEntity } from "../../components";
import { REGIONS, FISHING_ISLE_IDS, getRegion, regionAt, isWalkable, AUCTION_PODIUM_TILE } from "../../world/regions";
import type { Season } from "../../protocols/weather";

export interface WateringStyle {
  dryThreshold: number;
  maxWaterPerDay?: number;
}

export const WELL_REGIONS = ["well-north", "well-south"] as const;

export const FORAGE_ZONES: Array<{ region: string; season: Season }> = [
  { region: "mushroom-grove", season: "autumn" },
  { region: "ice-pond", season: "winter" },
];

function deriveFishingCastTiles(): ReadonlyArray<{ x: number; y: number }> {
  const tiles: Array<{ x: number; y: number }> = [];
  for (const id of FISHING_ISLE_IDS) {
    const { bounds } = getRegion(id);
    let pick: { x: number; y: number } | undefined;
    for (let y = bounds.minY; y <= bounds.maxY && !pick; y++) {
      for (let x = bounds.minX; x <= bounds.maxX && !pick; x++) {
        if (regionAt(x, y) !== id) continue;
        const oceanAdjacent =
          !isWalkable(x - 1, y) || !isWalkable(x + 1, y) || !isWalkable(x, y - 1) || !isWalkable(x, y + 1);
        if (oceanAdjacent) pick = { x, y };
      }
    }
    if (pick) tiles.push(pick);
  }
  return tiles;
}

export function fishingCastTiles(): ReadonlyArray<{ x: number; y: number }> {
  return deriveFishingCastTiles();
}

export function tavernGatherTile(): { x: number; y: number } {
  const c = getRegion("village").center;
  return { x: c.x + 3, y: c.y - 3 };
}

export const TAVERN_VISIT_PERIOD = 12;

export function festivalPodiumTile(): { x: number; y: number } {
  return AUCTION_PODIUM_TILE;
}

export function nearestWaterSource(farmer: GameEntity): string | undefined {
  const home = farmer.farmer?.homeRegion;
  const t = farmer.transform;
  if (!t) return home;
  const candidates: string[] = [...WELL_REGIONS];
  if (home) candidates.push(home);
  let best: string | undefined = home;
  let bestDist = Infinity;
  for (const id of candidates) {
    const def = REGIONS.find((r) => r.id === id);
    if (!def) continue;
    const d = Math.abs(def.center.x - t.x) + Math.abs(def.center.y - t.y);
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

export function nearestTile(
  transform: { x: number; y: number } | undefined,
  tiles: Array<{ tileX: number; tileY: number }>,
): { tileX: number; tileY: number } | undefined {
  if (tiles.length === 0) return undefined;
  if (!transform) return tiles[0];
  let best = tiles[0]!;
  let bestDist = Math.abs(best.tileX - transform.x) + Math.abs(best.tileY - transform.y);
  for (let i = 1; i < tiles.length; i++) {
    const t = tiles[i]!;
    const d = Math.abs(t.tileX - transform.x) + Math.abs(t.tileY - transform.y);
    if (
      d < bestDist ||
      (d === bestDist && (t.tileY < best.tileY || (t.tileY === best.tileY && t.tileX < best.tileX)))
    ) {
      best = t;
      bestDist = d;
    }
  }
  return best;
}
