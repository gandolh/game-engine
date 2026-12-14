import { createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror } from "@engine/ui";
import { createVillagerPanel } from "../ui/villager-panel";
import type { VillagerPanel } from "../ui/villager-panel";
import { villagerA11yMount } from "./dom";
import { clampCenterToMap } from "./camera-bounds";
import type { IsoPoint, IsoProjection } from "../render/iso";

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

export function followTarget(iso: IsoProjection, x: number, y: number): IsoPoint {
  const c = iso.tileCenterToIso(x, y);
  return clampCenterToMap(iso, c.x, c.y);
}
