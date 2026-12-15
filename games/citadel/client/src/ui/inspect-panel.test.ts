import { describe, it, expect } from "vitest";
import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import type { ButtonNode, LabelNode, UINode } from "@engine/ui";
import type { BarterOffer, BuildingSnapshot, VillagerSnapshot } from "@citadel/sim-core";
import { createInspectPanel, type InspectPanelState } from "./inspect-panel";
import { maxWorkerSlots } from "./building-info";
import { buildingAtTile, findSelected, villagersInside } from "./selection";

function baseState(overrides: Partial<InspectPanelState> = {}): InspectPanelState {
  return {
    type: "bakery",
    level: 1,
    connected: true,
    workerCount: 1,
    outputBuffer: 0,
    season: "summer",
    stockpiles: { planks: 10, stone: 10, tools: 10 },
    peakTier: "Town",
    traderPresent: false,
    traderOffers: [],
    villagersInside: [],
    ...overrides,
  };
}

function walk(node: UINode, out: UINode[] = []): UINode[] {
  out.push(node);
  for (const c of node.children) walk(c, out);
  return out;
}
function labels(root: UINode): LabelNode[] {
  return walk(root).filter((n): n is LabelNode => n.kind === "label");
}
function buttons(root: UINode): ButtonNode[] {
  return walk(root).filter((n): n is ButtonNode => n.kind === "button");
}
function texts(root: UINode): string[] {
  return labels(root).map((l) => l.text);
}
function find(root: UINode, prefix: string): LabelNode | undefined {
  return labels(root).find((l) => l.text.startsWith(prefix));
}

function mkBuilding(overrides: Partial<BuildingSnapshot> = {}): BuildingSnapshot {
  return {
    type: "bakery",
    x: 10,
    y: 12,
    w: 2,
    h: 2,
    connected: true,
    outputBuffer: 0,
    workerCount: 1,
    occupancy: 1,
    ownerId: 0,
    onFire: false,
    burning: false,
    level: 1,
    lacksFaith: true,
    lacksSafety: true,
    lacksGoods: true,
    mood: 40,
    wellServed: false,
    ...overrides,
  };
}

describe("createInspectPanel — producer (bakery)", () => {
  it("binds name, description, production rate, flow, workers, level, connected", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState());
    const t = texts(panel.root);
    expect(t).toContain("Bakery");
    expect(find(panel.root, "Bakes flour into bread")).toBeDefined();
    expect(find(panel.root, "Rate:")?.text).toBe("Rate: 2 flour → 6 bread/day");
    expect(find(panel.root, "Flow:")?.text).toBe("Flow: Flour → Bread");
    expect(find(panel.root, "Workers:")?.text).toBe("Workers: 1/1");
    expect(find(panel.root, "Level")?.text).toBe("Level 1");
    expect(find(panel.root, "Connected:")?.text).toBe("Connected: yes");
  });

  it("shows a 'slowed' note (never 'stopped') when unstaffed", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ workerCount: 0 }));
    const note = labels(panel.root).find((l) => l.text.startsWith("Slowed"));
    expect(note?.text).toBe("Slowed: needs a worker");
    expect(texts(panel.root).some((s) => /stopped/i.test(s))).toBe(false);
  });

  it("shows a 'slowed' note when disconnected from the road network", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ connected: false }));
    expect(find(panel.root, "Slowed")?.text).toBe("Slowed: not on a road");
  });

  it("shows a 'slowed' note when the output buffer is at cap (bakery cap = 3×5 = 15)", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ outputBuffer: 15 }));
    expect(find(panel.root, "Slowed")?.text).toBe("Slowed: output buffer full");
    panel.refresh(baseState({ outputBuffer: 14 }));
    expect(find(panel.root, "Slowed")).toBeUndefined();
  });

  it("re-binds live fields when a different building / level is selected", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState());
    expect(find(panel.root, "Level")?.text).toBe("Level 1");
    panel.refresh(baseState({ type: "farm", level: 2, season: "summer", workerCount: 1 }));
    expect(texts(panel.root)).toContain("Farm");
    expect(find(panel.root, "Level")?.text).toBe("Level 2");
    expect(find(panel.root, "Workers:")?.text).toBe("Workers: 1/1");
  });

  it("reports content-changed for layout gating (first frame, then only on change)", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    expect(panel.refresh(baseState())).toBe(true);
    expect(panel.refresh(baseState())).toBe(false);
    expect(panel.refresh(baseState({ level: 2 }))).toBe(true);
  });
});

