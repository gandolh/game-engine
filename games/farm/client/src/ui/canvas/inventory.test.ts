import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { computeLayout, resetNodeIds } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import type { RendererLike } from "@engine/core/render";
import { createInventory } from "./inventory";
import type { Inventory, InventoryOptions } from "./inventory";
import { createUIHost } from "./ui-host";
import type { PlayerInventory, ItemSlotState } from "@farm/sim-core/snapshot";

const built: Inventory[] = [];
let swaps: Array<[number, number]>;
let ownerFlag: boolean;

function makeRenderer(): RendererLike {
  return {
    beginUI() {},
    pushUI() {},
    endUI() {},
    addAtlas() {},
  } as unknown as RendererLike;
}

function makeInventory(overrides: Partial<InventoryOptions> = {}): Inventory {
  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    width: 800,
    height: 600,
    right: 800,
    bottom: 600,
    x: 0,
    y: 0,
    toJSON() {},
  });
  const host = createUIHost(makeRenderer(), canvas);
  const inv = createInventory({
    canvas,
    host,
    swapSlots: (from, to) => swaps.push([from, to]),
    isOwner: () => ownerFlag,
    ...overrides,
  });
  built.push(inv);
  return inv;
}

function makeSlot(overrides: Partial<ItemSlotState> = {}): ItemSlotState {
  return {
    ref: { kind: "seed", id: "wheat" } as unknown as ItemSlotState["ref"],
    label: "Wheat Seed",
    glyph: "W",
    frame: "",
    text: "x5",
    available: true,
    actionable: true,
    ...overrides,
  };
}

function makeInv(slots: ItemSlotState[], overrides: Partial<PlayerInventory> = {}): PlayerInventory {
  return { slots, hotbarSize: 8, selected: 0, gold: 100, ...overrides };
}

function firstSlotRoot(inv: Inventory): ContainerNode {
  const root = inv.getRoot()!;
  const gridBox = root.children[1] as ContainerNode;
  const firstRow = gridBox.children[0] as ContainerNode;
  return firstRow.children[0] as ContainerNode;
}

describe("createInventory", () => {
  beforeEach(() => {
    resetNodeIds();
    built.length = 0;
    swaps = [];
    ownerFlag = true;
  });
  afterEach(() => {
    for (const inv of built) inv.destroy();
  });

  it("first refresh (while open) reports changed and populates slot text", () => {
    const inv = makeInventory();
    inv.setOpen(true);
    const changed = inv.refresh(makeInv([makeSlot()]));
    expect(changed).toBe(true);

    const slotRoot = firstSlotRoot(inv);
    const [glyphLbl, captionLbl, countLbl] = slotRoot.children as [LabelNode, LabelNode, LabelNode];
    expect(glyphLbl.text).toBe("W");
    expect(captionLbl.text).toBe("Wheat Seed");
    expect(countLbl.text).toBe("x5");
  });

  it("wraps a long item name onto a second line, inside its cell", () => {
    const inv = makeInventory();
    inv.setOpen(true);
    inv.refresh(makeInv([makeSlot({ label: "Winter Squash" })]));
    computeLayout(inv.getRoot()!, 0, 0);

    const slot = firstSlotRoot(inv);
    const [, caption, count] = slot.children as [LabelNode, LabelNode, LabelNode];
    expect(caption.rect.height).toBe(20);
    expect(caption.rect.x).toBeGreaterThanOrEqual(slot.rect.x);
    expect(caption.rect.x + caption.rect.width).toBeLessThanOrEqual(slot.rect.x + slot.rect.width);
    expect(count.rect.y + count.rect.height).toBeLessThanOrEqual(slot.rect.y + slot.rect.height);
  });

  describe("icon/label overlap (regression)", () => {
    it("a filled slot's glyph node reserves a full ICON_SIZE x ICON_SIZE box, not just one text line", () => {
      const inv = makeInventory();
      inv.setOpen(true);
      inv.refresh(makeInv([makeSlot({ frame: "tool/hoe", glyph: "H" })]));

      const slotRoot = firstSlotRoot(inv);
      computeLayout(slotRoot, 0, 0);
      const glyphLbl = slotRoot.children[0] as LabelNode;

      expect(glyphLbl.text).toBe("");
      expect(glyphLbl.rect.height).toBeGreaterThanOrEqual(30);
    });

    it("the icon's reserved area never extends into the caption/count rows below it", () => {
      const inv = makeInventory();
      inv.setOpen(true);
      inv.refresh(makeInv([makeSlot({ frame: "tool/hoe", glyph: "H" })]));

      const slotRoot = firstSlotRoot(inv);
      computeLayout(slotRoot, 0, 0);
      const [glyphLbl, captionLbl, countLbl] = slotRoot.children as [LabelNode, LabelNode, LabelNode];
      const iconBottom = glyphLbl.rect.y + 30;

      expect(iconBottom).toBeLessThanOrEqual(captionLbl.rect.y);
      expect(iconBottom).toBeLessThanOrEqual(countLbl.rect.y);
    });

    it("a slot with no sprite frame still falls back to its ASCII glyph, unaffected by the fixed size", () => {
      const inv = makeInventory();
      inv.setOpen(true);
      inv.refresh(makeInv([makeSlot({ frame: "", glyph: "W" })]));

      const slotRoot = firstSlotRoot(inv);
      const glyphLbl = slotRoot.children[0] as LabelNode;
      expect(glyphLbl.text).toBe("W");
    });
  });

  it("grows/shrinks the slot pool to match the snapshot's slot count", () => {
    const inv = makeInventory();
    inv.setOpen(true);
    inv.refresh(makeInv([makeSlot(), makeSlot()]));
    const root = inv.getRoot()!;
    const gridBox = root.children[1] as ContainerNode;
    const total = gridBox.children.reduce((n, row) => n + row.children.length, 0);
    expect(total).toBe(2);
  });
});
