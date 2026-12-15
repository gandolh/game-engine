import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { box, button, label, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode, LabelNode } from "@engine/ui";
import type { BarterOffer, Season, SettlementTier } from "@citadel/sim-core";
import { BUILDING_MAX_LEVEL, upgradeCost, tierAtLeast, tierNameRequiredForLevel } from "@citadel/sim-core";
import {
  BUILDING_DESCRIPTIONS,
  getGoodsFlow,
  getServiceRadius,
  getServiceRect,
  getWorkerSlots,
  isProductionThrottled,
  isServiceBuilding,
  maxWorkerSlots,
  productionRatePerDay,
} from "./building-info";

const PANEL_WIDTH = 300;
const TEXT_MAX = PANEL_WIDTH - 24;

export interface InspectPanelState {
  type: string;
  level: number;
  connected: boolean;
  workerCount: number;
  outputBuffer: number;
  season: string;
  stockpiles: Readonly<Record<string, number>>;
  peakTier: SettlementTier;
  traderPresent: boolean;
  traderOffers: readonly BarterOffer[];
  villagersInside: readonly number[];
}

export interface InspectPanelActions {
  close(): void;
  upgrade(): void;
  trade(offer: BarterOffer): void;
  follow(villagerId: number): void;
}

export interface InspectPanel {
  readonly root: ContainerNode;
  refresh(state: InspectPanelState): boolean;
  markOpened(): void;
}