describe("createInspectPanel — service (chapel)", () => {
  it("shows coverage radius and no production rate, no workers issue when staffed", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ type: "chapel", workerCount: 1 }));
    expect(texts(panel.root)).toContain("Chapel");
    expect(find(panel.root, "Rate:")?.text).toBe("Rate: none");
    expect(find(panel.root, "Coverage radius:")).toBeDefined();
    expect(find(panel.root, "Workers:")?.text).toBe("Workers: 1/1");
    panel.refresh(baseState({ type: "chapel", workerCount: 0 }));
    expect(find(panel.root, "Slowed")).toBeUndefined();
  });
});

describe("createInspectPanel — tradingpost (worker building, NOT a coverage service)", () => {
  it("shows trade-access scope (no bogus radius) and a workers row, no production rate", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ type: "tradingpost", workerCount: 1 }));
    expect(texts(panel.root)).toContain("Tradingpost");
    expect(find(panel.root, "Rate:")?.text).toBe("Rate: none");
    expect(find(panel.root, "Scope: trade access")).toBeDefined();
    expect(find(panel.root, "Coverage radius:")).toBeUndefined();
    expect(find(panel.root, "Workers:")?.text).toBe("Workers: 1/1");
  });
});

describe("createInspectPanel — trade offers (Phase G, cozy decision #8)", () => {
  const offers: BarterOffer[] = [
    { give: "wood", giveQty: 5, receive: "tools", receiveQty: 1 },
    { give: "grain", giveQty: 8, receive: "bread", receiveQty: 3 },
  ];

  it("shows no trade offer buttons when traderPresent is false, even for a tradingpost", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ type: "tradingpost", traderPresent: false, traderOffers: offers }));
    expect(find(panel.root, "Trade:")).toBeUndefined();
    expect(buttons(panel.root).some((b) => b.label.includes("→"))).toBe(false);
  });

  it("shows no trade offer buttons for a non-tradingpost building even when traderPresent is true", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ type: "bakery", traderPresent: true, traderOffers: offers }));
    expect(find(panel.root, "Trade:")).toBeUndefined();
  });

  it("shows one button per live offer (≤3) with a 'Trade:' heading when staffed+connected", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ type: "tradingpost", traderPresent: true, traderOffers: offers }));
    expect(find(panel.root, "Trade:")).toBeDefined();
    const offerBtns = buttons(panel.root).filter((b) => b.label.includes("→"));
    expect(offerBtns.map((b) => b.label)).toEqual(["5 wood → 1 tools", "8 grain → 3 bread"]);
  });

  it("activating an offer button sends its CONTENT, not its position (brief 97/21)", () => {
    let traded: { give: string; giveQty: number; receive: string; receiveQty: number } | undefined;
    const panel = createInspectPanel({
      close: () => {},
      upgrade: () => {},
      trade: (o) => {
        traded = o;
      },
      follow: () => {},
    });
    panel.refresh(baseState({ type: "tradingpost", traderPresent: true, traderOffers: offers }));
    const offerBtns = buttons(panel.root).filter((b) => b.label.includes("→"));
    offerBtns[1]?.onActivate?.();
    expect(traded).toEqual({ give: "grain", giveQty: 8, receive: "bread", receiveQty: 3 });
  });

  it("activating an offer button reads the CURRENT offer at click time, not the one bound when the button was created (re-roll race)", () => {
    const traded: { give: string; giveQty: number; receive: string; receiveQty: number }[] = [];
    const panel = createInspectPanel({
      close: () => {},
      upgrade: () => {},
      trade: (o) => {
        traded.push(o);
      },
      follow: () => {},
    });
    panel.refresh(baseState({ type: "tradingpost", traderPresent: true, traderOffers: offers }));
    const rerolled: BarterOffer[] = [{ give: "stone", giveQty: 4, receive: "planks", receiveQty: 2 }];
    panel.refresh(baseState({ type: "tradingpost", traderPresent: true, traderOffers: rerolled }));
    const offerBtns = buttons(panel.root).filter((b) => b.label.includes("→"));
    offerBtns[0]?.onActivate?.();
    expect(traded).toEqual([{ give: "stone", giveQty: 4, receive: "planks", receiveQty: 2 }]);
  });

  it("hides the trade section again once traderPresent flips back to false", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ type: "tradingpost", traderPresent: true, traderOffers: offers }));
    expect(buttons(panel.root).filter((b) => b.label.includes("→"))).toHaveLength(2);
    panel.refresh(baseState({ type: "tradingpost", traderPresent: false, traderOffers: offers }));
    expect(buttons(panel.root).filter((b) => b.label.includes("→"))).toHaveLength(0);
    expect(find(panel.root, "Trade:")).toBeUndefined();
  });

  it("reports content-changed when the trade section appears/disappears", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ type: "tradingpost", traderPresent: false, traderOffers: offers }));
    expect(panel.refresh(baseState({ type: "tradingpost", traderPresent: true, traderOffers: offers }))).toBe(true);
    expect(panel.refresh(baseState({ type: "tradingpost", traderPresent: true, traderOffers: offers }))).toBe(false);
  });
});

