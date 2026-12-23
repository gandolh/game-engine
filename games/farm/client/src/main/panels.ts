import { DebugOverlay } from "@engine/core";
import { createPanelPrefs, safeLocalStorage } from "@engine/ui";
import type { PanelPrefs, PanelPrefsConfig } from "@engine/ui";
import { createWorldClock } from "../ui/canvas/world-clock";
import type { WorldClock } from "../ui/canvas/world-clock";
import { createHotbar } from "../ui/canvas/hotbar";
import type { Hotbar } from "../ui/canvas/hotbar";
import { createTooltip } from "../ui/canvas/tooltip";
import type { Tooltip } from "../ui/canvas/tooltip";
import { createRightColumn } from "../ui/canvas/right-column";
import type { RightColumn } from "../ui/canvas/right-column";
import { createLeaderboard } from "../ui/canvas/leaderboard";
import type { Leaderboard } from "../ui/canvas/leaderboard";
import { createPlaybackControls } from "../ui/canvas/playback-controls";
import type { PlaybackControls, PlaybackActions } from "../ui/canvas/playback-controls";
import { createRelationshipMatrix } from "../ui/canvas/relationship-matrix";
import type { RelationshipMatrix } from "../ui/canvas/relationship-matrix";
import { createWealthGraph, createWealthToggle } from "../ui/canvas/wealth-graph";
import type { WealthGraph, WealthToggle } from "../ui/canvas/wealth-graph";
import { createGameOverPanel } from "../ui/canvas/game-over";
import type { GameOverPanel } from "../ui/canvas/game-over";
import { createInventory } from "../ui/canvas/inventory";
import type { Inventory } from "../ui/canvas/inventory";
import { createInspectPanel } from "../ui/canvas/inspect-panel";
import type { InspectPanel } from "../ui/canvas/inspect-panel";
import { createNoticeBoard, createStandingsPost } from "../ui/canvas/diegetic-hud";
import type { NoticeBoard, StandingsPost } from "../ui/canvas/diegetic-hud";
import type { UIHost, UIRootHandle } from "../ui/canvas/ui-host";
import type { PanelId } from "./panel-id";
import { PROFILE_ENABLED } from "./config";

const PANEL_IDS: readonly PanelId[] = ["observer", "slate", "events", "relations", "wealth", "column"];
const PANEL_STORAGE_KEY = "farm.ui.panels.v1";

export interface PanelActions {
  onSelectFarmer(id: number | null): void;
  playback: PlaybackActions;
  onShare(): void;
  onNewRun(): void;
  swapSlots(from: number, to: number): void;
  isOwner(): boolean;
}

export interface Panels {
  overlay: DebugOverlay;
  worldClock: WorldClock;
  clockRoot: UIRootHandle;
  hotbar: Hotbar;
  hotbarRoot: UIRootHandle;
  tooltip: Tooltip;
  tooltipRoot: UIRootHandle;
  rightColumn: RightColumn;
  rightColumnRoot: UIRootHandle;
  leaderboard: Leaderboard;
  leaderboardRoot: UIRootHandle;
  playback: PlaybackControls;
  playbackRoot: UIRootHandle;
  helpRoot: UIRootHandle;
  relationshipMatrix: RelationshipMatrix;
  wealthGraph: WealthGraph;
  wealthToggle: WealthToggle;
  panelPrefs: PanelPrefs<PanelId>;
  gameOverPanel: GameOverPanel;
  gameOverRoot: UIRootHandle;
  inventory: Inventory;
  inspectPanel: InspectPanel;
  inspectRoot: UIRootHandle;
  noticeBoard: NoticeBoard;
  noticeBoardRoot: UIRootHandle;
  standingsPost: StandingsPost;
  standingsPostRoot: UIRootHandle;
}

function mount(id: string): HTMLElement | null {
  return document.getElementById(id);
}

export function panelPrefsConfig(bench: boolean): PanelPrefsConfig<PanelId> {
  if (!bench) return { storageKey: PANEL_STORAGE_KEY, ids: PANEL_IDS, storage: safeLocalStorage() };
  const defaults: Partial<Record<PanelId, boolean>> = {};
  for (const id of PANEL_IDS) defaults[id] = true;
  return { storageKey: PANEL_STORAGE_KEY, ids: PANEL_IDS, storage: null, defaults };
}

function frameCounterShown(): boolean {
  return import.meta.env.DEV || PROFILE_ENABLED;
}

