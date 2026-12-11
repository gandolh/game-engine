import { createInputDispatcher, createA11yMirror } from "@engine/ui";
import type { InputDispatcher, A11yMirror } from "@engine/ui";
import { createVillagerPanel } from "../ui/villager-panel";
import type { VillagerPanel } from "../ui/villager-panel";
import { villagerA11yMount } from "./dom";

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
