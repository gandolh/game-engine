import type { Camera2D } from "@engine/core";
import { computeLayout, renderTree } from "@engine/ui";
import type { UISurface } from "@engine/ui";
import type { SnapshotSprite, RenderSnapshot } from "@farm/sim-core/snapshot";
import type { SimClient } from "../net/sim-client";
import type { Panels } from "./panels";
import type { Leaderboard } from "../ui/canvas/leaderboard";
import type { GameOverPanel } from "../ui/canvas/game-over";
import type { InspectPanel } from "../ui/canvas/inspect-panel";
import type { PipFarmMarker } from "./pip-farm-marker";
import { hoveredSprite } from "./tooltip";
import { TOOLTIP_CURSOR_OFFSET } from "../ui/canvas/tooltip";
import { playbackState } from "./playback";
import { renderWorldAnchoredCards } from "./render-world-anchored-cards";

export interface LayoutCache {
  rightColumnWidth: number;
  hotbarCanvasSize: string;
}

export function createLayoutCache(): LayoutCache {
  return { rightColumnWidth: -1, hotbarCanvasSize: "" };
}

export interface UiPanelsContext {
  surface: UISurface;
  canvas: HTMLCanvasElement;
  camera: Camera2D | null;
  zoom: number;
  nowMs: number;
  ticksPerDay: number;
  seed: number;
  mousePos: { x: number; y: number };
  interpolatedSprites: SnapshotSprite[];
  focusedFarmerId: number | null;
  farmerPositions: ReadonlyMap<number, { x: number; y: number }>;
  hudSummoned: boolean;
  client: SimClient;
  snap: RenderSnapshot | null;
  getShareStatus: () => string;
  applyToolCursor: () => void;
  layoutCache: LayoutCache;
  leaderboardCtl: Leaderboard & { setOpen(v: boolean): void; isOpen(): boolean; toggle(): void };
  gameOverCtl: GameOverPanel & { setOpen(v: boolean): void; isOpen(): boolean };
  inspectCtl: InspectPanel & { setVisible(v: boolean): void };
  pipMarker: PipFarmMarker;
}

function renderWorldClockPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas, client, ticksPerDay } = ctx;
  const { worldClock, clockRoot } = panels;
  if (worldClock.refresh({ tick: client.tick, ticksPerDay, day: client.day })) {
    computeLayout(worldClock.root, 0, 0);
    const cx = Math.max(0, (canvas.clientWidth - worldClock.root.rect.width) / 2);
    computeLayout(worldClock.root, cx, 0);
    clockRoot.mirror?.update(worldClock.root);
  }
  renderTree(surface, worldClock.root);
}

function renderRightColumnPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas, client, layoutCache } = ctx;
  const { rightColumn, rightColumnRoot } = panels;
  const obs = client.observer;
  if (obs !== null) {
    const rcChanged = rightColumn.refresh({
      observer: obs,
      slate: client.slate,
      events: client.events,
      relationships: client.relationships,
      wealthSeries: client.wealthSeries,
    });
    if (rcChanged || layoutCache.rightColumnWidth !== canvas.clientWidth) {
      computeLayout(rightColumn.root, 0, 0);
      layoutCache.rightColumnWidth = canvas.clientWidth;
      const rx = Math.max(0, canvas.clientWidth - rightColumn.root.rect.width - 8);
      computeLayout(rightColumn.root, rx, 40);
      rightColumnRoot.mirror?.update(rightColumn.root);
    }
    renderTree(surface, rightColumn.root);
  }
}

function renderHotbarPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas, client, layoutCache, applyToolCursor } = ctx;
  const { hotbar, hotbarRoot } = panels;
  if (hotbar.refresh(client.playerHotbar)) {
    computeLayout(hotbar.root, 0, 0);
    const hx = Math.max(0, (canvas.clientWidth - hotbar.root.rect.width) / 2);
    const hy = Math.max(0, canvas.clientHeight - hotbar.root.rect.height - 8);
    computeLayout(hotbar.root, hx, hy);
    hotbarRoot.mirror?.update(hotbar.root);
  } else if (layoutCache.hotbarCanvasSize !== `${canvas.clientWidth}x${canvas.clientHeight}`) {
    computeLayout(hotbar.root, 0, 0);
    const hx = Math.max(0, (canvas.clientWidth - hotbar.root.rect.width) / 2);
    const hy = Math.max(0, canvas.clientHeight - hotbar.root.rect.height - 8);
    computeLayout(hotbar.root, hx, hy);
    layoutCache.hotbarCanvasSize = `${canvas.clientWidth}x${canvas.clientHeight}`;
  }
  renderTree(surface, hotbar.root);
  applyToolCursor();
}

function renderPlaybackPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas, client } = ctx;
  const { playback, playbackRoot } = panels;
  if (!client.owner) return;
  if (playback.refresh({ paused: playbackState.paused, speed: playbackState.speed })) {
    computeLayout(playback.root, 0, 0);
    const px = Math.max(0, canvas.clientWidth - playback.root.rect.width - 8);
    const py = Math.max(0, canvas.clientHeight - playback.root.rect.height - 8);
    computeLayout(playback.root, px, py);
    playbackRoot.mirror?.update(playback.root);
  }
  renderTree(surface, playback.root);
}

function renderLeaderboardPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas, client, leaderboardCtl } = ctx;
  const { leaderboard, leaderboardRoot } = panels;
  if (!leaderboardCtl.isOpen()) return;
  if (leaderboard.refresh(client.leaderboard)) {
    computeLayout(leaderboard.root, 0, 0);
    const lx = Math.max(0, (canvas.clientWidth - leaderboard.root.rect.width) / 2);
    const ly = Math.max(0, (canvas.clientHeight - leaderboard.root.rect.height) / 2);
    computeLayout(leaderboard.root, lx, ly);
    leaderboardRoot.mirror?.update(leaderboard.root);
  }
  renderTree(surface, leaderboard.root);
}

function renderInventoryPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas, client } = ctx;
  const { inventory } = panels;
  const invRoot = inventory.getRoot();
  if (invRoot === null) return;
  if (inventory.refresh(client.playerInventory)) {
    computeLayout(invRoot, 0, 0);
    const ix = Math.max(0, (canvas.clientWidth - invRoot.rect.width) / 2);
    const iy = Math.max(0, (canvas.clientHeight - invRoot.rect.height) / 2);
    computeLayout(invRoot, ix, iy);
    inventory.rootHandle.mirror?.update(invRoot);
  }
  renderTree(surface, invRoot);
}

function renderHoverTooltipPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas, camera, mousePos, interpolatedSprites } = ctx;
  const { tooltip } = panels;
  const hovered = hoveredSprite(canvas, interpolatedSprites, camera);
  tooltip.refresh({ label: hovered?.label ?? null, description: hovered?.description ?? null });
  if (tooltip.isVisible()) {
    computeLayout(tooltip.root, mousePos.x + TOOLTIP_CURSOR_OFFSET.dx, mousePos.y + TOOLTIP_CURSOR_OFFSET.dy);
    renderTree(surface, tooltip.root);
  }
}

function renderHelpModalPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas } = ctx;
  const { playback, helpRoot } = panels;
  const helpRootNode = playback.getHelpRoot();
  if (helpRootNode === null) return;
  computeLayout(helpRootNode, 0, 0);
  const hx = Math.max(0, (canvas.clientWidth - helpRootNode.rect.width) / 2);
  const hy = Math.max(0, (canvas.clientHeight - helpRootNode.rect.height) / 2);
  computeLayout(helpRootNode, hx, hy);
  helpRoot.mirror?.update(helpRootNode);
  renderTree(surface, helpRootNode);
}

function renderGameOverPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, canvas, client, seed, snap, getShareStatus, gameOverCtl } = ctx;
  const { gameOverPanel, gameOverRoot } = panels;
  if (!gameOverCtl.isOpen()) return;
  const final = client.finalSummary;
  if (final === null) return;
  if (
    gameOverPanel.refresh({
      rows: final,
      finalDay: snap?.day ?? 0,
      seed,
      recap: client.recap,
      shareStatus: getShareStatus(),
    })
  ) {
    computeLayout(gameOverPanel.root, 0, 0);
    const gx = Math.max(0, (canvas.clientWidth - gameOverPanel.root.rect.width) / 2);
    const gy = Math.max(0, (canvas.clientHeight - gameOverPanel.root.rect.height) / 2);
    computeLayout(gameOverPanel.root, gx, gy);
    gameOverRoot.mirror?.update(gameOverPanel.root);
  }
  renderTree(surface, gameOverPanel.root);
}

export function renderUiPanels(panels: Panels, ctx: UiPanelsContext): void {
  const surface = ctx.surface;
  surface.begin();

  renderWorldClockPanel(panels, ctx);
  renderRightColumnPanel(panels, ctx);
  renderHotbarPanel(panels, ctx);
  renderPlaybackPanel(panels, ctx);
  renderLeaderboardPanel(panels, ctx);
  renderInventoryPanel(panels, ctx);
  renderHoverTooltipPanel(panels, ctx);

  renderWorldAnchoredCards({
    surface,
    canvas: ctx.canvas,
    camera: ctx.camera,
    zoom: ctx.zoom,
    nowMs: ctx.nowMs,
    ticksPerDay: ctx.ticksPerDay,
    hudSummoned: ctx.hudSummoned,
    focusedFarmerId: ctx.focusedFarmerId,
    farmerPositions: ctx.farmerPositions,
    client: ctx.client,
    inspectPanel: panels.inspectPanel,
    inspectRoot: panels.inspectRoot,
    inspectCtl: ctx.inspectCtl,
    noticeBoard: panels.noticeBoard,
    noticeBoardRoot: panels.noticeBoardRoot,
    standingsPost: panels.standingsPost,
    standingsPostRoot: panels.standingsPostRoot,
    pipMarker: ctx.pipMarker,
  });

  renderHelpModalPanel(panels, ctx);
  renderGameOverPanel(panels, ctx);

  surface.end();
}
