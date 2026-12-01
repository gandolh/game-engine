import type { System, SimContext } from "@engine/core";
import type { SimState, PlayerState } from "../sim-state";

export const DEFAULT_TERRITORY_RADIUS = 10;

export function recomputeTerritory(state: SimState, radius: number): void {
  for (const p of state.players) p.territory.clear();
  for (const entity of state.buildingWorld.query("building")) {
    let p: PlayerState | undefined;
    for (const q of state.players) {
      if (q.id === entity.building.ownerId) {
        p = q;
        break;
      }
    }
    if (p === undefined) continue;
    const b = entity.building;
    const cx = b.x + Math.floor(b.w / 2);
    const cy = b.y + Math.floor(b.h / 2);
    for (let dy = -radius; dy <= radius; dy++) {
      const rem = radius - Math.abs(dy);
      const ty = cy + dy;
      if (ty < 0 || ty >= state.height) continue;
      for (let dx = -rem; dx <= rem; dx++) {
        const tx = cx + dx;
        if (tx < 0 || tx >= state.width) continue;
        p.territory.add(ty * state.width + tx);
      }
    }
  }
}

export function tileClaimedBy(state: SimState, tileIdx: number): number {
  for (const p of state.players) {
    if (p.territory.has(tileIdx)) return p.id;
  }
  return -1;
}

export function canBuildAt(state: SimState, p: PlayerState, x: number, y: number, w: number, h: number): boolean {
  const W = state.width;
  const H = state.height;
  const firstBuild = p.territory.size === 0;
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return false;
      const idx = ty * W + tx;
      const claim = tileClaimedBy(state, idx);
      if (claim === p.id) continue;
      if (claim !== -1) return false;
      if (firstBuild) continue;
      const adj =
        (ty > 0 && p.territory.has((ty - 1) * W + tx)) ||
        (ty + 1 < H && p.territory.has((ty + 1) * W + tx)) ||
        (tx > 0 && p.territory.has(ty * W + (tx - 1))) ||
        (tx + 1 < W && p.territory.has(ty * W + (tx + 1)));
      if (!adj) return false;
    }
  }
  return true;
}

export class TerritorySystem implements System {
  private readonly state: SimState;
  private readonly radius: number;

  readonly name = "TerritorySystem";

  constructor(state: SimState, radius: number) {
    this.state = state;
    this.radius = radius;
  }

  run(_ctx: SimContext): void {
    if (!this.state.connectivityDirty) return;
    recomputeTerritory(this.state, this.radius);
  }
}
