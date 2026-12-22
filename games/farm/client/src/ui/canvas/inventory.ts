import { EDG } from "@engine/core";
import { box, clickSlopPx, custom, label, panel, pastSlop } from "@engine/ui";
import type { ContainerNode, LabelNode, UINode, UISurface } from "@engine/ui";
import { frameToAtlasId } from "@farm/sim-core/render-systems";
import type { PlayerInventory, ItemSlotState } from "@farm/sim-core/snapshot";
import type { UIHost, UIRootHandle } from "./ui-host";

const SLOT_WIDTH = 68;
// Room for a name of two lines, such as "Winter Squash".
const SLOT_HEIGHT = 68;
const SLOT_GAP = 5;
const ICON_SIZE = 30;
const SLOT_PADDING = { top: 3, right: 2, bottom: 3, left: 2 };

interface SlotEls {
  readonly root: ContainerNode;
  readonly glyph: LabelNode;
  readonly caption: LabelNode;
  readonly count: LabelNode;
  iconFrame: string;
  selected: boolean;
  inHotbar: boolean;
  filled: boolean;
}

export interface InventoryOptions {
  canvas: HTMLCanvasElement;
  host: UIHost;
  a11yMount?: HTMLElement | null;
  swapSlots(from: number, to: number): void;
  isOwner(): boolean;
}

export interface Inventory {
  getRoot(): ContainerNode | null;
  readonly rootHandle: UIRootHandle;
  refresh(inv: PlayerInventory | null): boolean;
  isOpen(): boolean;
  setOpen(v: boolean): void;
  toggle(): void;
  destroy(): void;
}

function setText(lbl: LabelNode, text: string): boolean {
  if (lbl.text === text) return false;
  lbl.text = text;
  return true;
}

function hasSpriteFrame(frame: string): boolean {
  if (frame === "") return false;
  try {
    frameToAtlasId(frame);
    return true;
  } catch {
    return false;
  }
}

function buildSlot(): SlotEls {
  const glyph = label("", { color: EDG.silver, layout: { width: ICON_SIZE, height: ICON_SIZE } });
  const caption = label("", { color: EDG.steel, maxWidth: SLOT_WIDTH - SLOT_PADDING.left - SLOT_PADDING.right });
  const count = label("", { color: EDG.silver });
  const root = box(
    {
      direction: "column",
      align: "center",
      gap: 1,
      width: SLOT_WIDTH,
      height: SLOT_HEIGHT,
      padding: SLOT_PADDING,
    },
    [glyph, caption, count],
  );
  root.background = true;
  return { root, glyph, caption, count, iconFrame: "", selected: false, inHotbar: false, filled: false };
}

