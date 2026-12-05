import { EDG } from "@engine/core";
import { box, custom, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode, UINode, UISurface } from "@engine/ui";
import { scroll, computeScrollContent, clampScroll, scrollBy } from "@engine/ui";
import type { ScrollViewportNode } from "@engine/ui";
import { frameToAtlasId } from "@farm/sim-core/render-systems";
import type { ShopOffer } from "@farm/sim-core/agents/shop-slate";

export type SlateEntry = Pick<ShopOffer, "offerId" | "crop" | "unitPrice" | "quantity" | "remaining">;

const LIST_HEIGHT = 250;
const LIST_WIDTH = 340;
const ICON_SIZE = 22;
const ICON_COLUMN = ICON_SIZE + 8;
const BAR_WIDTH = LIST_WIDTH - ICON_COLUMN - 12;
const BAR_HEIGHT = 5;

function capitalize(s: string): string {
  return s.length === 0 ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

function barColor(pct: number): string {
  return pct <= 20 ? EDG.red : pct <= 50 ? EDG.gold : EDG.green;
}

function iconFrameFor(crop: string): string {
  return `crop/${crop}/mature`;
}

function translateSubtree(node: UINode, dx: number, dy: number): void {
  node.rect = { x: node.rect.x + dx, y: node.rect.y + dy, width: node.rect.width, height: node.rect.height };
  for (const child of node.children) translateSubtree(child, dx, dy);
}

interface OfferRowNodes {
  readonly root: ContainerNode;
  readonly nameLbl: LabelNode;
  readonly priceLbl: LabelNode;
  readonly barTrack: ContainerNode;
  readonly barFill: ContainerNode;
  readonly stockLbl: LabelNode;
  iconCrop: string;
}

export interface SlateBillboard {
  readonly root: ContainerNode;
  refresh(offers: ReadonlyArray<SlateEntry>): boolean;
  wheel(dy: number): void;
}

function buildOfferRow(): OfferRowNodes {
  const nameLbl = label("", { color: EDG.white });
  const priceLbl = label("", { color: EDG.gold });
  const topLine = box({ direction: "row", gap: 6, align: "center" }, [nameLbl, priceLbl]);

  const barFill = box({ width: 0, height: BAR_HEIGHT }, []);
  barFill.background = true;
  const barTrack = box({ width: BAR_WIDTH, height: BAR_HEIGHT, padding: 0 }, [barFill]);
  barTrack.background = true;

  const stockLbl = label("", { color: EDG.steel, scale: 1 });

  const info = box(
    { direction: "column", gap: 2, align: "start", padding: { left: ICON_COLUMN, top: 0, right: 0, bottom: 0 } },
    [topLine, barTrack, stockLbl],
  );

  const root = box(
    { direction: "column", gap: 0, align: "stretch", padding: { top: 4, bottom: 4, left: 0, right: 0 } },
    [info],
  );

  return { root, nameLbl, priceLbl, barTrack, barFill, stockLbl, iconCrop: "" };
}

export function createSlateBillboard(): SlateBillboard {
  const title = label("Shop slate", { color: EDG.gold });
  const emptyLbl = label("No offers right now.", { color: EDG.steel });

  const rowCache = new Map<string, OfferRowNodes>();
  const vp: ScrollViewportNode = scroll({ width: LIST_WIDTH, height: LIST_HEIGHT }, []);
  vp.rect = { x: 0, y: 0, width: LIST_WIDTH, height: LIST_HEIGHT };

  const visibleRows = box(
    { direction: "column", gap: 0, align: "stretch", padding: 0, width: LIST_WIDTH, height: LIST_HEIGHT },
    [],
  );

  const iconsOverlay = custom((surface) => drawIconsInto(surface), { overlay: true });
  const root = panel({ direction: "column", gap: 6, align: "stretch" }, [title, emptyLbl, visibleRows, iconsOverlay]);

  const barFillColors = new Map<number, string>();
  const rowsByRootId = new Map<number, OfferRowNodes>();

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }

  function syncVisibleRows(): void {
    computeScrollContent(vp, undefined, { direction: "column", gap: 0 });
    vp.rect = { x: visibleRows.rect.x, y: visibleRows.rect.y, width: LIST_WIDTH, height: LIST_HEIGHT };
    clampScroll(vp);

    const { x: vpX, y: vpY, width: vpW, height: vpH } = vp.rect;
    const ox = vpX - vp.scrollOffset.x;
    const oy = vpY - vp.scrollOffset.y;

    const visible: ContainerNode[] = [];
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
      if (translated.y + translated.height > vpY + vpH && visible.length > 0) break;
      translateSubtree(child, ox, oy);
      visible.push(child as ContainerNode);
    }

    if (visibleRows.children.length !== visible.length || visibleRows.children.some((c, i) => c !== visible[i])) {
      changed = true;
    }
    visibleRows.children = visible;
  }

  function refresh(offers: ReadonlyArray<SlateEntry>): boolean {
    changed = false;

    const hasOffers = offers.length > 0;
    if (emptyLbl.opacity !== (hasOffers ? 0 : 1)) changed = true;
    emptyLbl.opacity = hasOffers ? 0 : 1;

    const currentIds = new Set(offers.map((o) => o.offerId));
    for (const [id, row] of rowCache) {
      if (!currentIds.has(id)) {
        rowCache.delete(id);
        rowsByRootId.delete(row.root.id);
        barFillColors.delete(row.barFill.id);
        changed = true;
      }
    }

    for (const offer of offers) {
      let row = rowCache.get(offer.offerId);
      if (row === undefined) {
        row = buildOfferRow();
        rowCache.set(offer.offerId, row);
        rowsByRootId.set(row.root.id, row);
        changed = true;
      }

      row.iconCrop = offer.crop;
      setText(row.nameLbl, capitalize(offer.crop));
      setText(row.priceLbl, `${offer.unitPrice}g`);
      setText(row.stockLbl, `${offer.remaining}/${offer.quantity} left`);

      const pct = offer.quantity > 0 ? Math.round((offer.remaining / offer.quantity) * 100) : 0;
      const fillWidth = Math.round((BAR_WIDTH * Math.max(0, Math.min(100, pct))) / 100);
      if (row.barFill.layout.width !== fillWidth) {
        row.barFill.layout = { ...row.barFill.layout, width: fillWidth };
        changed = true;
      }
      barFillColors.set(row.barFill.id, barColor(pct));
    }

    const nextChildren = offers.map((o) => rowCache.get(o.offerId)!.root);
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

  function drawIconsInto(surface: UISurface): void {
    for (const row of visibleRows.children as ContainerNode[]) {
      const nodes = rowsByRootId.get(row.id);
      if (nodes === undefined) continue;

      if (nodes.iconCrop !== "") {
        const { x, y } = row.rect;
        try {
          const atlasId = frameToAtlasId(iconFrameFor(nodes.iconCrop));
          surface.sprite(x, y + 2, ICON_SIZE, ICON_SIZE, atlasId, iconFrameFor(nodes.iconCrop));
        } catch {
          // No atlas frame for this crop — leave the icon column blank (no ASCII fallback glyph
          // exists for crop icons in this panel).
        }
      }

      const fillColor = barFillColors.get(nodes.barFill.id) ?? EDG.green;
      const { x: fx, y: fy, width: fw, height: fh } = nodes.barFill.rect;
      if (fw > 0) surface.rect(fx, fy, fw, fh, fillColor);
    }
  }

  return { root, refresh, wheel };
}
