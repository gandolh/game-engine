import type { RegionDef } from "../region-types";

export const PLOT_OFFSETS = [-2, 1] as const;

export function forcedCoreTiles(region: RegionDef): { x: number; y: number }[] {
  const { bounds, center } = region;
  const tiles: { x: number; y: number }[] = [];

  tiles.push({ x: center.x, y: center.y });

  if (region.kind === "farm") {
    for (const dy of PLOT_OFFSETS) {
      for (const dx of PLOT_OFFSETS) {
        tiles.push({ x: center.x + dx, y: center.y + dy });
      }
    }

    tiles.push({ x: bounds.minX + 1, y: bounds.minY + 1 });

    tiles.push({ x: bounds.maxX - 1, y: bounds.maxY - 1 });

    tiles.push({ x: center.x + PLOT_OFFSETS[0], y: center.y + PLOT_OFFSETS[0] });

    tiles.push({ x: bounds.maxX - 2, y: bounds.maxY - 1 });
  }

  if (region.id === "fishing-isle" || region.id === "fishing-isle-2") {
    tiles.push({ x: Math.min(bounds.maxX, bounds.minX + 3), y: bounds.maxY });
  }

  const seen = new Set<string>();
  const unique: { x: number; y: number }[] = [];
  for (const t of tiles) {
    const key = `${t.x},${t.y}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(t);
    }
  }
  return unique;
}