describe("createInspectPanel — close affordance", () => {
  it("exposes an ASCII close button wired to close()", () => {
    let closed = 0;
    const panel = createInspectPanel({
      close: () => {
        closed += 1;
      },
      upgrade: () => {},
      trade: () => {},
      follow: () => {},
    });
    const closeBtn = buttons(panel.root).find((b) => b.label === "X");
    expect(closeBtn).toBeDefined();
    closeBtn?.onActivate?.();
    expect(closed).toBe(1);
  });

  it("mounts the Upgrade button + cost label in the footer box (last child)", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    const footer = panel.root.children[panel.root.children.length - 1]!;
    expect(footer.kind).toBe("box");
    expect(footer.children.some((c) => c.kind === "button")).toBe(true);
    expect(footer.children.some((c) => c.kind === "label")).toBe(true);
  });
});

describe("createInspectPanel — upgrade footer (Chunk 3)", () => {
  it("shows the next-level cost for a level-1 building (L1→L2 = 4 planks, 4 stone)", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ level: 1 }));
    const cost = find(panel.root, "Cost:");
    expect(cost?.text).toBe("Cost: 4 planks, 4 stone");
    const upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).not.toBe("disabled");
  });

  it("disables the button and shows 'Max level' at level 3", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ level: 3 }));
    expect(find(panel.root, "Max level")).toBeDefined();
    expect(find(panel.root, "Cost:")).toBeUndefined();
    const upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).toBe("disabled");
  });

  it("disables the button and flags it when the cost is unaffordable", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ level: 1, stockpiles: { planks: 10, stone: 1 } }));
    const cost = find(panel.root, "Cost:");
    expect(cost?.text).toContain("can't afford");
    expect(cost?.color).toBe(EDG.red);
    const upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).toBe("disabled");
  });

  it("enables + activates the upgrade command path when affordable and below max", () => {
    let upgraded = 0;
    const panel = createInspectPanel({
      close: () => {},
      upgrade: () => {
        upgraded += 1;
      },
      trade: () => {},
      follow: () => {},
    });
    panel.refresh(baseState({ level: 2, stockpiles: { planks: 10, stone: 10, tools: 10 } }));
    expect(find(panel.root, "Cost:")?.text).toBe("Cost: 8 planks, 6 stone, 2 tools");
    const upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).not.toBe("disabled");
    upgradeBtn?.onActivate?.();
    expect(upgraded).toBe(1);
  });

  it("updates cost/affordability live as stockpiles change across frames", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ level: 1, stockpiles: { planks: 4, stone: 4 } }));
    let upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).not.toBe("disabled");
    panel.refresh(baseState({ level: 1, stockpiles: { planks: 0, stone: 0 } }));
    upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).toBe("disabled");
    expect(find(panel.root, "Cost:")?.text).toContain("can't afford");
  });
});

