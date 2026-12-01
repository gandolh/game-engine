import type { SimContext, System, World } from "@engine/core";
import type { GameEntity } from "../../components";
import { ONT_SHOP } from "../../protocols/shop";

export class StationInboxClearSystem implements System {
  private readonly world: World<GameEntity>;

  readonly name = "StationInboxClearSystem";

  constructor(world: World<GameEntity>) {
    this.world = world;
  }

  run(_ctx: SimContext): void {
    for (const entity of this.world.query("inbox")) {
      if (entity.beliefs) continue;
      if (entity.weatherStation) continue;

      if (entity.shopkeeper) {
        entity.inbox.messages = entity.inbox.messages.filter((msg) => msg.ontology === ONT_SHOP.AUCTION_RESULT);
        continue;
      }

      entity.inbox.messages.length = 0;
    }
  }
}
