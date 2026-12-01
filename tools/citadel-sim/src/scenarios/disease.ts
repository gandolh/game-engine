import type { CitadelCommand, TerrainGrid } from "@citadel/sim-core";
import { findClear } from "./helpers";
import { isWalkable } from "@citadel/sim-core";

export function buildDiseaseScenario(terrain: TerrainGrid, withHealer = true): CitadelCommand[] {
  const cx = Math.floor(terrain.width / 2) - 20;
  const cy = Math.floor(terrain.height / 2) + 15;

  const store = findClear(terrain, 3, 2, cx, cy);
  const house1 = findClear(terrain, 2, 2, cx - 7, cy);
  const house2 = findClear(terrain, 2, 2, cx - 7, cy + 5);
  const farm1 = findClear(terrain, 3, 3, cx + 5, cy - 3);
  const farm2 = findClear(terrain, 3, 3, cx + 5, cy + 4);
  const mill = findClear(terrain, 2, 2, cx, cy - 6);
  const bakery = findClear(terrain, 2, 2, cx - 7, cy - 6);
  const healer = findClear(terrain, 2, 2, cx - 7, cy + 2);

  const cmds: CitadelCommand[] = [
    { type: "placeBuilding", payload: { buildingType: "storehouse", x: store.x, y: store.y } },
    { type: "placeBuilding", payload: { buildingType: "house", x: house1.x, y: house1.y } },
    { type: "placeBuilding", payload: { buildingType: "house", x: house2.x, y: house2.y } },
    { type: "placeBuilding", payload: { buildingType: "farm", x: farm1.x, y: farm1.y } },
    { type: "placeBuilding", payload: { buildingType: "farm", x: farm2.x, y: farm2.y } },
    { type: "placeBuilding", payload: { buildingType: "mill", x: mill.x, y: mill.y } },
    { type: "placeBuilding", payload: { buildingType: "bakery", x: bakery.x, y: bakery.y } },
  ];
  if (withHealer) {
    cmds.push({ type: "placeBuilding", payload: { buildingType: "healer", x: healer.x, y: healer.y } });
  }

  const roadTiles: Array<{ x: number; y: number }> = [];
  const left = Math.min(house1.x, bakery.x) - 1;
  const right = Math.max(farm1.x + 2, farm2.x + 2) + 1;
  const top = Math.min(mill.y, bakery.y) - 1;
  const bot = Math.max(farm2.y + 2, house2.y + 1);
  for (let ry = top; ry <= bot; ry++) {
    for (let rx = left; rx <= right; rx++) {
      if (isWalkable(terrain, rx, ry)) roadTiles.push({ x: rx, y: ry });
    }
  }
  cmds.push({ type: "placeRoad", payload: { tiles: roadTiles } });
  return cmds;
}
