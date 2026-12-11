import { layoutText } from "../text/layout";
import { ICON_SIZE } from "../icon/icons";
import type { Theme } from "../theme/theme";
import { DEFAULT_THEME } from "../theme/theme";
import type { UINode } from "../widget/node";
import { isContainer, SLIDER_DEFAULT_HEIGHT, SLIDER_DEFAULT_WIDTH } from "../widget/node";
import type { Align, Direction, Padding } from "./props";
import { resolvePadding } from "./props";

/**
 * Two-pass flex layout for the `@engine/ui` retained tree.
 *
 * Pass 1 ({@link measureNode}) computes each node's **intrinsic** size bottom-up:
 *   - a label/button sizes from its measured text (Chunk 2) plus, for buttons, padding;
 *   - a container sizes to its packed children (main axis: sum + gaps; cross axis: max),
 *     plus its own padding;
 *   - a fixed `width`/`height` overrides the intrinsic value on that axis.
 *
 * Pass 2 ({@link arrange}) walks top-down placing children: it positions the node's box at
 * the given (x,y,width,height), distributes leftover main-axis space to `grow` children,
 * applies `gap` between children, and aligns each child on the cross axis (start/center/end/
 * stretch). Each node's computed `rect` is written in place.
 *
 * `computeLayout(root, x, y, theme, size?)` runs both passes and returns the root for
 * chaining. Pure w.r.t. the theme (reads tokens, never mutates); mutates only node `rect`s.
 */

export interface ComputeLayoutOptions {
  /** Pin the root's outer width (px). Default: the root's intrinsic width. */
  width?: number;
  /** Pin the root's outer height (px). Default: the root's intrinsic height. */
  height?: number;
}

interface Intrinsic {
  width: number;
  height: number;
}

function dirOf(node: UINode): Direction {
  return node.layout.direction ?? "column";
}
function alignOf(node: UINode): Align {
  return node.layout.align ?? "start";
}
function gapOf(node: UINode, theme: Theme): number {
  return node.layout.gap ?? theme.gap;
}
function paddingOf(node: UINode, theme: Theme): Padding {
  const padded = isContainer(node) || node.kind === "button";
  return resolvePadding(node.layout.padding, padded ? theme.padding : 0);
}

function textSize(text: string, scale: number, maxWidth?: number): Intrinsic {
  if (maxWidth === undefined) {
    const l = layoutText(text, { scale });
    return { width: l.width, height: l.height };
  }
  const l = layoutText(text, { scale, maxWidth });
  return { width: Math.min(l.width, maxWidth), height: l.height };
}

function iconSize(scale: number): Intrinsic {
  const s = ICON_SIZE * scale;
  return { width: s, height: s };
}

function measureNode(node: UINode, theme: Theme, cache: Map<number, Intrinsic>): Intrinsic {
  let size: Intrinsic;

  if (node.kind === "label") {
    const scale = node.scale ?? theme.textScale;
    size = textSize(node.text, scale, node.maxWidth);
  } else if (node.kind === "icon") {
    const scale = node.scale ?? theme.textScale;
    size = iconSize(scale);
  } else if (node.kind === "button") {
    const scale = node.scale ?? theme.textScale;
    const pad = paddingOf(node, theme);
    const t = node.icon ? iconSize(scale) : textSize(node.label, scale);
    size = {
      width: t.width + pad.left + pad.right,
      height: t.height + pad.top + pad.bottom,
    };
  } else if (node.kind === "custom") {
    size = { width: 0, height: 0 };
  } else if (node.kind === "slider") {
    size = { width: SLIDER_DEFAULT_WIDTH, height: SLIDER_DEFAULT_HEIGHT };
  } else if (node.kind === "checkbox") {
    const scale = node.scale ?? theme.textScale;
    const lineH = textSize("M", scale).height;
    const boxSize = lineH;
    let width = boxSize;
    let height = boxSize;
    if (node.label.length > 0) {
      const t = textSize(node.label, scale);
      width += theme.gap + t.width;
      height = Math.max(boxSize, t.height);
    }
    size = { width, height };
  } else {
    const pad = paddingOf(node, theme);
    const gap = gapOf(node, theme);
    const dir = dirOf(node);
    let main = 0;
    let cross = 0;
    let count = 0;
    for (const child of node.children) {
      const c = measureNode(child, theme, cache);
      if (child.layout.overlay) continue;
      const cMain = dir === "row" ? c.width : c.height;
      const cCross = dir === "row" ? c.height : c.width;
      main += cMain;
      if (cCross > cross) cross = cCross;
      count += 1;
    }
    if (count > 1) main += gap * (count - 1);
    const innerW = dir === "row" ? main : cross;
    const innerH = dir === "row" ? cross : main;
    size = {
      width: innerW + pad.left + pad.right,
      height: innerH + pad.top + pad.bottom,
    };
  }

  if (node.layout.width !== undefined) size.width = node.layout.width;
  if (node.layout.height !== undefined) size.height = node.layout.height;

  cache.set(node.id, size);
  return size;
}

