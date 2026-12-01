import type { System } from "@engine/core";
import type { ResourceWorld } from "./resources";

export function createResourceRegenSystem(resources: ResourceWorld): System {
  return {
    name: "ResourceRegenSystem",
    run(): void {
      resources.regenTick();
    },
  };
}
