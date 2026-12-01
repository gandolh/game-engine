import { EDG } from "@engine/core";
import { box, clickSlopPx, custom, label, panel, pastSlop } from "@engine/ui";
import type { ContainerNode, LabelNode, UISurface } from "@engine/ui";
import { frameToAtlasId } from "@farm/sim-core/render-systems";
import type { PlayerHotbar, HotbarSlotState } from "@farm/sim-core/snapshot";

const HOTBAR_SLOT_COUNT = 8;

const SLOT_WIDTH = 64;
const SLOT_HEIGHT = 70;
const ICON_SIZE = 26;

interface SlotEls {
  readonly root: ContainerNode;
  readonly badge: LabelNode;
  readonly glyph: LabelNode;
  readonly caption: LabelNode;
  readonly count: LabelNode;
  iconFrame: string;
  selected: boolean;
}

export interface HotbarActions {
  canvas: HTMLCanvasElement;
  swapSlots(from: number, to: number): void;
  isOwner(): boolean;
}

export interface Hotbar {
  readonly root: ContainerNode;
  refresh(state: PlayerHotbar | null): boolean;
  destroy(): void;
}

function setText(lbl: LabelNode, text: string): boolean {
  if (lbl.text === text) return false;
  lbl.text = text;
  return true;
}
function setColor(lbl: LabelNode, color: string): void {
  if (lbl.color !== color) lbl.color = color;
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

function buildSlot(index: number): SlotEls {
  const badge = label(`${index + 1}`, { color: EDG.slate, scale: 1 });
  const glyph = label("", {
    color: EDG.silver,
    layout: { width: ICON_SIZE, height: ICON_SIZE },
  });
  const caption = label("", { color: EDG.steel });
  const count = label("", { color: EDG.silver });

  const root = box(
    {
      direction: "column",
      align: "center",
      gap: 1,
      width: SLOT_WIDTH,
      height: SLOT_HEIGHT,
      padding: { top: 3, right: 2, bottom: 3, left: 2 },
    },
    [badge, glyph, caption, count],
  );
  root.background = true;

  return { root, badge, glyph, caption, count, iconFrame: "", selected: false };
}

export function createHotbar(actions: HotbarActions): Hotbar {
  const { canvas, swapSlots, isOwner } = actions;
  const slots: SlotEls[] = [];
  for (let i = 0; i < HOTBAR_SLOT_COUNT; i++) slots.push(buildSlot(i));

  const overlay = custom(
    (surface) => {
      drawIconsInto(surface);
      drawGhostInto(surface);
    },
    { overlay: true },
  );
  const root = panel({ direction: "row", align: "end", gap: 5, padding: 6 }, [...slots.map((s) => s.root), overlay]);

  let changed = false;
  let firstRefresh = true;

  let dragFrom: number | null = null;
  let dragActive = false;
  let pressX = 0,
    pressY = 0,
    pressSlop = 0,
    dragX = 0,
    dragY = 0;

  function refresh(state: PlayerHotbar | null): boolean {
    changed = false;

    if (state === null) {
      for (const s of slots) {
        if (s.root.opacity !== 0) changed = true;
        s.root.opacity = 0;
      }
      const result = changed || firstRefresh;
      firstRefresh = false;
      return result;
    }

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i]!;
      if (s.root.opacity !== 1) changed = true;
      s.root.opacity = 1;

      const slot: HotbarSlotState | undefined = state.slots[i];
      if (slot === undefined) {
        if (setText(s.glyph, "")) changed = true;
        if (setText(s.caption, "")) changed = true;
        if (setText(s.count, "")) changed = true;
        s.iconFrame = "";
        s.selected = false;
        continue;
      }

      const selected = i === state.selected;
      const dim = !slot.available && !selected;
      s.selected = selected;

      if (hasSpriteFrame(slot.frame)) {
        s.iconFrame = slot.frame;
        if (setText(s.glyph, "")) changed = true;
      } else {
        s.iconFrame = "";
        if (setText(s.glyph, slot.glyph)) changed = true;
      }
      if (setText(s.caption, slot.label)) changed = true;
      if (setText(s.count, slot.text)) changed = true;

      setColor(s.badge, EDG.slate);
      setColor(s.caption, dim ? EDG.slate : EDG.steel);
      setColor(s.count, dim ? EDG.slate : EDG.silver);

      s.root.opacity = dim ? 0.45 : 1;
    }

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  function drawIconsInto(surface: UISurface): void {
    const SELECTED_BORDER = 2;
    for (const s of slots) {
      if (s.root.opacity === 0) continue;

      if (s.selected) {
        const { x, y, width, height } = s.root.rect;
        surface.rect(x, y, width, SELECTED_BORDER, EDG.gold);
        surface.rect(x, y + height - SELECTED_BORDER, width, SELECTED_BORDER, EDG.gold);
        surface.rect(x, y, SELECTED_BORDER, height, EDG.gold);
        surface.rect(x + width - SELECTED_BORDER, y, SELECTED_BORDER, height, EDG.gold);
      }

      if (s.iconFrame === "") continue;
      const { x, y, width } = s.glyph.rect;
      const ix = x + Math.max(0, (width - ICON_SIZE) / 2);
      let atlasId: string;
      try {
        atlasId = frameToAtlasId(s.iconFrame);
      } catch {
        continue;
      }
      surface.sprite(ix, y, ICON_SIZE, ICON_SIZE, atlasId, s.iconFrame);
    }
  }

  function eventToCssPx(e: MouseEvent): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function slotIndexAt(x: number, y: number): number | null {
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i]!;
      if (s.root.opacity === 0) continue;
      const { x: rx, y: ry, width, height } = s.root.rect;
      if (x >= rx && x < rx + width && y >= ry && y < ry + height) return i;
    }
    return null;
  }

  function drawGhostInto(surface: UISurface): void {
    if (!dragActive || dragFrom === null) return;
    const s = slots[dragFrom];
    if (s === undefined || s.iconFrame === "") return;
    let atlasId: string;
    try {
      atlasId = frameToAtlasId(s.iconFrame);
    } catch {
      return;
    }
    surface.sprite(dragX - ICON_SIZE / 2, dragY - ICON_SIZE / 2, ICON_SIZE, ICON_SIZE, atlasId, s.iconFrame);
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.button !== 0 || !isOwner()) return;
    const { x, y } = eventToCssPx(e);
    const idx = slotIndexAt(x, y);
    if (idx === null) return;
    const s = slots[idx]!;
    if (s.iconFrame === "" && s.glyph.text === "") return;
    dragFrom = idx;
    dragActive = false;
    pressX = x;
    pressY = y;
    pressSlop = clickSlopPx(e.pointerType);
    dragX = x;
    dragY = y;
  }

  function onPointerMove(e: PointerEvent): void {
    if (dragFrom === null) return;
    const { x, y } = eventToCssPx(e);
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
    if (!wasDragging) return;
    e.stopImmediatePropagation();
    const { x, y } = eventToCssPx(e);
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

  function destroy(): void {
    window.removeEventListener("pointerdown", onPointerDown, { capture: true });
    window.removeEventListener("pointermove", onPointerMove, { capture: true });
    window.removeEventListener("pointerup", onPointerUp, { capture: true });
    window.removeEventListener("pointercancel", onPointerCancel, { capture: true });
  }

  return { root, refresh, destroy };
}
