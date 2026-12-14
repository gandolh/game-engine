import { describe, it, expect, vi } from "vitest";
import { makeIso } from "../render/iso";
import { villagerQuad } from "../render/quads";
import type { VillagerSnapshot } from "@citadel/sim-core";
import { followTarget } from "./follow";

vi.mock("./dom", () => ({ villagerA11yMount: null }));

describe("followTarget", () => {
  const iso = makeIso(192, 192);
  const tiles: [number, number][] = [
    [0, 0],
    [191, 0],
    [0, 191],
    [191, 191],
    [96, 40],
    [12.5, 150.25],
  ];

  it("is the point the Citadel villager's sprite is drawn at, within a pixel", () => {
    for (const [x, y] of tiles) {
      const v = { id: 1, job: "farmer", x, y } as unknown as VillagerSnapshot;
      const size = villagerQuad(v).width;
      const box = iso.isoPointBox(x + 0.5, y + 0.5, size);
      const drawnX = box.x + box.width / 2;
      const drawnY = box.y + box.height / 2;
      const t = followTarget(iso, x, y);
      expect(Math.abs(t.x - drawnX)).toBeLessThanOrEqual(1);
      expect(Math.abs(t.y - drawnY)).toBeLessThanOrEqual(1);
    }
  });

  it("is not the flat-map position the camera used to chase", () => {
    const t = followTarget(iso, 96, 40);
    expect(Math.abs(t.x - (96 * 16 + 8))).toBeGreaterThan(50);
  });
});
