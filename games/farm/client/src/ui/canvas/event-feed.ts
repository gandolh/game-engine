import { EDG } from "@engine/core";
import { box, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import { scroll, computeScrollContent, clampScroll, scrollBy } from "@engine/ui";
import type { ScrollViewportNode } from "@engine/ui";

export const EVENT_FEED_CAP = 30;

export interface EventFeedRow {
  day: number;
  text: string;
  drama?: number;
  farmerId?: number | null;
}

const FEED_HEIGHT = 220;
const FEED_WIDTH = 340;

const MAX_FEED_CHARS = 37;

function wrapLine(text: string): string {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const indent = out.length === 0 ? "" : "  ";
    const candidate = line === "" ? indent + word : `${line} ${word}`;
    if (candidate.length <= MAX_FEED_CHARS) {
      line = candidate;
      continue;
    }
    if (line !== "") out.push(line);
    let rest = out.length === 0 ? word : `  ${word}`;
    while (rest.length > MAX_FEED_CHARS) {
      out.push(rest.slice(0, MAX_FEED_CHARS));
      rest = `  ${rest.slice(MAX_FEED_CHARS)}`;
    }
    line = rest;
  }
  if (line !== "") out.push(line);
  return out.join("\n");
}

export interface EventFeed {
  readonly root: ContainerNode;
  refresh(rows: readonly EventFeedRow[]): boolean;
  wheel(dy: number): void;
}

function lineText(row: EventFeedRow): string {
  const isHighDrama = (row.drama ?? 0) >= 0.7;
  const prefix = isHighDrama ? "★ " : "";
  return wrapLine(`${prefix}Day ${row.day} — ${row.text}`);
}

function lineColor(row: EventFeedRow): string {
  return (row.drama ?? 0) >= 0.7 ? EDG.gold : EDG.green;
}

export function createEventFeed(): EventFeed {
  const title = label("Activity", { color: EDG.white });

  const vp: ScrollViewportNode = scroll({ width: FEED_WIDTH, height: FEED_HEIGHT }, []);
  vp.rect = { x: 0, y: 0, width: FEED_WIDTH, height: FEED_HEIGHT };

  const visibleRows = box(
    { direction: "column", gap: 0, align: "stretch", padding: 0, width: FEED_WIDTH, height: FEED_HEIGHT },
    [],
  );

  const root = panel({ direction: "column", gap: 6, align: "stretch" }, [title, visibleRows]);

  const pool: LabelNode[] = [];

  let changed = false;
  let firstRefresh = true;

  function poolLabel(i: number): LabelNode {
    let lbl = pool[i];
    if (lbl === undefined) {
      lbl = label("", { color: EDG.green });
      pool[i] = lbl;
      changed = true;
    }
    return lbl;
  }

  function syncVisibleRows(): void {
    computeScrollContent(vp, undefined, { direction: "column", gap: 0 });
    vp.rect = { x: visibleRows.rect.x, y: visibleRows.rect.y, width: FEED_WIDTH, height: FEED_HEIGHT };
    clampScroll(vp);

    const { x: vpX, y: vpY, width: vpW, height: vpH } = vp.rect;
    const ox = vpX - vp.scrollOffset.x;
    const oy = vpY - vp.scrollOffset.y;

    const visible: LabelNode[] = [];
    for (const child of vp.children) {
      const translated = {
        x: child.rect.x + ox,
        y: child.rect.y + oy,
        width: child.rect.width,
        height: child.rect.height,
      };
      const overlaps =
        translated.x < vpX + vpW &&
        translated.x + translated.width > vpX &&
        translated.y < vpY + vpH &&
        translated.y + translated.height > vpY;
      if (!overlaps) continue;
      child.rect = translated;
      visible.push(child as LabelNode);
    }

    if (visibleRows.children.length !== visible.length || visibleRows.children.some((c, i) => c !== visible[i])) {
      changed = true;
    }
    visibleRows.children = visible;
  }

  function refresh(rows: readonly EventFeedRow[]): boolean {
    changed = false;

    const shown = rows.slice(-EVENT_FEED_CAP).reverse();

    shown.forEach((row, i) => {
      const lbl = poolLabel(i);
      const text = lineText(row);
      if (lbl.text !== text) {
        lbl.text = text;
        changed = true;
      }
      lbl.color = lineColor(row);
    });

    const nextChildren = shown.map((_, i) => pool[i]!);
    if (vp.children.length !== nextChildren.length || vp.children.some((c, i) => c !== nextChildren[i])) {
      vp.children = nextChildren;
      changed = true;
    }

    syncVisibleRows();

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  function wheel(dy: number): void {
    scrollBy(vp, 0, dy);
    syncVisibleRows();
  }

  return { root, refresh, wheel };
}
