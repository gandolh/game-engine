import type { World } from "@engine/core";
import type { GameEntity } from "../../components";
import { scaleAroundNearestIsland, snapPropToLand, regionAt, type RegionDef } from "../regions";

export function fountainTile(bounds: RegionDef["bounds"]): { x: number; y: number } {
  return { x: bounds.minX + 1, y: bounds.minY + 1 };
}

let RESERVED_SOLID_TILES: ReadonlySet<string> = new Set();
export function setReservedSolidTiles(tiles: ReadonlySet<string>): void {
  RESERVED_SOLID_TILES = tiles;
}
function isReserved(x: number, y: number): boolean {
  return RESERVED_SOLID_TILES.has(`${x},${y}`);
}

export function placeProps(
  world: World<GameEntity>,
  props: ReadonlyArray<{ x: number; y: number; frame: string; solid?: boolean }>,
): void {
  for (const p of props) {
    const scaled = scaleAroundNearestIsland({ x: p.x, y: p.y });
    const onLand = regionAt(scaled.x, scaled.y) !== null;
    const { x, y } = snapPropToLand(scaled);
    const entity: GameEntity = {
      transform: { x, y, prevX: x, prevY: y, rotation: 0 },
      sprite: { atlasId: "main", frame: p.frame, layer: 40, tintRgba: 0xffffffff },
    };
    if (p.solid !== false && onLand && !isReserved(x, y)) {
      entity.solid = { isSolid: true, tileX: x, tileY: y };
    }
    world.spawn(entity);
  }
}

export function placeFootprint(world: World<GameEntity>, tiles: ReadonlyArray<{ x: number; y: number }>): void {
  const anchor = tiles[0];
  if (anchor === undefined) return;
  const ridden0 = scaleAroundNearestIsland(anchor);
  const dx = ridden0.x - anchor.x;
  const dy = ridden0.y - anchor.y;
  for (const t of tiles) {
    const x = t.x + dx;
    const y = t.y + dy;
    if (regionAt(x, y) === null) continue;
    if (isReserved(x, y)) continue;
    world.spawn({ solid: { isSolid: true, tileX: x, tileY: y } });
  }
}
