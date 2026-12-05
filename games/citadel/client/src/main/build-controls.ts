import { getBuildingDef, getProductionDef, tierAtLeast, BUILDING_MAX_LEVEL, upgradeCost } from "@citadel/sim-core";
import type { BuildingSnapshot, SettlementTier } from "@citadel/sim-core";
import { createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror } from "@engine/ui";
import { createVillagerPanel } from "../ui/villager-panel";
import type { VillagerPanel } from "../ui/villager-panel";
import { createBuildBar } from "../ui/build-bar";
import type { BuildBar, BuildTool } from "../ui/build-bar";
import { villagerA11yMount, buildBarA11yMount } from "./dom";
import { placementState } from "./placement-wiring";
import { currentBuildings, peakTier } from "./sim-client";

export let villagerPanel: VillagerPanel | undefined;
export let villagerMirror: A11yMirror | undefined;
export let villagerDispatcher: InputDispatcher | undefined;

export let followId: number | null = null;
export function setFollowId(id: number | null): void {
  followId = id;
}

export function clearFollow(): void {
  followId = null;
  villagerMirror?.update(null);
}

export function initVillagerPanel(): void {
  villagerPanel = createVillagerPanel();
  villagerDispatcher = createInputDispatcher(() => (followId !== null ? (villagerPanel?.root ?? null) : null));
  if (villagerA11yMount !== null) {
    villagerMirror = createA11yMirror(villagerA11yMount, { rootLabel: "Followed villager" });
  }
}

export let buildBar: BuildBar | undefined;
export let buildBarDispatcher: InputDispatcher | undefined;
export let buildBarMirror: A11yMirror | undefined;

export function initBuildBar(): void {
  buildBar = createBuildBar({ selectBuild, setTool });
  buildBarDispatcher = createInputDispatcher(() => buildBar?.root ?? null);
  if (buildBarA11yMount !== null) {
    buildBarMirror = createA11yMirror(buildBarA11yMount, {
      rootLabel: "Build toolbar",
      onFocusNode: (id) => {
        if (buildBarDispatcher === undefined) return;
        if (id === null) buildBarDispatcher.blur();
        else buildBarDispatcher.focus(id);
      },
    });
  }
}

export let modeLabelText = "Mode: None";

function buildingAt(tx: number, ty: number): BuildingSnapshot | null {
  for (const b of currentBuildings) {
    if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) return b;
  }
  return null;
}

function upgradeHint(): string {
  const { tx, ty } = placementState.cursorTile();
  const b = buildingAt(tx, ty);
  if (b === null) return "Mode: Upgrade (click a building)";
  if (b.level >= BUILDING_MAX_LEVEL) return `Mode: Upgrade. ${b.type} is at max level (L${b.level})`;
  const nextLevel = b.level + 1;
  const reqTier = b.level === 1 ? "Village" : "Town";
  const cost = upgradeCost(b.type, nextLevel);
  const costStr = Object.entries(cost)
    .map(([g, q]) => `${q} ${g}`)
    .join(", ");
  const locked = !tierAtLeast(peakTier as SettlementTier, reqTier);
  const status = locked ? ` [Locked: needs ${reqTier}]` : "";
  return `Mode: Upgrade ${b.type} → L${nextLevel} (${costStr})${status}`;
}

function dragLengthSuffix(): string {
  if (!placementState.isDraggingRoad) return "";
  const n = placementState.roadTiles.length;
  if (n === 0) return "";
  const blocked = placementState.lastRouteBlocked ? " · blocked" : "";
  return `, ${n} tile${n === 1 ? "" : "s"}${blocked}`;
}

export function updateModeLabel(): void {
  const mode = placementState.mode;
  if (mode === "place") modeLabelText = `Mode: Place ${placementState.selectedType}`;
  else if (mode === "demolish") modeLabelText = "Mode: Demolish";
  else if (mode === "road") modeLabelText = `Mode: Road (drag)${dragLengthSuffix()}`;
  else if (mode === "wall") modeLabelText = `Mode: Wall (drag)${dragLengthSuffix()}`;
  else if (mode === "upgrade") modeLabelText = upgradeHint();
  else modeLabelText = "Mode: None";
}

export function selectBuild(type: string): void {
  clearFollow();
  placementState.mode = "place";
  placementState.selectedType = type;
  const def = getBuildingDef(type);
  if (def !== undefined) placementState.setFootprint(def.w, def.h);
  const prod = getProductionDef(type);
  placementState.setRequiresForest(prod?.terrainReq === "forest");
  placementState.setRequiresStone(prod?.terrainReq === "stone");
  updateModeLabel();
}

export function setTool(tool: BuildTool): void {
  if (tool !== "none") clearFollow();
  placementState.mode = tool;
  if (tool === "road" || tool === "wall") {
    placementState.setRequiresForest(false);
    placementState.setRequiresStone(false);
  }
  updateModeLabel();
}
