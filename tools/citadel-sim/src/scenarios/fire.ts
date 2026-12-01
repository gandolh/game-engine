import { isWalkable } from "@citadel/sim-core";
import type { CitadelCommand, TerrainGrid } from "@citadel/sim-core";
import { findClear } from "./helpers";

export function buildFireCommands(terrain: TerrainGrid, withWell: boolean): CitadelCommand[] {
  const cx = Math.floor(terrain.width / 2);
  const cy = Math.floor(terrain.height / 2) - 8;

  const clusterTypes = [
    "house",
    "house",
    "bakery",
    "bakery",
    "mill",
    "mill",
    "house",
    "house",
    "chapel",
    "market",
    "house",
    "house",
  ];
  const cmds: CitadelCommand[] = [];
  const clusterPositions: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < clusterTypes.length; i++) {
    const row = Math.floor(i / 4);
    const col = i % 4;
    const pos = findClear(terrain, 2, 2, cx + col * 3, cy + row * 3);
    clusterPositions.push(pos);
    cmds.push({ type: "placeBuilding", payload: { buildingType: clusterTypes[i]!, x: pos.x, y: pos.y } });
  }

  const econY = cy + 12;
  const store = findClear(terrain, 3, 2, cx, econY);
  const farm1 = findClear(terrain, 3, 3, cx - 5, econY);
  const farm2 = findClear(terrain, 3, 3, cx + 4, econY);
  const mill = findClear(terrain, 2, 2, cx - 2, econY + 4);
  const bakery = findClear(terrain, 2, 2, cx + 2, econY + 4);

  cmds.push({ type: "placeBuilding", payload: { buildingType: "storehouse", x: store.x, y: store.y } });
  cmds.push({ type: "placeBuilding", payload: { buildingType: "farm", x: farm1.x, y: farm1.y } });
  cmds.push({ type: "placeBuilding", payload: { buildingType: "farm", x: farm2.x, y: farm2.y } });
  cmds.push({ type: "placeBuilding", payload: { buildingType: "mill", x: mill.x, y: mill.y } });
  cmds.push({ type: "placeBuilding", payload: { buildingType: "bakery", x: bakery.x, y: bakery.y } });

  if (withWell) {
    const well1 = findClear(terrain, 1, 1, cx + 1, cy + 4);
    const well2 = findClear(terrain, 1, 1, cx + 5, cy + 4);
    const well3 = findClear(terrain, 1, 1, cx + 9, cy + 4);
    cmds.push({ type: "placeBuilding", payload: { buildingType: "well", x: well1.x, y: well1.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "well", x: well2.x, y: well2.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "well", x: well3.x, y: well3.y } });
  }

  const roadTiles: Array<{ x: number; y: number }> = [];
  const roadTop = econY - 1;
  const roadBot = Math.max(mill.y + 1, bakery.y + 1);
  const roadLeft = Math.min(farm1.x, store.x) - 1;
  const roadRight = Math.max(farm2.x + 2, store.x + 2) + 1;
  for (let ry = roadTop; ry <= roadBot; ry++) {
    for (let rx = roadLeft; rx <= roadRight; rx++) {
      if (isWalkable(terrain, rx, ry)) roadTiles.push({ x: rx, y: ry });
    }
  }
  cmds.push({ type: "placeRoad", payload: { tiles: roadTiles } });
  return cmds;
}
