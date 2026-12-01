import type { SimContext, System, MessageBus, World } from "@engine/core";
import type { GameEntity } from "../../components";
import { firstEntity } from "../entity-helpers";
import { ONT_MARKET, type BuyRequestBody } from "../../protocols/market";
import { PERFORMATIVE } from "../../protocols/performatives";
import type { MarketSystem } from "./market";
import type { TradeCompletedBody } from "../event-feed/types";

export class WallTradeSystem implements System {
  private readonly world: World<GameEntity>;
  private readonly bus: MessageBus;
  private readonly market: MarketSystem;

  readonly name = "WallTradeSystem";

  constructor(world: World<GameEntity>, bus: MessageBus, market: MarketSystem) {
    this.world = world;
    this.bus = bus;
    this.market = market;
  }

  run(ctx: SimContext): void {
    const wall = firstEntity(this.world, "marketWall", "inbox");
    const wallId = wall?.id;
    if (wallId === undefined) return;

    for (const farmer of this.world.query("farmer", "inbox", "inventory")) {
      if (farmer.id === undefined) continue;
      for (const msg of farmer.inbox.messages) {
        if (msg.ontology !== ONT_MARKET.BUY_REQUEST) continue;
        if (msg.sender !== "world") continue;
        const body = msg.body as Partial<BuyRequestBody>;
        if (!body.offerId || typeof body.buyerId !== "number") continue;

        const offer = this.market.getOffer(body.offerId);
        if (!offer || offer.sellerId !== farmer.id) continue;

        const settled = this.market.settleBuy(body.offerId, body.buyerId);
        if (!settled) continue;

        const completed: TradeCompletedBody = {
          offerId: settled.offerId,
          buyerId: settled.buyerId,
          sellerId: settled.sellerId,
          crop: settled.crop,
          quantity: settled.quantity,
          pricePerUnit: settled.pricePerUnit,
        };
        this.bus.send(
          {
            performative: PERFORMATIVE.INFORM,
            ontology: ONT_MARKET.TRADE_COMPLETED,
            sender: farmer.id,
            recipient: wallId,
            body: completed as unknown as Record<string, unknown>,
          },
          ctx.tick,
        );
      }
    }
  }
}
