import type { EngineEntity } from "@engine/core";
import type { GoodType } from "./building";

export type VillagerFsm = "idle" | "walkToWork" | "work" | "haulToStore" | "walkHome";

export function isTravellingFsm(fsm: string): boolean {
  return fsm === "walkToWork" || fsm === "haulToStore" || fsm === "walkHome";
}

export interface VillagerComponent {
  id: number;
  ownerId: number;
  homeX: number;
  homeY: number;
  workX: number;
  workY: number;
  storeX: number;
  storeY: number;
  fsm: VillagerFsm;
  pathX: number[];
  pathY: number[];
  pathStep: number;
  carryGood: GoodType | null;
  carryAmount: number;
  ticksAtWork: number;
}

export interface VillagerEntity extends EngineEntity {
  villager: VillagerComponent;
}
