import { EDG } from "@engine/core";
import { box, button, label, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode, LabelNode } from "@engine/ui";
import type { FarmerFsmState } from "@farm/sim-core/components/farmer";
import { personalityColor } from "../colors";

const KEY_BINDINGS: ReadonlyArray<readonly [string, string]> = [
  ["WASD / Arrows", "Walk Pip one tile"],
  ["Right click", "Use the selected hotbar tool on a tile next to you"],
  ["E", "Open or close your bag"],
  ["Tab", "Show/hide standings"],
  ["J", "Show/hide the notice board and standings post"],
  ["M", "Mute / unmute sound"],
  ["Space", "Recenter the camera on yourself"],
  ["1-8", "Select a hotbar slot"],
  ["P", "Pause / resume"],
  [".", "Step one tick (while paused)"],
  ["H", "Skip to next highlight (next high-drama event)"],
  ["Drag", "Pan the camera"],
  ["Scroll", "Zoom in / out"],
  ["R", "Show/hide relationships"],
  ["F", "Show/hide farmers panel"],
  ["O", "Show/hide shop slate"],
  ["T", "Show/hide activity feed"],
  ["G", "Show/hide wealth graph"],
];

const TOOL_HELP: ReadonlyArray<readonly [string, string]> = [
  ["Can", "Water a planted, un-watered plot"],
  ["Hoe", "Till bare ground into soil"],
  ["Axe", "Chop a tree for wood"],
  ["Pickaxe", "Mine a stone for ore"],
  ["Rod", "Fish from a fishing isle by casting into adjacent water"],
  ["Radish", "Plant radish seeds on your tilled plot"],
  ["Wheat", "Plant wheat seeds on your tilled plot"],
  ["Pumpkin", "Plant pumpkin seeds on your tilled plot"],
];

const PERSONALITY_HELP: ReadonlyArray<readonly [string, string]> = [
  ["conservative", "Plays it safe: waters every plot early, expands slowly, plants the cheapest in-season crop."],
  ["aggressive", "Chases profit: over-plants, expands fast, plants the priciest in-season crop, takes risks."],
  ["hoarder", "Accumulates: waters religiously, buys cheap offers, wins and keeps the golden bean."],
  ["opportunist", "Reads the market: plants by weather and season, posts at fair price or dumps by supply."],
];

const FSM_HELP: ReadonlyArray<readonly [FarmerFsmState, string]> = [
  ["WAIT_DAY", "Waiting at the start of the day for work to begin"],
  ["PERCEIVE", "Sensing the world: crops, prices, weather, neighbours"],
  ["DELIBERATE", "Choosing what to do next (its personality picks intentions)"],
  ["ACT", "Carrying out the chosen task"],
  ["FINISH_DAY", "Wrapping up the day's work"],
  ["SLEEP", "Resting at home for the night"],
];

const SPEEDS = [1, 2, 4] as const;

// The keys on the left and the rest on the right, so every row shows in the smallest window the games support.
const HELP_COLUMN_GAP = 24;
const KEY_DESC_WIDTH = 440;
const TERM_DESC_WIDTH = 560;

export interface PlaybackState {
  paused: boolean;
  speed: number;
}

export interface PlaybackActions {
  togglePause(): void;
  setSpeed(n: number): void;
  step(): void;
  skipToHighlight(): void;
}

export interface PlaybackControls {
  readonly root: ContainerNode;
  getHelpRoot(): ContainerNode | null;
  isHelpOpen(): boolean;
  openHelp(): void;
  closeHelp(): void;
  toggleHelp(): void;
  refresh(state: PlaybackState): boolean;
}

function sectionTitle(text: string): LabelNode {
  return label(text, { color: EDG.silver });
}

function helpRow(leftText: string, leftColor: string, desc: string, descWidth: number): ContainerNode {
  return box({ direction: "row", gap: 12, align: "start", padding: 0 }, [
    label(leftText, { color: leftColor }),
    label(desc, { color: EDG.cream, maxWidth: descWidth }),
  ]);
}