function measuredSize(cache: Map<number, Intrinsic>, node: UINode): Intrinsic {
  const size = cache.get(node.id);
  if (size === undefined) throw new Error(`layout: node ${node.id} is arranged before it was measured`);
  return size;
}

function arrange(
  node: UINode,
  x: number,
  y: number,
  width: number,
  height: number,
  theme: Theme,
  cache: Map<number, Intrinsic>,
): void {
  node.rect = { x, y, width, height };
  if (!isContainer(node) || node.children.length === 0) return;

  const pad = paddingOf(node, theme);
  const gap = gapOf(node, theme);
  const dir = dirOf(node);
  const align = alignOf(node);

  const innerX = x + pad.left;
  const innerY = y + pad.top;
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const mainAvail = dir === "row" ? innerW : innerH;
  const crossAvail = dir === "row" ? innerH : innerW;

  const flow = node.children.filter((c) => !c.layout.overlay);

  let usedMain = 0;
  let totalGrow = 0;
  const n = flow.length;
  for (const child of flow) {
    const ci = measuredSize(cache, child);
    usedMain += dir === "row" ? ci.width : ci.height;
    totalGrow += child.layout.grow ?? 0;
  }
  if (n > 1) usedMain += gap * (n - 1);
  const leftover = Math.max(0, mainAvail - usedMain);

  let cursor = dir === "row" ? innerX : innerY;
  for (const child of flow) {
    const ci = measuredSize(cache, child);
    const grow = child.layout.grow ?? 0;

    let childMain = dir === "row" ? ci.width : ci.height;
    if (totalGrow > 0 && grow > 0) childMain += (leftover * grow) / totalGrow;

    const childCrossIntrinsic = dir === "row" ? ci.height : ci.width;
    let childCross = childCrossIntrinsic;
    let crossOffset = 0;
    if (align === "stretch") {
      childCross = crossAvail;
    } else if (align === "center") {
      crossOffset = (crossAvail - childCrossIntrinsic) / 2;
    } else if (align === "end") {
      crossOffset = crossAvail - childCrossIntrinsic;
    }

    let cx: number;
    let cy: number;
    let cw: number;
    let ch: number;
    if (dir === "row") {
      cx = cursor;
      cy = innerY + crossOffset;
      cw = childMain;
      ch = childCross;
    } else {
      cx = innerX + crossOffset;
      cy = cursor;
      cw = childCross;
      ch = childMain;
    }

    arrange(child, cx, cy, cw, ch, theme, cache);
    cursor += childMain + gap;
  }

  for (const child of node.children) {
    if (!child.layout.overlay) continue;
    const ow = child.layout.width ?? innerW;
    const oh = child.layout.height ?? innerH;
    arrange(child, innerX, innerY, ow, oh, theme, cache);
  }
}

/**
 * Lay `root` out at screen (`x`,`y`), writing every node's computed `rect`. Sizes the root
 * to its intrinsic content unless `opts.width`/`height` pin it. Returns `root` for chaining.
 */
export function computeLayout(
  root: UINode,
  x: number,
  y: number,
  theme: Theme = DEFAULT_THEME,
  opts: ComputeLayoutOptions = {},
): UINode {
  const cache = new Map<number, Intrinsic>();
  const intrinsic = measureNode(root, theme, cache);
  const width = opts.width ?? intrinsic.width;
  const height = opts.height ?? intrinsic.height;
  arrange(root, x, y, width, height, theme, cache);
  return root;
}
