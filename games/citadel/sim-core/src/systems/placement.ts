import { checkPlacement, rebuildWalkable, patchWalkable } from "@engine/core";
import type { Footprint } from "@engine/core";
import type { TerrainGrid } from "../world/terrain";
import { isWalkable, TerrainType } from "../world/terrain";
import type { BuildingRuntimeState, GoodType } from "../entities/building";
import { getBuildingDef, getProductionDef, effectiveHousingCapacity, buildCost } from "../entities/building";
import type { SimState, Stockpiles } from "../sim-state";
import { pushEvent, localPlayer } from "../sim-state";
import { TIER_LOCK, tierAtLeast, unlockTier } from "./tiers";
import { canBuildAt } from "./territory";

export type PlaceReason = "ok" | "tier" | "territory" | "occupied" | "terrain" | "bounds" | "invalid" | "cost";

export interface PlacementContext {
  readonly state: SimState;
  readonly terrain: TerrainGrid;
  readonly chargeBuildCost: boolean;
  readonly enforceTerritory: boolean;
  readonly multiplayer: boolean;
  walkable: Uint8Array;
}

export function canAfford(stock: Stockpiles, cost: Partial<Record<GoodType, number>>): boolean {
  for (const g of Object.keys(cost) as GoodType[]) {
    if (stock[g] < (cost[g] ?? 0)) return false;
  }
  return true;
}

export function debitStock(stock: Stockpiles, cost: Partial<Record<GoodType, number>>): void {
  for (const g of Object.keys(cost) as GoodType[]) {
    stock[g] -= cost[g] ?? 0;
  }
}

export function isBuildableTile(terrain: TerrainGrid, tx: number, ty: number): boolean {
  return isWalkable(terrain, tx, ty);
}

export function isWalkableTile(state: SimState, terrain: TerrainGrid, tx: number, ty: number): boolean {
  return isBuildableTile(terrain, tx, ty) || state.roadGrid[ty * state.width + tx] === 1;
}

export function rebakeWalkable(ctx: PlacementContext, mode: "buildable" | "roads", fp?: Footprint): void {
  const { state, terrain } = ctx;
  const pred =
    mode === "roads"
      ? (tx: number, ty: number): boolean => isWalkableTile(state, terrain, tx, ty)
      : (tx: number, ty: number): boolean => isBuildableTile(terrain, tx, ty);
  if (fp === undefined) {
    ctx.walkable = rebuildWalkable(state.width, state.height, state.occupancy, pred);
  } else {
    patchWalkable(ctx.walkable, state.occupancy, fp, pred);
  }
}

export function createPlacementContext(args: {
  state: SimState;
  terrain: TerrainGrid;
  chargeBuildCost: boolean;
  enforceTerritory: boolean;
  multiplayer: boolean;
}): PlacementContext {
  const ctx: PlacementContext = {
    state: args.state,
    terrain: args.terrain,
    chargeBuildCost: args.chargeBuildCost,
    enforceTerritory: args.enforceTerritory,
    multiplayer: args.multiplayer,
    walkable: new Uint8Array(0),
  };
  rebakeWalkable(ctx, "buildable");
  return ctx;
}

export function addBuildingTiles(state: SimState, x: number, y: number, w: number, h: number, id: number): void {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (tx >= 0 && ty >= 0 && tx < state.width && ty < state.height) {
        state.buildingTiles.set(ty * state.width + tx, id);
      }
    }
  }
}

export function removeBuildingTiles(state: SimState, x: number, y: number, w: number, h: number): void {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (tx >= 0 && ty >= 0 && tx < state.width && ty < state.height) {
        state.buildingTiles.delete(ty * state.width + tx);
      }
    }
  }
}

export function freshRuntime(): BuildingRuntimeState {
  return {
    outputBuffer: 0,
    workerCount: 0,
    connected: false,
    productionTick: 0,
    level: 1,
    lacksFaith: true,
    lacksSafety: true,
    lacksGoods: true,
    mood: 40,
  };
}

export function isWaterTile(state: SimState, terrain: TerrainGrid, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= state.width || ty >= state.height) return false;
  return terrain.cells[ty * state.width + tx] === TerrainType.Water;
}

export function actsAsKeepAnchor(buildingType: string, multiplayer: boolean): boolean {
  if (getProductionDef(buildingType)?.isKeep !== true) return false;
  if (buildingType === "town-hall" && !multiplayer) return false;
  return true;
}

