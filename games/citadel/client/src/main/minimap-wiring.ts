import { CitadelMinimap } from "../ui/minimap";
import { iso } from "./renderer-state";
import { camera } from "./renderer-state";
import { terrain } from "./terrain";
import { clearFollow } from "./build-controls";
import { clampCenterToMap } from "./camera-bounds";

export let minimap: CitadelMinimap | null = null;

export function initMinimap(): void {
  minimap = new CitadelMinimap(iso, terrain, (tx, ty) => {
    clearFollow();
    const c = iso.tileToIso(tx, ty);
    const on = clampCenterToMap(iso, c.x, c.y);
    camera.setCenter(on.x, on.y);
  });
}
