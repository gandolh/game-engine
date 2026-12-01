import type { SimContext, System, World } from "@engine/core";
import { replenishNeed } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { NEED_BELONGING } from "../economy";
import { HEARTH_TILE, dayPhase } from "../world";
import {
  BELONGING_ATTENDANCE_REPLENISH_PER_TICK,
  BELONGING_ABSENCE_DECAY_PER_TICK,
  HEARTH_ATTENDANCE_RADIUS,
} from "./constants";

export interface BelongingSystemOptions {
  attendanceReplenishPerTick?: number;
  absenceDecayPerTick?: number;
  ticksPerDay: number;
}

function chebyshevDistance(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

export class HollowBelongingSystem implements System {
  private readonly world: World<HollowEntity>;

  readonly name = "HollowBelongingSystem";
  private readonly replenishPerTick: number;
  private readonly decayPerTick: number;
  private readonly ticksPerDay: number;

  constructor(world: World<HollowEntity>, opts: BelongingSystemOptions) {
    this.world = world;

    this.replenishPerTick = opts.attendanceReplenishPerTick ?? BELONGING_ATTENDANCE_REPLENISH_PER_TICK;
    this.decayPerTick = opts.absenceDecayPerTick ?? BELONGING_ABSENCE_DECAY_PER_TICK;
    this.ticksPerDay = opts.ticksPerDay;
  }

  run(ctx: SimContext): void {
    const isGatherPhase = dayPhase(ctx.tick, this.ticksPerDay).phase === "gather";
    for (const entity of this.world.query("agent", "needs")) {
      const belonging = entity.needs.byKind[NEED_BELONGING];
      if (!belonging) continue;
      const attended =
        isGatherPhase &&
        chebyshevDistance(entity.agent.gx, entity.agent.gy, HEARTH_TILE.gx, HEARTH_TILE.gy) <= HEARTH_ATTENDANCE_RADIUS;
      if (attended) {
        replenishNeed(belonging, this.replenishPerTick);
      } else {
        replenishNeed(belonging, -this.decayPerTick);
      }
    }
  }
}