export function placeOne(
  ctx: PlacementContext,
  buildingType: string,
  x: number,
  y: number,
  charge = true,
): PlaceReason {
  const { state, terrain } = ctx;
  const width = state.width;
  const height = state.height;
  const occupancy = state.occupancy;

  if (buildingType === "road" && isWaterTile(state, terrain, x, y)) buildingType = "bridge";

  const def = getBuildingDef(buildingType);
  if (def === undefined) return "invalid";

  const lp = localPlayer(state);

  const required = TIER_LOCK[buildingType];
  if (required !== undefined && !tierAtLeast(unlockTier(lp), required)) {
    return "tier";
  }

  const cost = ctx.chargeBuildCost && charge ? buildCost(buildingType) : undefined;
  if (cost !== undefined && !canAfford(lp.stockpiles, cost)) {
    return "cost";
  }

  if (ctx.enforceTerritory && !canBuildAt(state, lp, x, y, def.w, def.h)) {
    return "territory";
  }

  const prod = getProductionDef(buildingType);
  const fp = { x, y, w: def.w, h: def.h };

  const isGate = prod?.isGate === true;
  const isBridge = prod?.isBridge === true;

  if (isBridge) {
    if (!isWaterTile(state, terrain, x, y)) return "terrain";
    if (occupancy.isOccupied(x, y)) return "occupied";
    if (state.buildingTiles.has(y * width + x)) return "occupied";
    occupancy.apply(fp);
    state.roadGrid[y * width + x] = 1;
    rebakeWalkable(ctx, "roads", fp);
  } else if (isGate) {
    for (let dy = 0; dy < def.h; dy++) {
      for (let dx = 0; dx < def.w; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= width || ty >= height) return "bounds";
        if (!isBuildableTile(terrain, tx, ty)) return "terrain";
        if (state.buildingTiles.has(ty * width + tx)) return "occupied";
      }
    }
  } else {
    const result = checkPlacement(fp, occupancy, (tx, ty) => isBuildableTile(terrain, tx, ty));
    if (!result.valid) {
      return result.reason !== undefined && result.reason.includes("bounds") ? "bounds" : "occupied";
    }

    if (prod?.terrainReq === "forest") {
      let onForest = false;
      for (let dy = 0; dy < def.h && !onForest; dy++) {
        for (let dx = 0; dx < def.w; dx++) {
          const t = terrain.cells[(y + dy) * width + (x + dx)];
          if (t === TerrainType.Forest) {
            onForest = true;
            break;
          }
        }
      }
      if (!onForest) return "terrain";
    }
    if (prod?.terrainReq === "stone") {
      let onStone = false;
      for (let dy = 0; dy < def.h && !onStone; dy++) {
        for (let dx = 0; dx < def.w; dx++) {
          const t = terrain.cells[(y + dy) * width + (x + dx)];
          if (t === TerrainType.Stone) {
            onStone = true;
            break;
          }
        }
      }
      if (!onStone) return "terrain";
    }

    occupancy.apply(fp);
    rebakeWalkable(ctx, "buildable", fp);
  }

  const entity = state.buildingWorld.spawn({
    building: { type: buildingType, x, y, w: def.w, h: def.h, ownerId: lp.id },
  });
  if (entity.id !== undefined) {
    state.buildingState.set(entity.id, freshRuntime());
    addBuildingTiles(state, x, y, def.w, def.h, entity.id);
  }
  if (prod?.isRoad === true) {
    state.roadGrid[y * width + x] = 1;
  }
  if (prod?.isHousing === true && prod.housingCapacity !== undefined) {
    lp.popCap += effectiveHousingCapacity(prod, 1);
  }
  if (prod?.isGate === true) {
    lp.gateTiles.add(y * width + x);
  }
  if (prod?.isWall === true) {
    lp.wallTiles.add(y * width + x);
  }
  if (actsAsKeepAnchor(buildingType, ctx.multiplayer)) {
    lp.keepPosition = { x: x + Math.floor(def.w / 2), y: y + Math.floor(def.h / 2) };
  }
  if (cost !== undefined) debitStock(lp.stockpiles, cost);
  state.connectivityDirty = true;
  return "ok";
}

export function describeReject(state: SimState, buildingType: string, reason: PlaceReason): string | null {
  switch (reason) {
    case "tier": {
      const req = TIER_LOCK[buildingType];
      return `Day ${state.day}: a ${buildingType} needs ${req ?? "a higher"} tier — unlock it first.`;
    }
    case "territory":
      return `Day ${state.day}: can't build a ${buildingType} there — outside your territory.`;
    case "occupied":
      return `Day ${state.day}: can't build a ${buildingType} there — those tiles are taken.`;
    case "terrain":
      return `Day ${state.day}: a ${buildingType} can't sit on that ground.`;
    case "bounds":
      return `Day ${state.day}: can't build a ${buildingType} there — off the map.`;
    case "cost": {
      const need = Object.entries(buildCost(buildingType))
        .map(([g, q]) => `${q} ${g}`)
        .join(", ");
      return `Day ${state.day}: can't afford a ${buildingType} — need ${need}.`;
    }
    default:
      return null;
  }
}

export function placeDragged(
  ctx: PlacementContext,
  buildingType: string,
  tiles: ReadonlyArray<{ x: number; y: number }>,
): void {
  const state = ctx.state;
  const counts = new Map<PlaceReason, number>();
  let placed = 0;
  for (const tile of tiles) {
    const r = placeOne(ctx, buildingType, tile.x, tile.y);
    if (r === "ok") placed++;
    else counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const tierBlocked = counts.get("tier") ?? 0;
  if (tierBlocked > 0) {
    const req = TIER_LOCK[buildingType];
    pushEvent(
      state,
      `Day ${state.day}: ${tierBlocked} ${buildingType}${tierBlocked === 1 ? "" : "s"} need ${req ?? "a higher"} tier — unlock it first.`,
    );
  }
  const blocked = (counts.get("occupied") ?? 0) + (counts.get("terrain") ?? 0) + (counts.get("bounds") ?? 0);
  if (blocked > 0 && (placed > 0 || tierBlocked === 0)) {
    pushEvent(
      state,
      `Day ${state.day}: ${blocked} ${buildingType} tile${blocked === 1 ? "" : "s"} blocked — the run has a gap.`,
    );
  }
}