export function createInspectPanel(actions: InspectPanelActions): InspectPanel {
  const titleLbl = label("Building", { color: EDG.gold });
  const closeBtn = button("X", { onActivate: () => actions.close() });
  const headerSpacer = box({ grow: 1 });
  const header = box({ direction: "row", align: "center", gap: 8 }, [titleLbl, headerSpacer, closeBtn]);

  const descLbl = label("", { muted: true, maxWidth: TEXT_MAX });
  const rateLbl = label("", { maxWidth: TEXT_MAX });
  const throttleLbl = label("", { color: EDG.gold, maxWidth: TEXT_MAX });

  const scopeLbl = label("");
  const flowLbl = label("");
  const workersLbl = label("");
  const levelLbl = label("");
  const connectedLbl = label("");
  const details = box({ direction: "column", gap: 3 }, [scopeLbl, flowLbl, workersLbl, levelLbl, connectedLbl]);

  const insideHeadingLbl = label("Inside now:", { muted: true });
  let liveInside: readonly number[] = [];
  const insideBtns: ButtonNode[] = Array.from({ length: maxWorkerSlots() }, (_, i) =>
    button("", {
      onActivate: () => {
        const id = liveInside[i];
        if (id !== undefined) actions.follow(id);
      },
    }),
  );
  const insideBox = box({ direction: "column", gap: 3 });

  const tradeHeadingLbl = label("Trade:", { muted: true });
  const MAX_TRADE_OFFERS = 3;
  let liveOffers: readonly BarterOffer[] = [];
  const tradeOfferBtns: ButtonNode[] = Array.from({ length: MAX_TRADE_OFFERS }, (_, i) =>
    button("", {
      onActivate: () => {
        const offer = liveOffers[i];
        if (offer !== undefined) actions.trade(offer);
      },
    }),
  );
  const tradeBox = box({ direction: "column", gap: 3 });

  const upgradeBtn = button("Upgrade", { onActivate: () => actions.upgrade() });
  const costLbl = label("", { color: EDG.silver, maxWidth: TEXT_MAX });
  const footer = box({ direction: "column", gap: 4 }, [upgradeBtn, costLbl]);

  const root = panel({ direction: "column", gap: 6, width: PANEL_WIDTH }, [
    header,
    descLbl,
    rateLbl,
    throttleLbl,
    details,
    insideBox,
    tradeBox,
    footer,
  ]);

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }
  function setColor(lbl: LabelNode, color: string): void {
    if (lbl.color !== color) lbl.color = color;
  }

  function setDisabled(disabled: boolean): void {
    if (disabled) {
      if (upgradeBtn.state !== "disabled") {
        upgradeBtn.state = "disabled";
        changed = true;
      }
    } else if (upgradeBtn.state === "disabled") {
      upgradeBtn.state = "normal";
      changed = true;
    }
  }

  function refreshFooter(
    type: string,
    level: number,
    stockpiles: Readonly<Record<string, number>>,
    peakTier: SettlementTier,
  ): void {
    if (level >= BUILDING_MAX_LEVEL) {
      setText(costLbl, "Max level");
      setColor(costLbl, EDG.silver);
      setDisabled(true);
      return;
    }

    const nextLevel = level + 1;
    const cost = upgradeCost(type, nextLevel);
    const costStr = Object.entries(cost)
      .map(([good, qty]) => `${qty} ${good}`)
      .join(", ");

    const reqTier = tierNameRequiredForLevel(nextLevel as 2 | 3);
    if (!tierAtLeast(peakTier, reqTier)) {
      setText(costLbl, `Cost: ${costStr} (Needs ${reqTier})`);
      setColor(costLbl, EDG.red);
      setDisabled(true);
      return;
    }

    const affordable = Object.entries(cost).every(([good, qty]) => (stockpiles[good] ?? 0) >= qty);
    setText(costLbl, affordable ? `Cost: ${costStr}` : `Cost: ${costStr} (can't afford)`);
    setColor(costLbl, affordable ? EDG.silver : EDG.red);
    setDisabled(!affordable);
  }

  function refreshInside(ids: readonly number[]): void {
    liveInside = ids;
    const nextChildren: (LabelNode | ButtonNode)[] = [];
    if (ids.length > 0) {
      nextChildren.push(insideHeadingLbl);
      insideBtns.forEach((btn, i) => {
        const id = ids[i];
        if (id === undefined) return;
        const text = `Follow villager #${id}`;
        if (btn.label !== text) {
          btn.label = text;
          changed = true;
        }
        nextChildren.push(btn);
      });
    }
    const before = insideBox.children;
    const same = before.length === nextChildren.length && before.every((n, i) => n === nextChildren[i]);
    if (!same) {
      insideBox.children = nextChildren;
      changed = true;
    }
  }

  function refreshTradeOffers(type: string, traderPresent: boolean, offers: readonly BarterOffer[]): void {
    const show = type === "tradingpost" && traderPresent;
    liveOffers = offers;
    const nextChildren: (LabelNode | ButtonNode)[] = [];
    if (show) {
      nextChildren.push(tradeHeadingLbl);
      tradeOfferBtns.forEach((btn, i) => {
        const offer = offers[i];
        if (offer === undefined) return;
        const text = `${offer.giveQty} ${offer.give} → ${offer.receiveQty} ${offer.receive}`;
        if (btn.label !== text) {
          btn.label = text;
          changed = true;
        }
        nextChildren.push(btn);
      });
    }
    const before = tradeBox.children;
    const sameLength = before.length === nextChildren.length;
    const sameNodes = sameLength && before.every((n, i) => n === nextChildren[i]);
    if (!sameNodes) {
      tradeBox.children = nextChildren;
      changed = true;
    }
  }

  function refresh(state: InspectPanelState): boolean {
    changed = false;
    const {
      type,
      level,
      connected,
      workerCount,
      outputBuffer,
      season,
      stockpiles,
      peakTier,
      traderPresent,
      traderOffers,
      villagersInside,
    } = state;

    setText(titleLbl, titleCase(type));
    setText(descLbl, BUILDING_DESCRIPTIONS[type] ?? "");

    const rate = productionRatePerDay(type, level, season as Season);
    setText(rateLbl, rate !== undefined ? `Rate: ${rate}` : "Rate: none");

    const throttled = isProductionThrottled(type, level, { workerCount, connected, outputBuffer });
    setText(throttleLbl, throttled ? throttleReason(type, workerCount, connected) : "");

    setText(scopeLbl, scopeLine(type));
    setText(flowLbl, flowLine(type));
    setText(workersLbl, workersLine(type, workerCount));
    setText(levelLbl, `Level ${level}`);
    setText(connectedLbl, `Connected: ${connected ? "yes" : "no"}`);

    refreshInside(villagersInside);
    refreshTradeOffers(type, traderPresent, traderOffers);

    refreshFooter(type, level, stockpiles, peakTier);

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  function markOpened(): void {
    firstRefresh = true;
  }

  return { root, refresh, markOpened };
}

function titleCase(type: string): string {
  return type
    .split(/[-_]/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function scopeLine(type: string): string {
  if (type === "tradingpost") return "Scope: trade access (caravans)";
  if (isServiceBuilding(type)) {
    const radius = getServiceRadius(type);
    if (radius !== undefined) return `Coverage radius: ${radius} tiles`;
    const rect = getServiceRect(type);
    if (rect !== undefined) return `Coverage area: ${rect.w}×${rect.h} tiles`;
  }
  return "";
}

function flowLine(type: string): string {
  const flow = getGoodsFlow(type);
  if (flow === undefined || flow.outputGood === undefined) return "";
  if (flow.inputGood !== undefined) {
    return `Flow: ${titleCase(flow.inputGood)} → ${titleCase(flow.outputGood)}`;
  }
  return `Produces: ${titleCase(flow.outputGood)}`;
}

function workersLine(type: string, workerCount: number): string {
  const slots = getWorkerSlots(type);
  if (slots === 0) return "";
  return `Workers: ${workerCount}/${slots}`;
}

function throttleReason(type: string, workerCount: number, connected: boolean): string {
  if (getWorkerSlots(type) > 0 && workerCount === 0) return "Slowed: needs a worker";
  if (!connected) return "Slowed: not on a road";
  return "Slowed: output buffer full";
}
