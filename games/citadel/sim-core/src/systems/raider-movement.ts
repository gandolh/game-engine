import type { System, SimContext } from "@engine/core";
import type { SimState, PlayerState } from "../sim-state";
import { pushEvent } from "../sim-state";
import type { TerrainGrid } from "../world/terrain";
import { SERVICE_RADII } from "../entities/building";
import { computeRaiderPath, findRaiderTarget } from "./raid-spawn";
import { scaleTicks } from "../pacing";

export const MOVE_INTERVAL = 3;
const INTERCEPT_SHAVE = 0.25;

export class RaiderMovementSystem implements System {
  private readonly state: SimState;
  private readonly terrain: TerrainGrid;

  readonly name = "RaiderMovementSystem";

  constructor(state: SimState, terrain: TerrainGrid) {
    this.state = state;
    this.terrain = terrain;
  }

  run(ctx: SimContext): void {
    if (ctx.tick % scaleTicks(MOVE_INTERVAL, this.state.ticksPerDay) !== 0) return;

    for (const p of this.state.players) {
      const garrisons = this.garrisonsOf(p);
      for (const raider of p.raiders) {
        if (raider.resolved) continue;

        if (garrisons.length > 0 && raider.intercepted !== true && raider.leaving !== true) {
          for (const g of garrisons) {
            const d = Math.abs(raider.tileX - g.cx) + Math.abs(raider.tileY - g.cy);
            if (d <= g.radius) {
              const shave = Math.max(1, Math.round(raider.strength * INTERCEPT_SHAVE));
              raider.strength = Math.max(1, raider.strength - shave);
              raider.intercepted = true;
              pushEvent(
                this.state,
                `Day ${this.state.day + 1}: Garrison interceptors harried Raid ${raider.id} (strength −${shave}).`,
              );
              break;
            }
          }
        }

        if (raider.pathStep < raider.path.length) {
          const next = raider.path[raider.pathStep]!;
          raider.tileX = next.x;
          raider.tileY = next.y;
          raider.x = next.x;
          raider.y = next.y;
          raider.pathStep++;
        } else if (raider.leaving === true) {
          raider.resolved = true;
        } else {
          const target = findRaiderTarget(this.state, p);
          const newPath = computeRaiderPath(
            raider.tileX,
            raider.tileY,
            target.x,
            target.y,
            this.state,
            p,
            this.terrain,
          );
          if (newPath !== null && newPath.length > 0) {
            raider.path = newPath;
            raider.pathStep = 0;
          }
        }
      }
    }
  }

  private garrisonsOf(p: PlayerState): Array<{ cx: number; cy: number; radius: number }> {
    const out: Array<{ cx: number; cy: number; radius: number }> = [];
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== p.id) continue;
      if (entity.building.type !== "garrison") continue;
      const b = entity.building;
      out.push({
        cx: b.x + Math.floor(b.w / 2),
        cy: b.y + Math.floor(b.h / 2),
        radius: SERVICE_RADII["garrison"] ?? 8,
      });
    }
    return out;
  }
}
