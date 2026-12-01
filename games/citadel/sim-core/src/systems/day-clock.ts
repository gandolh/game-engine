import type { System, SimContext } from "@engine/core";

export class DayClockSystem implements System {
  private readonly ticksPerDay: number;

  readonly name = "DayClockSystem";
  day = 0;

  constructor(ticksPerDay: number) {
    this.ticksPerDay = ticksPerDay;
  }

  run(ctx: SimContext): void {
    if (ctx.tick > 0 && ctx.tick % this.ticksPerDay === 0) {
      this.day++;
    }
  }
}