function helpSection(title: string, rows: ContainerNode[]): ContainerNode[] {
  return [box({ direction: "column", padding: 0 }, [sectionTitle(title)]), ...rows];
}

function buildHelpModal(onClose: () => void): ContainerNode {
  const closeBtn = button("Close", { onActivate: () => onClose() });
  const header = box({ direction: "row", gap: 16, align: "center" }, [
    label("How to play", { color: EDG.gold }),
    closeBtn,
  ]);

  const keys = helpSection(
    "Controls",
    KEY_BINDINGS.map(([name, desc]) => helpRow(name, EDG.gold, desc, KEY_DESC_WIDTH)),
  );
  const terms = [
    ...helpSection(
      "Tools (select 1-8, use with a right click)",
      TOOL_HELP.map(([name, effect]) => helpRow(name, EDG.gold, effect, TERM_DESC_WIDTH)),
    ),
    ...helpSection(
      "Personalities",
      PERSONALITY_HELP.map(([kind, gloss]) => helpRow(kind, personalityColor(kind), gloss, TERM_DESC_WIDTH)),
    ),
    ...helpSection(
      "Farmer states (FSM)",
      FSM_HELP.map(([state, gloss]) => helpRow(state, EDG.gold, gloss, TERM_DESC_WIDTH)),
    ),
  ];

  const columns = box({ direction: "row", gap: HELP_COLUMN_GAP, align: "start", padding: 0 }, [
    box({ direction: "column", gap: 8, padding: 0 }, keys),
    box({ direction: "column", gap: 8, padding: 0 }, terms),
  ]);

  return panel({ direction: "column", gap: 8, padding: 16, align: "stretch" }, [header, columns]);
}

function setPauseLabel(btn: ButtonNode, paused: boolean): boolean {
  const text = paused ? "Resume" : "Pause";
  if (btn.label === text) return false;
  btn.label = text;
  return true;
}

function setSpeedActive(btn: ButtonNode, isActive: boolean): void {
  if (isActive) {
    if (btn.state === "normal") btn.state = "active";
  } else {
    if (btn.state === "active") btn.state = "normal";
  }
}

export function createPlaybackControls(actions: PlaybackActions): PlaybackControls {
  let helpOpen = false;

  const helpModal = buildHelpModal(() => {
    helpOpen = false;
  });

  const pauseBtn = button("Pause", { onActivate: () => actions.togglePause() });
  const stepBtn = button("Step", { onActivate: () => actions.step() });
  const skipBtn = button("Skip", { onActivate: () => actions.skipToHighlight() });
  const helpBtn = button("?", {
    onActivate: () => {
      helpOpen = !helpOpen;
    },
  });

  const speedButtons = new Map<number, ButtonNode>();
  const speedRow: ButtonNode[] = SPEEDS.map((mult) => {
    const b = button(`${mult}x`, { onActivate: () => actions.setSpeed(mult) });
    speedButtons.set(mult, b);
    return b;
  });

  const root = panel({ direction: "row", gap: 6, align: "center" }, [
    helpBtn,
    pauseBtn,
    stepBtn,
    skipBtn,
    box({ direction: "row", gap: 6, align: "center" }, speedRow),
  ]);

  let changed = false;
  let firstRefresh = true;

  function refresh(state: PlaybackState): boolean {
    changed = false;

    if (setPauseLabel(pauseBtn, state.paused)) changed = true;
    stepBtn.state = state.paused ? "normal" : "disabled";

    for (const [mult, btn] of speedButtons) setSpeedActive(btn, mult === state.speed);

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return {
    root,
    getHelpRoot: () => (helpOpen ? helpModal : null),
    isHelpOpen: () => helpOpen,
    openHelp: () => {
      helpOpen = true;
    },
    closeHelp: () => {
      helpOpen = false;
    },
    toggleHelp: () => {
      helpOpen = !helpOpen;
    },
    refresh,
  };
}