export function buildPanels(
  app: HTMLElement,
  host: UIHost,
  canvas: HTMLCanvasElement,
  actions: PanelActions,
  bench = false,
): Panels {
  const overlay = new DebugOverlay(app);
  overlay.setVisible(frameCounterShown());

  const panelPrefs = createPanelPrefs<PanelId>(panelPrefsConfig(bench));

  const worldClock = createWorldClock();
  const clockRoot = host.registerRoot({
    getRoot: () => worldClock.root,
    a11yMount: mount("ui-a11y-clock"),
    a11yLabel: "World clock",
  });

  const hotbar = createHotbar({
    canvas,
    swapSlots: actions.swapSlots,
    isOwner: actions.isOwner,
  });
  const hotbarRoot = host.registerRoot({
    getRoot: () => hotbar.root,
    a11yMount: mount("ui-a11y-hotbar"),
    a11yLabel: "Hotbar",
  });

  const tooltip = createTooltip();
  const tooltipRoot = host.registerRoot({ getRoot: () => (tooltip.isVisible() ? tooltip.root : null) });

  const relationshipMatrix = createRelationshipMatrix(panelPrefs);
  const wealthGraph = createWealthGraph();
  const wealthToggle = createWealthToggle(panelPrefs);

  const rightColumn = createRightColumn({ onSelectFarmer: actions.onSelectFarmer }, panelPrefs, {
    relationshipMatrix,
    wealthToggle,
    wealthGraph,
  });
  const rightColumnRoot = host.registerRoot({
    getRoot: () => rightColumn.root,
    a11yMount: mount("ui-a11y-right"),
    a11yLabel: "Observer panels",
  });

  const leaderboard = createLeaderboard();
  let leaderboardOpen = false;
  const leaderboardRoot = host.registerRoot({
    getRoot: () => (leaderboardOpen ? leaderboard.root : null),
    a11yMount: mount("ui-a11y-leaderboard"),
    a11yLabel: "Standings",
  });
  (leaderboard as Leaderboard & { setOpen(v: boolean): void; isOpen(): boolean; toggle(): void }).setOpen = (
    v: boolean,
  ) => {
    leaderboardOpen = v;
  };
  (leaderboard as Leaderboard & { isOpen(): boolean }).isOpen = () => leaderboardOpen;
  (leaderboard as Leaderboard & { toggle(): void }).toggle = () => {
    leaderboardOpen = !leaderboardOpen;
  };

  const playback = createPlaybackControls(actions.playback);
  const playbackRoot = host.registerRoot({
    getRoot: () => playback.root,
    a11yMount: mount("ui-a11y-playback"),
    a11yLabel: "Playback controls",
  });
  const helpRoot = host.registerRoot({
    getRoot: () => playback.getHelpRoot(),
    a11yMount: mount("ui-a11y-help"),
    a11yLabel: "How to play",
  });

  const gameOverPanel = createGameOverPanel({ onShare: actions.onShare, onNewRun: actions.onNewRun });
  let gameOverOpen = false;
  const gameOverRoot = host.registerRoot({
    getRoot: () => (gameOverOpen ? gameOverPanel.root : null),
    a11yMount: mount("ui-a11y-gameover"),
    a11yLabel: "Final standings",
  });
  (gameOverPanel as GameOverPanel & { setOpen(v: boolean): void; isOpen(): boolean }).setOpen = (v: boolean) => {
    gameOverOpen = v;
  };
  (gameOverPanel as GameOverPanel & { isOpen(): boolean }).isOpen = () => gameOverOpen;

  const inventory = createInventory({
    canvas,
    host,
    a11yMount: mount("ui-a11y-inventory"),
    swapSlots: actions.swapSlots,
    isOwner: actions.isOwner,
  });

  const inspectPanel = createInspectPanel();
  let inspectVisible = false;
  const inspectRoot = host.registerRoot({
    getRoot: () => (inspectVisible ? inspectPanel.root : null),
    a11yMount: mount("ui-a11y-inspect"),
    a11yLabel: "Followed farmer",
  });
  (inspectPanel as InspectPanel & { setVisible(v: boolean): void }).setVisible = (v: boolean) => {
    inspectVisible = v;
  };

  const noticeBoard = createNoticeBoard();
  const noticeBoardRoot = host.registerRoot({
    getRoot: () => noticeBoard.root,
    a11yMount: mount("ui-a11y-notice"),
    a11yLabel: "Notice board",
  });
  const standingsPost = createStandingsPost();
  const standingsPostRoot = host.registerRoot({
    getRoot: () => standingsPost.root,
    a11yMount: mount("ui-a11y-standings"),
    a11yLabel: "Standings post",
  });

  return {
    overlay,
    worldClock,
    clockRoot,
    hotbar,
    hotbarRoot,
    tooltip,
    tooltipRoot,
    rightColumn,
    rightColumnRoot,
    leaderboard,
    leaderboardRoot,
    playback,
    playbackRoot,
    helpRoot,
    relationshipMatrix,
    wealthGraph,
    wealthToggle,
    panelPrefs,
    gameOverPanel,
    gameOverRoot,
    inventory,
    inspectPanel,
    inspectRoot,
    noticeBoard,
    noticeBoardRoot,
    standingsPost,
    standingsPostRoot,
  };
}