describe("createInspectPanel — upgrade tier gate (FIX 4)", () => {
  it("disables the button and shows 'Needs Village' when L1→L2 is tier-locked (Hamlet)", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ level: 1, peakTier: "Hamlet", stockpiles: { planks: 10, stone: 10 } }));
    const cost = find(panel.root, "Cost:");
    expect(cost?.text).toContain("Needs Village");
    expect(cost?.text).not.toContain("can't afford");
    expect(cost?.color).toBe(EDG.red);
    const upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).toBe("disabled");
  });

  it("disables the button and shows 'Needs Town' when L2→L3 is tier-locked (Village)", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ level: 2, peakTier: "Village", stockpiles: { planks: 10, stone: 10, tools: 10 } }));
    const cost = find(panel.root, "Cost:");
    expect(cost?.text).toContain("Needs Town");
    const upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).toBe("disabled");
  });

  it("enables the button at the right tier + affordable (L1→L2 at Village)", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ level: 1, peakTier: "Village", stockpiles: { planks: 10, stone: 10 } }));
    const cost = find(panel.root, "Cost:");
    expect(cost?.text).toBe("Cost: 4 planks, 4 stone");
    const upgradeBtn = buttons(panel.root).find((b) => b.label === "Upgrade");
    expect(upgradeBtn?.state).not.toBe("disabled");
  });

  it("max-level outranks the tier gate (shows 'Max level' at L3 even at Hamlet)", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    panel.refresh(baseState({ level: 3, peakTier: "Hamlet" }));
    expect(find(panel.root, "Max level")).toBeDefined();
    expect(find(panel.root, "Cost:")).toBeUndefined();
  });
});

describe("createInspectPanel — markOpened forces a layout pass (FIX 2)", () => {
  it("reports content-changed on the refresh after markOpened, even with identical state", () => {
    const panel = createInspectPanel({ close: () => {}, upgrade: () => {}, trade: () => {}, follow: () => {} });
    expect(panel.refresh(baseState())).toBe(true);
    expect(panel.refresh(baseState())).toBe(false);
    panel.markOpened();
    expect(panel.refresh(baseState())).toBe(true);
    expect(panel.refresh(baseState())).toBe(false);
  });
});

describe("selection — footprint hit-test + re-find by origin", () => {
  const buildings: BuildingSnapshot[] = [
    mkBuilding({ type: "bakery", x: 10, y: 12, w: 2, h: 2 }),
    mkBuilding({ type: "chapel", x: 20, y: 20, w: 1, h: 1 }),
  ];

  it("buildingAtTile returns the building whose footprint contains the tile", () => {
    expect(buildingAtTile(buildings, 10, 12)?.type).toBe("bakery");
    expect(buildingAtTile(buildings, 11, 13)?.type).toBe("bakery");
    expect(buildingAtTile(buildings, 20, 20)?.type).toBe("chapel");
  });

  it("buildingAtTile returns null for empty ground (incl. just outside a footprint)", () => {
    expect(buildingAtTile(buildings, 12, 12)).toBeNull();
    expect(buildingAtTile(buildings, 0, 0)).toBeNull();
  });

  it("findSelected re-finds the live snapshot by footprint origin", () => {
    const sel = { x: 10, y: 12 };
    expect(findSelected(buildings, sel)?.type).toBe("bakery");
    expect(findSelected([buildings[1]!], sel)).toBeNull();
  });
});

describe("villagersInside — who is at work in a building", () => {
  const farm = mkBuilding({ type: "farm", x: 10, y: 12, w: 3, h: 3 });
  const vil = (id: number, x: number, y: number, fsm: string): VillagerSnapshot => ({
    id,
    x,
    y,
    fsm,
    carryGood: null,
    job: "farmer",
    mood: 50,
  });

  it("lists villagers at work on the footprint, in id order", () => {
    const inside = villagersInside(farm, [vil(9, 11, 13, "work"), vil(4, 11, 13, "work"), vil(6, 12, 14, "work")]);
    expect(inside.map((v) => v.id)).toEqual([4, 6, 9]);
  });

  it("leaves out a villager walking across the footprint", () => {
    expect(villagersInside(farm, [vil(1, 11, 13, "walkToWork"), vil(2, 11, 13, "haulToStore")])).toEqual([]);
  });

  it("leaves out a villager at work in another building", () => {
    expect(villagersInside(farm, [vil(1, 20, 20, "work"), vil(2, 13, 13, "work"), vil(3, 9, 12, "work")])).toEqual([]);
  });
});

