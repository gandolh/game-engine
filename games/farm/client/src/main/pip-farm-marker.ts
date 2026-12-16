import { EDG } from "@engine/core";
import type { Camera2D } from "@engine/core";
import { custom, drawText, measureText, type CustomNode, type UISurface } from "@engine/ui";
import { getRegion } from "@farm/sim-core/world/regions";
import { TILE } from "./config";
import { worldToCanvasCss } from "./screen-to-tile";
import type { CanvasCssSize } from "./frame-view";

export const PIP_FARM_MARKER_ZOOM_THRESHOLD = 1.2;

export function shouldShowPipFarmMarker(zoom: number): boolean {
  return zoom <= PIP_FARM_MARKER_ZOOM_THRESHOLD;
}

export function pipFarmWorldAnchor(): { wx: number; wy: number } {
  const region = getRegion("farm-pip");
  const { minX, maxX, minY } = region.bounds;
  return {
    wx: ((minX + maxX + 1) / 2) * TILE,
    wy: minY * TILE,
  };
}

const MARKER_LABEL = "PIP'S FARM";
const DIAMOND_HALF = 5;
const DIAMOND_OUTLINE_HALF = DIAMOND_HALF + 1;
const POLE_HEIGHT = 10;
const POLE_WIDTH = 2;
const LABEL_GAP = 4;
const LABEL_PAD_X = 4;
const LABEL_PAD_Y = 3;
const BOB_AMPLITUDE = 2;
const BOB_PERIOD_MS = 300;
const OFFSCREEN_MARGIN = 48;

function drawDiamond(
  surface: UISurface,
  cx: number,
  cyCenter: number,
  half: number,
  color: string,
  alpha: number,
): void {
  for (let i = -half; i <= half; i += 1) {
    const w = (half - Math.abs(i)) * 2 + 2;
    surface.rect(cx - w / 2, cyCenter + i, w, 1, color, alpha);
  }
}

export function drawPipFarmMarker(
  surface: UISurface,
  camera: Camera2D,
  view: CanvasCssSize,
  zoom: number,
  nowMs: number,
): void {
  if (!shouldShowPipFarmMarker(zoom)) return;

  const anchor = pipFarmWorldAnchor();
  const screen = worldToCanvasCss(camera, view, anchor.wx, anchor.wy);

  if (
    screen.x < -OFFSCREEN_MARGIN ||
    screen.x > view.clientWidth + OFFSCREEN_MARGIN ||
    screen.y < -OFFSCREEN_MARGIN ||
    screen.y > view.clientHeight + OFFSCREEN_MARGIN
  ) {
    return;
  }

  const bob = Math.sin(nowMs / BOB_PERIOD_MS) * BOB_AMPLITUDE;
  const poleBottomY = screen.y + bob;
  const poleTopY = poleBottomY - POLE_HEIGHT;
  const diamondCenterY = poleTopY - DIAMOND_HALF;

  surface.rect(screen.x - POLE_WIDTH / 2, poleTopY, POLE_WIDTH, POLE_HEIGHT, EDG.black, 1);

  const pulseAlpha = 0.75 + 0.25 * Math.sin(nowMs / (BOB_PERIOD_MS * 1.5));
  drawDiamond(surface, screen.x, diamondCenterY, DIAMOND_OUTLINE_HALF, EDG.black, 1);
  drawDiamond(surface, screen.x, diamondCenterY, DIAMOND_HALF, EDG.gold, pulseAlpha);

  const labelWidth = measureText(MARKER_LABEL);
  const labelY = diamondCenterY - DIAMOND_HALF - LABEL_GAP - 8 - LABEL_PAD_Y * 2;
  const labelX = screen.x - labelWidth / 2;
  surface.rect(labelX - LABEL_PAD_X, labelY, labelWidth + LABEL_PAD_X * 2, 8 + LABEL_PAD_Y * 2, EDG.ink, 0.85);
  drawText(surface, MARKER_LABEL, labelX, labelY + LABEL_PAD_Y, { color: EDG.cream });
}

export interface PipFarmMarker {
  readonly root: CustomNode;
  setFrame(camera: Camera2D, view: CanvasCssSize, zoom: number, nowMs: number): void;
}

export function createPipFarmMarker(): PipFarmMarker {
  let frame: { camera: Camera2D; view: CanvasCssSize; zoom: number; nowMs: number } | null = null;
  const root = custom((surface) => {
    if (frame !== null) {
      drawPipFarmMarker(surface, frame.camera, frame.view, frame.zoom, frame.nowMs);
    }
  });
  return {
    root,
    setFrame(camera, view, zoom, nowMs): void {
      frame = { camera, view, zoom, nowMs };
    },
  };
}
