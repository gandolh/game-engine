import type { SimContext, System, World, With } from "@engine/core";
import { bodyOf } from "@engine/core";
import type { GameEntity } from "../../components";
import { ONT_SIMULATION } from "../../protocols";
import { seasonForDay } from "../../protocols/weather";
import { ORCHARD_MATURATION_DAYS, FRUIT_SEASON, FRUIT_YIELD_PER_HARVEST } from "../../economy";

const DAYS_PER_SEASON = 25;

export class OrchardSystem implements System {
  private readonly world: World<GameEntity>;

  readonly name = "OrchardSystem";
  private lastDayProcessed = -1;

  constructor(world: World<GameEntity>) {
    this.world = world;
  }

  run(_ctx: SimContext): void {
    const stations = this.world.query("weatherStation", "inbox");
    let newDay: number | null = null;
    for (const station of stations) {
      for (const msg of station.inbox.messages) {
        const dayStart = bodyOf(msg, ONT_SIMULATION.DAY_START);
        if (dayStart !== null) {
          const day = dayStart.day;
          if (day > this.lastDayProcessed) newDay = day;
        }
      }
      break;
    }
    if (newDay === null) return;
    this.lastDayProcessed = newDay;

    const trees: With<GameEntity, "orchardTree">[] = [];
    for (const t of this.world.query("orchardTree")) trees.push(t);
    trees.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));

    const currentSeason = seasonForDay(newDay);

    for (const treeEntity of trees) {
      const tree = treeEntity.orchardTree;

      if (!tree.mature) {
        tree.daysGrown += 1;
        if (tree.daysGrown >= ORCHARD_MATURATION_DAYS) {
          tree.mature = true;
          if (treeEntity.sprite) treeEntity.sprite.frame = "structure/fruit-tree";
        }
        continue;
      }

      const yieldSeason = FRUIT_SEASON[tree.kind];
      if (currentSeason !== yieldSeason) continue;

      const lastBlock =
        tree.lastHarvestDay < 0 ? -1 : Math.floor(Math.max(0, tree.lastHarvestDay - 1) / DAYS_PER_SEASON);
      const currentBlock = Math.floor(Math.max(0, newDay - 1) / DAYS_PER_SEASON);
      if (lastBlock === currentBlock) continue;

      tree.fruitReady += FRUIT_YIELD_PER_HARVEST;
      tree.lastHarvestDay = newDay;
    }
  }
}
