import { box, panel, button, label } from "@engine/ui";
import type { ButtonNode, ContainerNode, LabelNode, UINode } from "@engine/ui";
import { TIER_LOCK, tierAtLeast, buildCost } from "@citadel/sim-core";
import type { SettlementTier } from "@citadel/sim-core";
import { BUILD_ICON_RAMP } from "./citadel-theme";

export type BuildTool = "road" | "wall" | "demolish" | "upgrade" | "none";

type Item =
  | { readonly kind: "build"; readonly label: string; readonly type: string }
  | { readonly kind: "tool"; readonly label: string; readonly tool: BuildTool };

const buildItem = (label: string, type: string): Item => ({ kind: "build", label, type });
const toolItem = (label: string, tool: BuildTool): Item => ({ kind: "tool", label, tool });

function iconNameFor(item: Item): string {
  if (isBuild(item)) return item.type;
  return item.tool === "none" ? "cancel" : item.tool;
}

const GROUPS: ReadonlyArray<{ readonly label: string; readonly items: ReadonlyArray<Item> }> = [
  {
    label: "Housing",
    items: [buildItem("House", "house"), buildItem("Store", "storehouse"), buildItem("Well", "well")],
  },
  {
    label: "Food",
    items: [
      buildItem("Farm", "farm"),
      buildItem("Mill", "mill"),
      buildItem("Bakery", "bakery"),
      buildItem("Wood", "woodcutter"),
    ],
  },
  {
    label: "Refine",
    items: [
      buildItem("Saw", "sawmill"),
      buildItem("Quarry", "quarry"),
      buildItem("Mine", "mine"),
      buildItem("Smith", "smith"),
    ],
  },
  {
    label: "Service",
    items: [
      buildItem("Hall", "town-hall"),
      buildItem("Chapel", "chapel"),
      buildItem("Market", "market"),
      buildItem("Watch", "watchpost"),
      buildItem("Trade", "tradingpost"),
      buildItem("Healer", "healer"),
      buildItem("Square", "public-square"),
    ],
  },
  {
    label: "Defense",
    items: [
      toolItem("Wall", "wall"),
      buildItem("Gate", "gate"),
      buildItem("Tower", "tower"),
      buildItem("Garrison", "garrison"),
      buildItem("Keep", "keep"),
    ],
  },
  {
    label: "Tools",
    items: [
      toolItem("Road", "road"),
      toolItem("Upgrade", "upgrade"),
      toolItem("Demolish", "demolish"),
      toolItem("Cancel", "none"),
    ],
  },
];

export interface BuildBarState {
  readonly mode: "none" | "place" | "demolish" | "road" | "wall" | "upgrade";
  readonly selectedType: string;
  readonly peakTier: SettlementTier;
  readonly chargeBuildCost: boolean;
  readonly stockpiles: Readonly<Record<string, number>>;
}

export interface BuildBarActions {
  selectBuild(type: string): void;
  setTool(tool: BuildTool): void;
}

interface BoundButton {
  readonly item: Item;
  readonly node: ButtonNode;
}

export interface BuildBar {
  readonly root: ContainerNode;
  refresh(state: BuildBarState): boolean;
  hoverInfoFor(node: UINode | null): string;
}

const isBuild = (i: Item): i is Extract<Item, { kind: "build" }> => i.kind === "build";

function costText(type: string): string {
  return Object.entries(buildCost(type))
    .map(([g, q]) => `${q} ${g}`)
    .join(", ");
}

function canAfford(type: string, stock: Readonly<Record<string, number>>): boolean {
  for (const [g, q] of Object.entries(buildCost(type))) {
    if ((stock[g] ?? 0) < (q ?? 0)) return false;
  }
  return true;
}

const ICONS_PER_ROW = 4;

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function createBuildBar(actions: BuildBarActions): BuildBar {
  const bound: BoundButton[] = [];
  const byNodeId = new Map<number, BoundButton>();

  const groupColumns: ContainerNode[] = GROUPS.map((g) => {
    const heading: LabelNode = label(g.label, { muted: true });
    const buttons: ButtonNode[] = g.items.map((item) => {
      const node = button(item.label, {
        icon: { name: iconNameFor(item), ramp: BUILD_ICON_RAMP },
        onActivate: () => {
          if (isBuild(item)) actions.selectBuild(item.type);
          else actions.setTool(item.tool);
        },
      });
      const b: BoundButton = { item, node };
      bound.push(b);
      byNodeId.set(node.id, b);
      return node;
    });
    const rows = chunk(buttons, ICONS_PER_ROW).map((row) => box({ direction: "row", gap: 3, align: "center" }, row));
    return box({ direction: "column", gap: 3, align: "start" }, [heading, ...rows]);
  });

  const root = panel({ direction: "row", gap: 10, align: "start" }, groupColumns);

  function refresh(state: BuildBarState): boolean {
    let changed = false;
    for (const b of bound) {
      const selected = isBuild(b.item)
        ? state.mode === "place" && state.selectedType === b.item.type
        : state.mode === b.item.tool || (b.item.tool === "none" && state.mode === "none");
      const disabled = isBuild(b.item) && isDisabled(b.item.type, state);
      if (applyButtonState(b.node, { selected, disabled })) changed = true;
    }
    return changed;
  }

  function hoverInfoFor(node: UINode | null): string {
    if (node === null) return "";
    const b = byNodeId.get(node.id);
    if (b === undefined) return "";
    if (!isBuild(b.item)) return TOOL_HINTS[b.item.tool];
    const type = b.item.type;
    const req = TIER_LOCK[type];
    const cost = costText(type);
    if (req !== undefined) return `${b.item.label}: requires ${req}${cost !== "" ? ` · ${cost}` : ""}`;
    if (cost === "") return b.item.label;
    return `${b.item.label}: ${cost}`;
  }

  return { root, refresh, hoverInfoFor };
}

const TOOL_HINTS: Record<BuildTool, string> = {
  road: "Road: drag to connect buildings",
  wall: "Wall: drag to fortify",
  demolish: "Demolish: click a building to remove it",
  upgrade: "Upgrade: click a building to level it up",
  none: "Cancel: leave placement mode",
};

function isDisabled(type: string, state: BuildBarState): boolean {
  const req = TIER_LOCK[type];
  if (req !== undefined && !tierAtLeast(state.peakTier, req)) return true;
  if (state.chargeBuildCost && !canAfford(type, state.stockpiles)) return true;
  return false;
}

function applyButtonState(btn: ButtonNode, s: { selected: boolean; disabled: boolean }): boolean {
  const before = btn.state;
  if (s.disabled) {
    btn.state = "disabled";
  } else {
    if (btn.state === "disabled") btn.state = "normal";
    if (s.selected) {
      if (btn.state === "normal") btn.state = "active";
    } else if (btn.state === "active") {
      btn.state = "normal";
    }
  }
  return btn.state !== before;
}
