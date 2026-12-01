import { EDG } from "@engine/core";
import { button, custom, panel } from "@engine/ui";
import type { ContainerNode, CustomNode, Rect } from "@engine/ui";
import type { UISurface } from "@engine/ui/render";
import { drawText, measureText } from "@engine/ui/text";
import type { SnapshotWealthSeries } from "@farm/sim-core/snapshot";
import { personalityColor } from "../colors";
import { computePoints, detectCrossings } from "../wealth-graph/compute";
import type { ChartBounds } from "../wealth-graph/compute";
import type { PanelPrefs } from "@engine/ui";
import type { PanelId } from "../../main/panels";

const PAD_LEFT = 44;
const PAD_RIGHT = 6;
const PAD_TOP = 10;
const PAD_BOTTOM = 20;

const DOT_STEP = 2;
const DOT_SIZE = 1.5;

const GRAPH_W = 220;
const GRAPH_H = 60;

export interface WealthGraph {
  readonly root: CustomNode;
  setSeries(series: SnapshotWealthSeries[]): void;
}

export function createWealthGraph(): WealthGraph {
  let series: SnapshotWealthSeries[] = [];

  const root = custom((surface, rect) => drawChart(surface, rect, series), {
    width: GRAPH_W,
    height: GRAPH_H,
  });

  function drawChart(surface: UISurface, rect: Rect, series: SnapshotWealthSeries[]): void {
    const { x, y, width: w, height: h } = rect;
    surface.rect(x, y, w, h, EDG.black);

    const hasData = series.length > 0 && series.some((s) => s.rows.length > 0);
    if (!hasData) {
      const text = "no data yet";
      const tw = measureText(text);
      drawText(surface, text, x + (w - tw) / 2, y + h / 2, { color: EDG.steel });
      return;
    }

    const bounds: ChartBounds = {
      left: x + PAD_LEFT,
      top: y + PAD_TOP,
      right: x + w - PAD_RIGHT,
      bottom: y + h - PAD_BOTTOM,
    };

    let maxDay = 1;
    let maxGold = 1;
    for (const s of series) {
      for (const row of s.rows) {
        if (row.day > maxDay) maxDay = row.day;
        if (row.gold > maxGold) maxGold = row.gold;
      }
    }

    surface.rect(bounds.left, bounds.top, 1, bounds.bottom - bounds.top, EDG.ink);
    surface.rect(bounds.left, bounds.bottom, bounds.right - bounds.left, 1, EDG.ink);

    drawText(surface, "0", bounds.left - 14, bounds.bottom + 2, { color: EDG.slate });
    const maxDayText = String(maxDay);
    drawText(surface, maxDayText, bounds.right - measureText(maxDayText), bounds.bottom + 10, { color: EDG.slate });

    const maxGoldText = `${maxGold}g`;
    drawText(surface, maxGoldText, bounds.left - 2 - measureText(maxGoldText), bounds.top, { color: EDG.slate });
    const zeroGoldText = "0g";
    drawText(surface, zeroGoldText, bounds.left - 2 - measureText(zeroGoldText), bounds.bottom - 7, {
      color: EDG.slate,
    });

    const allPoints = computePoints(series, bounds);
    for (let i = 0; i < series.length; i++) {
      const s = series[i]!;
      const pts = allPoints[i]!;
      if (pts.length === 0) continue;

      const color = personalityColor(s.personality);
      for (let k = 0; k + 1 < pts.length; k++) {
        drawLineDots(surface, pts[k]!.x, pts[k]!.y, pts[k + 1]!.x, pts[k + 1]!.y, color);
      }
      if (pts.length === 1) {
        surface.rect(pts[0]!.x - DOT_SIZE / 2, pts[0]!.y - DOT_SIZE / 2, DOT_SIZE, DOT_SIZE, color);
      }

      const last = pts[pts.length - 1]!;
      const initial = s.name.charAt(0).toUpperCase();
      drawText(surface, initial, last.x + 2, last.y - 3, { color });
    }

    const crossings = detectCrossings(series);
    for (const c of crossings) {
      const cx = bounds.left + (c.crossX / maxDay) * (bounds.right - bounds.left);
      const cy = bounds.bottom - (c.crossGold / maxGold) * (bounds.bottom - bounds.top);
      surface.rect(cx - 2.5, cy - 2.5, 5, 5, EDG.yellow);
    }
  }

  return {
    root,
    setSeries(next: SnapshotWealthSeries[]): void {
      series = next;
    },
  };
}

function drawLineDots(surface: UISurface, x0: number, y0: number, x1: number, y1: number, color: string): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / DOT_STEP));
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const px = x0 + dx * t;
    const py = y0 + dy * t;
    surface.rect(px - DOT_SIZE / 2, py - DOT_SIZE / 2, DOT_SIZE, DOT_SIZE, color);
  }
}

export interface WealthToggle {
  readonly root: ContainerNode;
  refresh(): boolean;
  toggleOpen(): void;
  isOpen(): boolean;
}

export function createWealthToggle(prefs: PanelPrefs<PanelId>): WealthToggle {
  let dirty = false;

  function doToggle(): void {
    prefs.toggle("wealth");
    dirty = true;
  }

  const toggleBtn = button("Wealth", { onActivate: () => doToggle() });
  const root = panel({ direction: "row", gap: 0, align: "center" }, [toggleBtn]);

  function refresh(): boolean {
    if (!dirty) return false;
    dirty = false;
    return true;
  }

  return {
    root,
    refresh,
    toggleOpen: doToggle,
    isOpen: () => prefs.isOpen("wealth"),
  };
}