describe("createInspectPanel — villagers inside (brief 69)", () => {
  const noop = { close: () => {}, upgrade: () => {}, trade: () => {} };
  const followButtons = (root: UINode): ButtonNode[] => buttons(root).filter((b) => b.label.startsWith("Follow"));

  it("shows one Follow villager button per villager inside, in order, under Inside now:", () => {
    const panel = createInspectPanel({ ...noop, follow: () => {} });
    panel.refresh(baseState({ type: "farm", villagersInside: [4, 12] }));
    expect(followButtons(panel.root).map((b) => b.label)).toEqual(["Follow villager #4", "Follow villager #12"]);
    expect(find(panel.root, "Inside now:")).toBeDefined();
  });

  it("sits right under the details box and above the trade box", () => {
    const panel = createInspectPanel({ ...noop, follow: () => {} });
    panel.refresh(baseState({ type: "tradingpost", traderPresent: true, traderOffers: [], villagersInside: [3] }));
    const kids = panel.root.children;
    const heading = kids.findIndex((c) => c.children.some((n) => n.kind === "label" && n.text === "Inside now:"));
    const workers = kids.findIndex((c) => c.children.some((n) => n.kind === "label" && n.text.startsWith("Workers:")));
    expect(heading).toBe(workers + 1);
  });

  it("is hidden with nobody inside", () => {
    const panel = createInspectPanel({ ...noop, follow: () => {} });
    panel.refresh(baseState({ type: "farm", villagersInside: [] }));
    expect(find(panel.root, "Inside now:")).toBeUndefined();
    expect(followButtons(panel.root)).toHaveLength(0);
  });

  it("activating a button follows that villager's id", () => {
    const followed: number[] = [];
    const panel = createInspectPanel({ ...noop, follow: (id) => followed.push(id) });
    panel.refresh(baseState({ type: "farm", villagersInside: [4, 12] }));
    followButtons(panel.root)[1]?.onActivate?.();
    expect(followed).toEqual([12]);
  });

  it("a button reads the current list at press time: after the list shrinks it follows the new first", () => {
    const followed: number[] = [];
    const panel = createInspectPanel({ ...noop, follow: (id) => followed.push(id) });
    panel.refresh(baseState({ type: "farm", villagersInside: [4, 12] }));
    const first = followButtons(panel.root)[0]!;
    panel.refresh(baseState({ type: "farm", villagersInside: [12] }));
    first.onActivate?.();
    expect(followed).toEqual([12]);
  });

  it("reports changed when the list changes, and not when it repeats", () => {
    const panel = createInspectPanel({ ...noop, follow: () => {} });
    panel.refresh(baseState({ type: "farm", villagersInside: [] }));
    expect(panel.refresh(baseState({ type: "farm", villagersInside: [4] }))).toBe(true);
    expect(panel.refresh(baseState({ type: "farm", villagersInside: [4] }))).toBe(false);
    expect(panel.refresh(baseState({ type: "farm", villagersInside: [5] }))).toBe(true);
    expect(panel.refresh(baseState({ type: "farm", villagersInside: [] }))).toBe(true);
  });

  it("the pool covers the largest worker-slot count in the production table", () => {
    const panel = createInspectPanel({ ...noop, follow: () => {} });
    const slots = maxWorkerSlots();
    expect(slots).toBeGreaterThanOrEqual(4);
    panel.refresh(baseState({ type: "farm", villagersInside: Array.from({ length: slots }, (_, i) => i + 1) }));
    expect(followButtons(panel.root)).toHaveLength(slots);
  });
});
