import type { Camera2D } from "@engine/core";
import { MAX_ZOOM } from "@engine/core";
import { computeLayout, panelStart, renderTree } from "@engine/ui";
import type { UISurface } from "@engine/ui";
import { NOTICE_BOARD_TILE, AUCTION_PODIUM_TILE } from "@farm/sim-core/world/regions";
import { dayFraction } from "@farm/sim-core/systems/day-phase";
import { fractionToTimeLabel } from "../ui/canvas/world-clock";
import { TILE, DEFAULT_ZOOM } from "./config";
import { worldToCanvasCss } from "./screen-to-tile";
import type { InspectPanel } from "../ui/canvas/inspect-panel";
import type { NoticeBoard, StandingsPost } from "../ui/canvas/diegetic-hud";
import type { UIRootHandle } from "../ui/canvas/ui-host";
import type { PipFarmMarker } from "./pip-farm-marker";
import type { SimClient } from "../net/sim-client";
import type { CanvasCssSize } from "./frame-view";

export interface WorldAnchoredCardsParams {
  surface: UISurface;
  view: CanvasCssSize;
  camera: Camera2D | null;
  zoom: number;
  nowMs: number;
  ticksPerDay: number;
  hudSummoned: boolean;
  focusedFarmerId: number | null;
  farmerPositions: ReadonlyMap<number, { x: number; y: number }>;
  client: SimClient;
  inspectPanel: InspectPanel;
  inspectRoot: UIRootHandle;
  inspectCtl: InspectPanel & { setVisible(v: boolean): void };
  noticeBoard: NoticeBoard;
  noticeBoardRoot: UIRootHandle;
  standingsPost: StandingsPost;
  standingsPostRoot: UIRootHandle;
  pipMarker: PipFarmMarker;
}

function renderInspectCard(p: WorldAnchoredCardsParams): void {
  const {
    surface,
    view,
    camera,
    zoom,
    focusedFarmerId,
    farmerPositions,
    client,
    inspectPanel,
    inspectRoot,
    inspectCtl,
  } = p;
  const obsData = client.observer;
  const followed = focusedFarmerId !== null ? farmerPositions.get(focusedFarmerId) : undefined;
  const farmerRow = obsData?.farmers.find((f) => f.id === focusedFarmerId);
  const nearMaxZoom = zoom >= MAX_ZOOM * 0.95;
  if (camera !== null && followed !== undefined && farmerRow !== undefined && nearMaxZoom) {
    inspectCtl.setVisible(true);
    const changed = inspectPanel.refresh({
      name: farmerRow.name,
      personality: farmerRow.personality,
      gold: farmerRow.gold,
      fsm: farmerRow.fsm,
      apCurrent: farmerRow.apCurrent,
      apMax: farmerRow.apMax,
      region: farmerRow.region,
      currentIntention: farmerRow.currentIntention,
    });
    const k = Math.max(0.6, Math.min(1.2, 0.85 * (zoom / DEFAULT_ZOOM)));
    inspectPanel.setScale(k);
    computeLayout(inspectPanel.root, 0, 0);
    const headAnchor = worldToCanvasCss(camera, view, followed.x, followed.y - TILE * 1.3);
    const ax = panelStart(headAnchor.x - inspectPanel.root.rect.width / 2);
    const ay = panelStart(headAnchor.y - inspectPanel.root.rect.height);
    computeLayout(inspectPanel.root, ax, ay);
    if (changed) inspectRoot.mirror?.update(inspectPanel.root);
    renderTree(surface, inspectPanel.root);
  } else {
    inspectCtl.setVisible(false);
  }
}

function renderDiegeticHud(p: WorldAnchoredCardsParams): void {
  const {
    surface,
    view,
    camera,
    ticksPerDay,
    hudSummoned,
    client,
    noticeBoard,
    noticeBoardRoot,
    standingsPost,
    standingsPostRoot,
  } = p;
  const noticeChanged = noticeBoard.refresh({ events: client.events });
  const timeLabel = fractionToTimeLabel(dayFraction(client.tick, ticksPerDay));
  const standingsChanged = standingsPost.refresh({
    day: client.day,
    timeLabel,
    rows: client.leaderboard,
  });

  if (hudSummoned) {
    computeLayout(noticeBoard.root, 0, 0);
    computeLayout(standingsPost.root, 0, 0);
    const totalH = noticeBoard.root.rect.height + standingsPost.root.rect.height + 8;
    const topY = panelStart((view.clientHeight - totalH) / 2, 0);
    const nx = panelStart((view.clientWidth - noticeBoard.root.rect.width) / 2, 0);
    computeLayout(noticeBoard.root, nx, topY);
    const sx = panelStart((view.clientWidth - standingsPost.root.rect.width) / 2, 0);
    computeLayout(standingsPost.root, sx, panelStart(topY + noticeBoard.root.rect.height + 8));
  } else if (camera !== null) {
    computeLayout(noticeBoard.root, 0, 0);
    const nb = worldToCanvasCss(camera, view, NOTICE_BOARD_TILE.x * TILE + TILE / 2, NOTICE_BOARD_TILE.y * TILE);
    computeLayout(
      noticeBoard.root,
      panelStart(nb.x - noticeBoard.root.rect.width / 2),
      panelStart(nb.y - noticeBoard.root.rect.height - TILE),
    );
    computeLayout(standingsPost.root, 0, 0);
    const sp = worldToCanvasCss(camera, view, AUCTION_PODIUM_TILE.x * TILE + TILE / 2, AUCTION_PODIUM_TILE.y * TILE);
    computeLayout(
      standingsPost.root,
      panelStart(sp.x - standingsPost.root.rect.width / 2),
      panelStart(sp.y - standingsPost.root.rect.height - TILE),
    );
  }
  if (noticeChanged) noticeBoardRoot.mirror?.update(noticeBoard.root);
  if (standingsChanged) standingsPostRoot.mirror?.update(standingsPost.root);
  renderTree(surface, noticeBoard.root);
  renderTree(surface, standingsPost.root);
}

function renderPipFarmMarker(p: WorldAnchoredCardsParams): void {
  const { surface, view, camera, zoom, nowMs, pipMarker } = p;
  if (camera !== null) {
    pipMarker.setFrame(camera, view, zoom, nowMs);
    computeLayout(pipMarker.root, 0, 0);
    renderTree(surface, pipMarker.root);
  }
}

export function renderWorldAnchoredCards(p: WorldAnchoredCardsParams): void {
  renderInspectCard(p);
  renderDiegeticHud(p);
  renderPipFarmMarker(p);
}
