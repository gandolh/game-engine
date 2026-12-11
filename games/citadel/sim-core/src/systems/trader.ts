import type { System, SimContext } from "@engine/core";
import type { SimState, PlayerState } from "../sim-state";
import type { BarterOffer } from "../barter-offer";
import type { GoodType } from "../entities/building";

const TRADEABLE: readonly GoodType[] = ["grain", "flour", "bread", "wood", "stone", "planks", "tools"];

const MAX_OFFERS = 3;
const GIVE_QTY = 5;
const RECEIVE_QTY = 3;

export class TraderSystem implements System {
  private readonly state: SimState;
  private readonly ticksPerDay: number;

  readonly name = "TraderSystem";

  constructor(state: SimState, ticksPerDay: number) {
    this.state = state;
    this.ticksPerDay = ticksPerDay;
  }

  run(ctx: SimContext): void {
    if (ctx.tick === 0 || ctx.tick % this.ticksPerDay !== 0) return;

    for (const p of this.state.players) {
      const open = this._hasOpenTradingPost(p);
      p.traderPresent = open;
      p.traderOffers.length = 0;
      if (open) {
        for (const offer of this._offers(p)) p.traderOffers.push(offer);
      }
    }
  }

  private _hasOpenTradingPost(p: PlayerState): boolean {
    for (const entity of this.state.buildingWorld.query("building")) {
      const b = entity.building;
      if (b.ownerId !== p.id || b.type !== "tradingpost") continue;
      if (entity.id === undefined) continue;
      const rs = this.state.buildingState.get(entity.id);
      if (rs !== undefined && rs.connected && rs.workerCount > 0 && rs.suppressed !== true) return true;
    }
    return false;
  }

  private _offers(p: PlayerState): BarterOffer[] {
    const ranked = [...TRADEABLE].sort((a, b) => {
      const d = p.stockpiles[a] - p.stockpiles[b];
      return d !== 0 ? d : TRADEABLE.indexOf(a) - TRADEABLE.indexOf(b);
    });
    const plentiful = [...ranked].reverse();
    const scarce = ranked.slice(0, MAX_OFFERS);

    const offers: BarterOffer[] = [];
    for (const [i, receive] of scarce.entries()) {
      const give = plentiful[i];
      if (give === undefined || give === receive) continue;
      offers.push({ give, giveQty: GIVE_QTY, receive, receiveQty: RECEIVE_QTY });
    }
    if (offers.length === 0) {
      offers.push({ give: "grain", giveQty: GIVE_QTY, receive: "bread", receiveQty: RECEIVE_QTY });
    }
    return offers;
  }
}
