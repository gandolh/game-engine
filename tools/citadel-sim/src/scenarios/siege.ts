import { isWalkable } from "@citadel/sim-core";
import type { CitadelCommand, TerrainGrid } from "@citadel/sim-core";
import { findClear } from "./helpers";

export function buildSiegeScenario(terrain: TerrainGrid): {
  cmds: CitadelCommand[];
  injectWoodPerDay: number;
  injectStonePerDay: number;
} {
  const cx = Math.floor(terrain.width / 2);
  const cy = Math.floor(terrain.height / 2);

  const store = findClear(terrain, 3, 2, cx, cy);
  const farm1 = findClear(terrain, 3, 3, store.x + 5, store.y - 3);
  const farm2 = findClear(terrain, 3, 3, store.x + 5, store.y + 2);
  const mill1 = findClear(terrain, 2, 2, store.x - 1, store.y - 5);
  const mill2 = findClear(terrain, 2, 2, store.x + 3, store.y - 5);
  const bakery1 = findClear(terrain, 2, 2, store.x - 5, store.y - 1);
  const bakery2 = findClear(terrain, 2, 2, store.x - 5, store.y + 2);
  const house1 = findClear(terrain, 2, 2, store.x - 3, store.y + 4);
  const house2 = findClear(terrain, 2, 2, store.x, store.y + 4);
  const house3 = findClear(terrain, 2, 2, store.x + 3, store.y + 4);
  const house4 = findClear(terrain, 2, 2, store.x, store.y + 7);

  const sawmill = findClear(terrain, 2, 2, store.x - 1, store.y - 8);
  const smith = findClear(terrain, 2, 2, store.x + 3, store.y - 8);

  const keep = findClear(terrain, 3, 3, store.x + 2, store.y + 12);

  const cmds: CitadelCommand[] = [
    { type: "placeBuilding", payload: { buildingType: "storehouse", x: store.x, y: store.y } },
    { type: "placeBuilding", payload: { buildingType: "farm", x: farm1.x, y: farm1.y } },
    { type: "placeBuilding", payload: { buildingType: "farm", x: farm2.x, y: farm2.y } },
    { type: "placeBuilding", payload: { buildingType: "mill", x: mill1.x, y: mill1.y } },
    { type: "placeBuilding", payload: { buildingType: "mill", x: mill2.x, y: mill2.y } },
    { type: "placeBuilding", payload: { buildingType: "bakery", x: bakery1.x, y: bakery1.y } },
    { type: "placeBuilding", payload: { buildingType: "bakery", x: bakery2.x, y: bakery2.y } },
    { type: "placeBuilding", payload: { buildingType: "sawmill", x: sawmill.x, y: sawmill.y } },
    { type: "placeBuilding", payload: { buildingType: "smith", x: smith.x, y: smith.y } },
    { type: "placeBuilding", payload: { buildingType: "house", x: house1.x, y: house1.y } },
    { type: "placeBuilding", payload: { buildingType: "house", x: house2.x, y: house2.y } },
    { type: "placeBuilding", payload: { buildingType: "house", x: house3.x, y: house3.y } },
    { type: "placeBuilding", payload: { buildingType: "house", x: house4.x, y: house4.y } },
    { type: "placeBuilding", payload: { buildingType: "keep", x: keep.x, y: keep.y } },
  ];

  const x0 = keep.x - 1;
  const x1 = keep.x + 3;
  const y0 = keep.y - 1;
  const y1 = keep.y + 3;
  const gateN = Math.floor((x0 + x1) / 2);
  const gateS = gateN + 1;
  const gateW = Math.floor((y0 + y1) / 2);
  const gateE = gateW + 1;

  const wallTiles: Array<{ x: number; y: number }> = [];
  const gateTiles: CitadelCommand[] = [];
  for (let x = x0; x <= x1; x++) {
    if (x === gateN) gateTiles.push({ type: "placeBuilding", payload: { buildingType: "gate", x, y: y0 } });
    else if (isWalkable(terrain, x, y0)) wallTiles.push({ x, y: y0 });
    if (x === gateS) gateTiles.push({ type: "placeBuilding", payload: { buildingType: "gate", x, y: y1 } });
    else if (isWalkable(terrain, x, y1)) wallTiles.push({ x, y: y1 });
  }
  for (let y = y0 + 1; y < y1; y++) {
    if (y === gateW) gateTiles.push({ type: "placeBuilding", payload: { buildingType: "gate", x: x0, y } });
    else if (isWalkable(terrain, x0, y)) wallTiles.push({ x: x0, y });
    if (y === gateE) gateTiles.push({ type: "placeBuilding", payload: { buildingType: "gate", x: x1, y } });
    else if (isWalkable(terrain, x1, y)) wallTiles.push({ x: x1, y });
  }
  for (const g of gateTiles) cmds.push(g);
  cmds.push({ type: "placeWall", payload: { tiles: wallTiles } });

  const roadTiles: Array<{ x: number; y: number }> = [];

  const econLeft = Math.min(bakery1.x, bakery2.x) - 1;
  const econRight = Math.max(farm1.x + 2, farm2.x + 2) + 1;
  const econTop = Math.min(sawmill.y, smith.y) - 1;
  const econBot = Math.max(house4.y + 1, house3.y + 1);
  for (let ry = econTop; ry <= econBot; ry++) {
    for (let rx = econLeft; rx <= econRight; rx++) {
      if (isWalkable(terrain, rx, ry)) roadTiles.push({ x: rx, y: ry });
    }
  }

  const citeLeft = x0 - 1;
  const citeRight = x1 + 1;
  const citeTop = y0 - 1;
  const citeBot = y1 + 1;
  for (let ry = citeTop; ry <= citeBot; ry++) {
    for (let rx = citeLeft; rx <= citeRight; rx++) {
      if (isWalkable(terrain, rx, ry)) roadTiles.push({ x: rx, y: ry });
    }
  }

  const spineX = store.x + 1;
  for (let ry = econBot + 1; ry < citeTop; ry++) {
    if (isWalkable(terrain, spineX, ry)) roadTiles.push({ x: spineX, y: ry });
  }

  cmds.push({ type: "placeRoad", payload: { tiles: roadTiles } });

  return { cmds, injectWoodPerDay: 2, injectStonePerDay: 2 };
}
