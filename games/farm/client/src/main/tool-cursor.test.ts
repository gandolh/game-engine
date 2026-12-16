import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { CropKind, HotbarToolKind, Inventory, ItemRef, ResourceInventory } from "@farm/sim-core/components";
import { FISH_KINDS } from "@farm/sim-core/components/fish";
import { CROP_SELL_PRICE, FRUIT_SELL_PRICE, PRODUCT_SELL_PRICE } from "@farm/sim-core/economy";
import { resolveItem } from "@farm/sim-core/systems/player-control";
import { cursorFile, toolCursor } from "./tool-cursor";

const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "public");

const TOOLS = { can: true, hoe: true, axe: true, pickaxe: true, "fishing-rod": true } satisfies Record<
  HotbarToolKind,
  true
>;
const RESOURCES = { wood: 0, stone: 0, ironOre: 0, geodes: 0 } satisfies ResourceInventory;
const CROPS = Object.keys(CROP_SELL_PRICE) as CropKind[];

function everyItem(): ItemRef[] {
  return [
    ...(Object.keys(TOOLS) as HotbarToolKind[]).map((tool): ItemRef => ({ kind: "tool", tool })),
    ...CROPS.flatMap((crop): ItemRef[] => [
      { kind: "seed", crop },
      { kind: "crop", crop },
    ]),
    ...FISH_KINDS.map((fish): ItemRef => ({ kind: "fish", fish })),
    ...(Object.keys(RESOURCES) as (keyof ResourceInventory)[]).map((resource): ItemRef => ({
      kind: "resource",
      resource,
    })),
    ...(Object.keys(PRODUCT_SELL_PRICE) as (keyof typeof PRODUCT_SELL_PRICE)[]).map((product): ItemRef => ({
      kind: "product",
      product,
    })),
    ...(Object.keys(FRUIT_SELL_PRICE) as (keyof typeof FRUIT_SELL_PRICE)[]).map((fruit): ItemRef => ({
      kind: "fruit",
      fruit,
    })),
    { kind: "goldenBeans" },
  ];
}

const counts = Object.fromEntries(CROPS.map((c) => [c, 0])) as Record<CropKind, number>;
const INVENTORY: Inventory = { gold: 0, crops: counts, seeds: counts };

describe("tool cursors are cooked files", () => {
  it("has a cooked cursor for every item frame the hotbar can show", () => {
    const frames = new Set(everyItem().map((ref) => resolveItem(ref, INVENTORY, RESOURCES).frame));
    frames.delete("");
    const missing = [...frames].filter((frame) => !existsSync(join(PUBLIC_DIR, cursorFile(frame))));
    expect(frames.size).toBeGreaterThan(25);
    expect(missing, `frames with no file in public/cursors (run npm run atlas)`).toEqual([]);
  });

  it("points the CSS cursor at the file under the deployed base, hotspot at its centre", () => {
    expect(toolCursor("tool/hoe", "/farm-valley/")).toBe("url(/farm-valley/cursors/tool-hoe.png) 16 16, crosshair");
    expect(toolCursor("crop/winter-squash/seed", "/")).toBe(
      "url(/cursors/crop-winter-squash-seed.png) 16 16, crosshair",
    );
  });

  it("keeps the default cursor for a slot with no frame", () => {
    expect(toolCursor("", "/")).toBe("default");
    expect(toolCursor(undefined, "/")).toBe("default");
  });
});
