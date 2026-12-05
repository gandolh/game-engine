import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { GOOD_ICON_RAMPS } from "./citadel-theme";
import type { GoodType } from "@citadel/sim-core";
import { box, button, icon, label, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode, LabelNode } from "@engine/ui";

const TIER_COLORS: Record<string, string> = {
  Hamlet: EDG.steel,
  Village: EDG.green,
  Town: EDG.cyan,
  Citadel: EDG.yellow,
  "Fortress-City": EDG.red,
};

const GOODS: ReadonlyArray<{ good: GoodType; name: string; color: string }> = [
  { good: "grain", name: "Grain", color: EDG.gold },
  { good: "flour", name: "Flour", color: EDG.cream },
  { good: "bread", name: "Bread", color: EDG.tan },
  { good: "wood", name: "Wood", color: EDG.wood },
  { good: "planks", name: "Planks", color: EDG.clay },
  { good: "stone", name: "Stone", color: EDG.steel },
  { good: "tools", name: "Tools", color: EDG.silver },
];

function happinessColor(happiness: number): string {
  return happiness >= 60 ? EDG.cyan : happiness >= 40 ? EDG.yellow : EDG.red;
}

export interface ResourceHudState {
  tier: string;
  day: number;
  season: string;
  population: number;
  popCap: number;
  stockpiles: Readonly<Record<string, number>>;
  foodSurplus: number;
  happiness: number;
  paused: boolean;
  speed: number;
  isHost: boolean;
}

export interface ResourceHudActions {
  togglePause(): void;
  setSpeed(n: number): void;
}

export interface ResourceHud {
  readonly root: ContainerNode;
  refresh(state: ResourceHudState): boolean;
}

export function createResourceHud(actions: ResourceHudActions): ResourceHud {
  const tierLbl = label("Hamlet", { color: TIER_COLORS["Hamlet"] ?? EDG.silver });
  const dayLbl = label("Day 1 (spring)");
  const popLbl = label("Villagers 0/0");
  const happyLbl = label("Happy: 40", { color: happinessColor(40) });

  const goodChips = GOODS.map((g) => {
    const textNode = label(`${g.name} 0`, { color: g.color });
    const chip = box({ direction: "row", gap: 3, align: "center" }, [icon(g.good, GOOD_ICON_RAMPS[g.good]), textNode]);
    return { good: g.good, name: g.name, isBread: g.good === "bread", node: textNode, chip };
  });

  const pauseBtn = button("Pause", { onActivate: () => actions.togglePause() });
  const speed1Btn = button("1x", { onActivate: () => actions.setSpeed(1) });
  const speed2Btn = button("2x", { onActivate: () => actions.setSpeed(2) });
  const speed4Btn = button("4x", { onActivate: () => actions.setSpeed(4) });

  const readout = box({ direction: "row", gap: 10, align: "center" }, [
    label("Settlement"),
    tierLbl,
    dayLbl,
    popLbl,
    happyLbl,
  ]);

  const resources = box({ direction: "row", gap: 10, align: "center" }, [
    label("Goods"),
    ...goodChips.map((c) => c.chip),
  ]);

  const controls = box({ direction: "row", gap: 6, align: "center" }, [pauseBtn, speed1Btn, speed2Btn, speed4Btn]);

  const statusRow = box({ direction: "row", gap: 16, align: "center" }, [readout, controls]);
  const root = panel({ direction: "column", gap: 6, align: "start" }, [statusRow, resources]);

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

  function refresh(state: ResourceHudState): boolean {
    changed = false;

    setText(tierLbl, state.tier);
    setColor(tierLbl, TIER_COLORS[state.tier] ?? EDG.silver);
    setText(dayLbl, `Day ${state.day} (${state.season})`);
    setText(popLbl, `Villagers ${state.population}/${state.popCap}`);
    setText(happyLbl, `Happy: ${state.happiness}`);
    setColor(happyLbl, happinessColor(state.happiness));

    const sign = state.foodSurplus >= 0 ? "+" : "";
    for (const chip of goodChips) {
      const count = state.stockpiles[chip.good] ?? 0;
      setText(
        chip.node,
        chip.isBread ? `${chip.name} ${count} (${sign}${state.foodSurplus})` : `${chip.name} ${count}`,
      );
    }

    if (setPauseLabel(pauseBtn, state.paused)) changed = true;

    if (!state.isHost) {
      if (setDisabled(pauseBtn, true)) changed = true;
      if (setDisabled(speed1Btn, true)) changed = true;
      if (setDisabled(speed2Btn, true)) changed = true;
      if (setDisabled(speed4Btn, true)) changed = true;
    } else {
      if (setDisabled(pauseBtn, false)) changed = true;
      if (setDisabled(speed1Btn, false)) changed = true;
      if (setDisabled(speed2Btn, false)) changed = true;
      if (setDisabled(speed4Btn, false)) changed = true;
      setSpeedActive(speed1Btn, state.speed === 1);
      setSpeedActive(speed2Btn, state.speed === 2);
      setSpeedActive(speed4Btn, state.speed === 4);
    }

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}

function setPauseLabel(btn: ButtonNode, paused: boolean): boolean {
  const label = paused ? "Resume" : "Pause";
  if (btn.label === label) return false;
  btn.label = label;
  return true;
}

function setSpeedActive(btn: ButtonNode, isActive: boolean): void {
  if (isActive) {
    if (btn.state === "normal") btn.state = "active";
  } else {
    if (btn.state === "active") btn.state = "normal";
  }
}

function setDisabled(btn: ButtonNode, disabled: boolean): boolean {
  if (disabled) {
    if (btn.state === "disabled") return false;
    btn.state = "disabled";
    return true;
  }
  if (btn.state === "disabled") {
    btn.state = "normal";
    return true;
  }
  return false;
}
