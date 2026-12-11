import type { GoodType } from "./entities/building";

export interface BarterOffer {
  give: GoodType;
  giveQty: number;
  receive: GoodType;
  receiveQty: number;
}