function eventToCssPx(canvas: HTMLCanvasElement, e: MouseEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

export function createInventory(opts: InventoryOptions): Inventory {
  const { canvas, host, swapSlots, isOwner } = opts;

  const title = label("Inventory", { color: EDG.gold });
  const hint = label("Drag items to rearrange. The top row is the hotbar. E or Esc closes.", { color: EDG.slate });
  const gridBox = box({ direction: "column", gap: SLOT_GAP, align: "center" }, []);
  const iconsOverlay = custom(
    (surface) => {
      drawIconsInto(surface);
      drawGhostInto(surface);
    },
    { overlay: true },
  );
  const modal = panel({ direction: "column", gap: 8, align: "center", padding: 16 }, [
    title,
    gridBox,
    hint,
    iconsOverlay,
  ]);

  let open = false;
  const slots: SlotEls[] = [];
  let changed = false;
  let firstRefresh = true;

  let dragFrom: number | null = null;
  let dragActive = false;
  let dragX = 0;
  let dragY = 0;
  let pressX = 0;
  let pressY = 0;
  let pressSlop = 0;

  function getRoot(): ContainerNode | null {
    return open ? modal : null;
  }

  const rootHandle = host.registerRoot({
    getRoot,
    a11yMount: opts.a11yMount ?? null,
    a11yLabel: "Inventory",
  });

  function slotIndexAt(x: number, y: number): number | null {
    if (!open) return null;
    for (const [i, slot] of slots.entries()) {
      const { x: rx, y: ry, width, height } = slot.root.rect;
      if (x >= rx && x < rx + width && y >= ry && y < ry + height) return i;
    }
    return null;
  }

  function ensureSlots(n: number, columns: number): void {
    if (slots.length !== n) {
      slots.length = 0;
      for (let i = 0; i < n; i++) slots.push(buildSlot());
      changed = true;
    }
    const cols = Math.max(1, columns);
    const rows: UINode[] = [];
    for (let i = 0; i < slots.length; i += cols) {
      const rowSlots = slots.slice(i, i + cols).map((s) => s.root);
      rows.push(box({ direction: "row", gap: SLOT_GAP, align: "center" }, rowSlots));
    }
    if (gridBox.children.length !== rows.length) {
      gridBox.children = rows;
      changed = true;
    } else {
      gridBox.children = rows;
    }
  }

  function refresh(inv: PlayerInventory | null): boolean {
    changed = false;
    if (!open || inv === null) {
      const result = changed || firstRefresh;
      firstRefresh = false;
      return result;
    }

    ensureSlots(inv.slots.length, inv.hotbarSize);
    if (setText(title, `Inventory: ${inv.gold}g`)) changed = true;

    inv.slots.forEach((slot: ItemSlotState, i) => {
      const s = slots[i];
      if (s === undefined) return;
      const empty = slot.ref === null;
      const inHotbar = i < inv.hotbarSize;
      const selected = inHotbar && i === inv.selected;
      s.inHotbar = inHotbar;
      s.selected = selected;
      s.filled = !empty;

      if (!empty && hasSpriteFrame(slot.frame)) {
        s.iconFrame = slot.frame;
        if (setText(s.glyph, "")) changed = true;
      } else {
        s.iconFrame = "";
        if (setText(s.glyph, empty ? "" : slot.glyph)) changed = true;
      }
      if (setText(s.caption, slot.label)) changed = true;
      if (setText(s.count, slot.text)) changed = true;

      s.root.opacity = empty || (!slot.available && !selected) ? 0.5 : 1;
    });

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  function drawIconsInto(surface: UISurface): void {
    if (!open) return;
    const SELECTED_BORDER = 2;
    for (const s of slots) {
      const { x, y, width, height } = s.root.rect;
      if (s.selected) {
        surface.rect(x, y, width, SELECTED_BORDER, EDG.gold);
        surface.rect(x, y + height - SELECTED_BORDER, width, SELECTED_BORDER, EDG.gold);
        surface.rect(x, y, SELECTED_BORDER, height, EDG.gold);
        surface.rect(x + width - SELECTED_BORDER, y, SELECTED_BORDER, height, EDG.gold);
      }
      if (s.iconFrame === "") continue;
      const idx = slots.indexOf(s);
      if (dragActive && idx === dragFrom) continue;
      const { x: gx, y: gy, width: gw } = s.glyph.rect;
      const ix = gx + Math.max(0, (gw - ICON_SIZE) / 2);
      let atlasId: string;
      try {
        atlasId = frameToAtlasId(s.iconFrame);
      } catch {
        continue;
      }
      surface.sprite(ix, gy, ICON_SIZE, ICON_SIZE, atlasId, s.iconFrame);
    }
  }

  function drawGhostInto(surface: UISurface): void {
    if (!open || !dragActive || dragFrom === null) return;
    const s = slots[dragFrom];
    if (s === undefined || s.iconFrame === "") return;
    let atlasId: string;
    try {
      atlasId = frameToAtlasId(s.iconFrame);
    } catch {
      return;
    }
    surface.sprite(dragX - ICON_SIZE / 2, dragY - ICON_SIZE / 2, ICON_SIZE, ICON_SIZE, atlasId, s.iconFrame, 0.85);
  }

  function overModal(x: number, y: number): boolean {
    const { x: rx, y: ry, width, height } = modal.rect;
    return x >= rx && x < rx + width && y >= ry && y < ry + height;
  }

  function onPointerDown(e: PointerEvent): void {
    if (!open || e.button !== 0) return;
    const { x, y } = eventToCssPx(canvas, e);
    if (!overModal(x, y)) {
      setOpen(false);
      e.stopImmediatePropagation();
      return;
    }
    if (!isOwner()) return;
    const idx = slotIndexAt(x, y);
    if (idx === null || !slots[idx]?.filled) return;
    dragFrom = idx;
    dragActive = false;
    pressX = x;
    pressY = y;
    pressSlop = clickSlopPx(e.pointerType);
    dragX = x;
    dragY = y;
    e.stopImmediatePropagation();
  }

  function onPointerMove(e: PointerEvent): void {
    if (dragFrom === null) return;
    const { x, y } = eventToCssPx(canvas, e);
    dragX = x;
    dragY = y;
    if (!dragActive && pastSlop(x - pressX, y - pressY, pressSlop)) {
      dragActive = true;
    }
    if (dragActive) e.stopImmediatePropagation();
  }

  function onPointerUp(e: PointerEvent): void {
    if (dragFrom === null) return;
    const from = dragFrom;
    const wasDragging = dragActive;
    dragFrom = null;
    dragActive = false;
    if (e.button !== 0) return;
    e.stopImmediatePropagation();
    if (!wasDragging) return;
    const { x, y } = eventToCssPx(canvas, e);
    const to = slotIndexAt(x, y);
    if (to === null || to === from) return;
    if (isOwner()) swapSlots(from, to);
  }

  function onPointerCancel(): void {
    dragFrom = null;
    dragActive = false;
  }
  window.addEventListener("pointerdown", onPointerDown, { capture: true });
  window.addEventListener("pointermove", onPointerMove, { capture: true });
  window.addEventListener("pointerup", onPointerUp, { capture: true });
  window.addEventListener("pointercancel", onPointerCancel, { capture: true });

  function setOpen(v: boolean): void {
    open = v;
    if (!v) {
      dragFrom = null;
      dragActive = false;
    }
  }

  function destroy(): void {
    window.removeEventListener("pointerdown", onPointerDown, { capture: true });
    window.removeEventListener("pointermove", onPointerMove, { capture: true });
    window.removeEventListener("pointerup", onPointerUp, { capture: true });
    window.removeEventListener("pointercancel", onPointerCancel, { capture: true });
  }

  return {
    getRoot,
    rootHandle,
    refresh,
    isOpen: () => open,
    setOpen,
    toggle: () => setOpen(!open),
    destroy,
  };
}
