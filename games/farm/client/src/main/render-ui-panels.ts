import type { Camera2D } from "@engine/core";
import { computeLayout, panelStart, renderTree } from "@engine/ui";
import type { ContainerNode, UISurface } from "@engine/ui";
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
import type { CanvasCssSize } from "./frame-view";

export interface LayoutCache {
  /** The window size each panel was last placed for. */
  placedFor: WeakMap<ContainerNode, string>;
}

export function createLayoutCache(): LayoutCache {
  return { placedFor: new WeakMap() };
}

/** True when a panel's content or the window's size changed since it was placed. */
function needsPlacing(ctx: UiPanelsContext, root: ContainerNode, changed: boolean): boolean {
  const size = `${ctx.view.clientWidth}x${ctx.view.clientHeight}`;
  const resized = ctx.layoutCache.placedFor.get(root) !== size;
  ctx.layoutCache.placedFor.set(root, size);
  return changed || resized;
}

export interface UiPanelsContext {
  surface: UISurface;
  view: CanvasCssSize;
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
  const { surface, view, client, ticksPerDay } = ctx;
  const { worldClock, clockRoot } = panels;
  const changed = worldClock.refresh({ tick: client.tick, ticksPerDay, day: client.day });
  if (needsPlacing(ctx, worldClock.root, changed)) {
    computeLayout(worldClock.root, 0, 0);
    const cx = panelStart((view.clientWidth - worldClock.root.rect.width) / 2, 0);
    computeLayout(worldClock.root, cx, 0);
    clockRoot.mirror?.update(worldClock.root);
  }
  renderTree(surface, worldClock.root);
}

function renderRightColumnPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, view, client } = ctx;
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
    if (needsPlacing(ctx, rightColumn.root, rcChanged)) {
      computeLayout(rightColumn.root, 0, 0);
      const rx = panelStart(view.clientWidth - rightColumn.root.rect.width - 8, 0);
      computeLayout(rightColumn.root, rx, 40);
      rightColumnRoot.mirror?.update(rightColumn.root);
    }
    renderTree(surface, rightColumn.root);
  }
}

function renderHotbarPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, view, client, applyToolCursor } = ctx;
  const { hotbar, hotbarRoot } = panels;
  if (needsPlacing(ctx, hotbar.root, hotbar.refresh(client.playerHotbar))) {
    computeLayout(hotbar.root, 0, 0);
    const hx = panelStart((view.clientWidth - hotbar.root.rect.width) / 2, 0);
    const hy = panelStart(view.clientHeight - hotbar.root.rect.height - 8, 0);
    computeLayout(hotbar.root, hx, hy);
    hotbarRoot.mirror?.update(hotbar.root);
  }
  renderTree(surface, hotbar.root);
  applyToolCursor();
}

function renderPlaybackPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, view, client } = ctx;
  const { playback, playbackRoot } = panels;
  if (!client.owner) return;
  const changed = playback.refresh({ paused: playbackState.paused, speed: playbackState.speed });
  if (needsPlacing(ctx, playback.root, changed)) {
    computeLayout(playback.root, 0, 0);
    const px = panelStart(view.clientWidth - playback.root.rect.width - 8, 0);
    const py = panelStart(view.clientHeight - playback.root.rect.height - 8, 0);
    computeLayout(playback.root, px, py);
    playbackRoot.mirror?.update(playback.root);
  }
  renderTree(surface, playback.root);
}

function renderLeaderboardPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, view, client, leaderboardCtl } = ctx;
  const { leaderboard, leaderboardRoot } = panels;
  if (!leaderboardCtl.isOpen()) return;
  if (needsPlacing(ctx, leaderboard.root, leaderboard.refresh(client.leaderboard))) {
    computeLayout(leaderboard.root, 0, 0);
    const lx = panelStart((view.clientWidth - leaderboard.root.rect.width) / 2, 0);
    const ly = panelStart((view.clientHeight - leaderboard.root.rect.height) / 2, 0);
    computeLayout(leaderboard.root, lx, ly);
    leaderboardRoot.mirror?.update(leaderboard.root);
  }
  renderTree(surface, leaderboard.root);
}

function renderInventoryPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, view, client } = ctx;
  const { inventory } = panels;
  const invRoot = inventory.getRoot();
  if (invRoot === null) return;
  if (needsPlacing(ctx, invRoot, inventory.refresh(client.playerInventory))) {
    computeLayout(invRoot, 0, 0);
    const ix = panelStart((view.clientWidth - invRoot.rect.width) / 2, 0);
    const iy = panelStart((view.clientHeight - invRoot.rect.height) / 2, 0);
    computeLayout(invRoot, ix, iy);
    inventory.rootHandle.mirror?.update(invRoot);
  }
  renderTree(surface, invRoot);
}

function renderHoverTooltipPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, view, camera, mousePos, interpolatedSprites } = ctx;
  const { tooltip } = panels;
  const hovered = hoveredSprite(view, interpolatedSprites, camera);
  tooltip.refresh({ label: hovered?.label ?? null, description: hovered?.description ?? null });
  if (tooltip.isVisible()) {
    computeLayout(
      tooltip.root,
      panelStart(mousePos.x + TOOLTIP_CURSOR_OFFSET.dx),
      panelStart(mousePos.y + TOOLTIP_CURSOR_OFFSET.dy),
    );
    renderTree(surface, tooltip.root);
  }
}

function renderHelpModalPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, view } = ctx;
  const { playback, helpRoot } = panels;
  const helpRootNode = playback.getHelpRoot();
  if (helpRootNode === null) return;
  computeLayout(helpRootNode, 0, 0);
  const hx = panelStart((view.clientWidth - helpRootNode.rect.width) / 2, 0);
  const hy = panelStart((view.clientHeight - helpRootNode.rect.height) / 2, 0);
  computeLayout(helpRootNode, hx, hy);
  helpRoot.mirror?.update(helpRootNode);
  renderTree(surface, helpRootNode);
}

function renderGameOverPanel(panels: Panels, ctx: UiPanelsContext): void {
  const { surface, view, client, seed, snap, getShareStatus, gameOverCtl } = ctx;
  const { gameOverPanel, gameOverRoot } = panels;
  if (!gameOverCtl.isOpen()) return;
  const final = client.finalSummary;
  if (final === null) return;
  const changed = gameOverPanel.refresh({
    rows: final,
    finalDay: snap?.day ?? 0,
    seed,
    recap: client.recap,
    shareStatus: getShareStatus(),
  });
  if (needsPlacing(ctx, gameOverPanel.root, changed)) {
    computeLayout(gameOverPanel.root, 0, 0);
    const gx = panelStart((view.clientWidth - gameOverPanel.root.rect.width) / 2, 0);
    const gy = panelStart((view.clientHeight - gameOverPanel.root.rect.height) / 2, 0);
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
    view: ctx.view,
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
