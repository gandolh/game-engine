import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createRng, type RendererLike } from "@engine/core";
import { TILE, type Sprite } from "@engine/core/render";
import type { SnapshotMeet, SnapshotSprite } from "../snapshot";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../world/world-dims";
import { pushSnapshotSprites, RENDERER_CULL_MARGIN, SNAPSHOT_CULL_MARGIN, type WorldRect } from "./snapshot-sprites";

const WORLD_W = WORLD_WIDTH * TILE;
const WORLD_H = WORLD_HEIGHT * TILE;
/** Juice's largest screen shake (MAX_SHAKE_PX in the client's juice.ts), in world units. */
const MAX_SHAKE = 3;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

type Drawn = { kind: "sprite"; sprite: Sprite } | { kind: "shadow"; x: number; y: number; rx: number; ry: number };

/** Applies WebGl2Renderer's own cull (`push()` box test, `pushShadow()` point test) and records what survives. */
function cullingRenderer(cull: Box): { renderer: RendererLike; drawn: Drawn[]; attempts: () => number } {
  const drawn: Drawn[] = [];
  let attempts = 0;
  const fake = {
    push(sprite: Sprite): void {
      attempts++;
      const halfW = sprite.width / 2;
      const halfH = sprite.height / 2;
      if (
        sprite.x + halfW < cull.left ||
        sprite.x - halfW > cull.right ||
        sprite.y + halfH < cull.top ||
        sprite.y - halfH > cull.bottom
      )
        return;
      drawn.push({ kind: "sprite", sprite });
    },
    pushShadow(x: number, y: number, rx: number, ry: number): void {
      attempts++;
      if (x < cull.left || x > cull.right || y < cull.top || y > cull.bottom) return;
      drawn.push({ kind: "shadow", x, y, rx, ry });
    },
  };
  return { renderer: fake as unknown as RendererLike, drawn, attempts: () => attempts };
}

/** Farm's camera spans the whole world at zoom 1 (CAMERA_CONFIG in the client's config.ts). */
function cameraBox(cx: number, cy: number, zoom: number): Box {
  const halfX = WORLD_W / zoom / 2;
  const halfY = WORLD_H / zoom / 2;
  return { left: cx - halfX, right: cx + halfX, top: cy - halfY, bottom: cy + halfY };
}

/** The renderer's cull box: the camera box at `beginFrame`, widened by its CULL_MARGIN. */
function rendererCull(camera: Box): Box {
  return {
    left: camera.left - RENDERER_CULL_MARGIN,
    right: camera.right + RENDERER_CULL_MARGIN,
    top: camera.top - RENDERER_CULL_MARGIN,
    bottom: camera.bottom + RENDERER_CULL_MARGIN,
  };
}

/** The view rect `render-loop.ts` passes: the camera box widened by a tile. */
function frameView(camera: Box): WorldRect {
  return { left: camera.left - TILE, right: camera.right + TILE, top: camera.top - TILE, bottom: camera.bottom + TILE };
}

let nextId = 1;
/** One of every kind of snapshot sprite at (x, y): each kind draws a different set of things around its position. */
function kindsAt(x: number, y: number): SnapshotSprite[] {
  const base = { x, y, rotation: 0, layer: 10, alpha: 1, interpolate: false, action: null, label: null };
  const id = (): number => nextId++;
  return [
    { ...base, id: null, frame: "decoration/rock" },
    { ...base, id: null, frame: "structure/tree" },
    { ...base, id: null, frame: "crop/wheat/mature" },
    // A fishing spot's animation phase comes from its tile, which is never negative in the world.
    ...(x >= 0 && y >= 0 ? [{ ...base, id: null, frame: "structure/fishing-spot" }] : []),
    { ...base, id: id(), interpolate: true, frame: "farmer/ada", facing: "down" },
    { ...base, id: id(), interpolate: true, frame: "farmer/ada", facing: "side", moving: true, flipX: true },
    { ...base, id: id(), interpolate: true, frame: "farmer/ada", action: "till" },
    { ...base, id: id(), interpolate: true, frame: "farmer/ada", action: "chop-tree" },
    { ...base, id: id(), interpolate: true, frame: "farmer/ada", bubble: "indicator/coin" },
    { ...base, id: id(), interpolate: true, frame: "farmer/ada", z: 0.5 },
    { ...base, id: id(), interpolate: true, frame: "farmer/ada", z: 4, bubble: "indicator/coin" },
    { ...base, id: id(), frame: "npc/crab", healthFrac: 0.6 },
    { ...base, id: id(), frame: "npc/crab", healthFrac: 0, bubble: "indicator/heart" },
  ];
}

/** Sprites spread over the whole world and a little past it. */
function spread(count: number): SnapshotSprite[] {
  const rng = createRng(67);
  const out: SnapshotSprite[] = [];
  while (out.length < count) {
    out.push(...kindsAt(rng.range(-3 * TILE, WORLD_W + 3 * TILE), rng.range(-3 * TILE, WORLD_H + 3 * TILE)));
  }
  return out;
}

/** Every kind, every pixel, across each edge of a cull box, from 6 tiles outside to 2 tiles inside it. */
function edgeBands(cull: Box): SnapshotSprite[] {
  const out: SnapshotSprite[] = [];
  const midX = Math.max(0, Math.min(WORLD_W, (cull.left + cull.right) / 2));
  const midY = Math.max(0, Math.min(WORLD_H, (cull.top + cull.bottom) / 2));
  for (let d = -6 * TILE; d <= 2 * TILE; d++) {
    out.push(...kindsAt(cull.left - d, midY), ...kindsAt(cull.right + d, midY));
    out.push(...kindsAt(midX, cull.top - d), ...kindsAt(midX, cull.bottom + d));
    out.push(...kindsAt(cull.left - d, cull.top - d), ...kindsAt(cull.right + d, cull.bottom + d));
  }
  return out;
}

function meetsFor(sprites: readonly SnapshotSprite[]): {
  meets: SnapshotMeet[];
  positions: Map<number, { x: number; y: number }>;
} {
  const meets: SnapshotMeet[] = [];
  const positions = new Map<number, { x: number; y: number }>();
  for (const s of sprites) {
    if (s.id === null || !s.frame.startsWith("farmer/")) continue;
    positions.set(s.id, { x: s.x, y: s.y });
    if (s.id % 7 === 0) meets.push({ farmerId: s.id });
  }
  return { meets, positions };
}

// Mid-swing for half the farmers (the action pop scales them by 1.1) and mid-bob for the idle ones.
const NOW_MS = 3 * 220 + 50;

function run(sprites: SnapshotSprite[], cull: Box, view: WorldRect | undefined): { drawn: Drawn[]; attempts: number } {
  const { meets, positions } = meetsFor(sprites);
  const r = cullingRenderer(cull);
  pushSnapshotSprites(r.renderer, sprites, meets, positions, NOW_MS, "autumn", 5, view);
  return { drawn: r.drawn, attempts: r.attempts() };
}

const ZOOMS = [3, 1, 0.5] as const;
const PLACES = [
  { name: "the centre", x: WORLD_W / 2, y: WORLD_H / 2 },
  { name: "a corner", x: 0, y: 0 },
  { name: "an edge", x: WORLD_W, y: WORLD_H / 2 },
] as const;
// The renderer takes its cull box at `beginFrame`, before juice adds its shake to the camera; the view comes after.
const SHAKES = [
  { x: 0, y: 0 },
  { x: MAX_SHAKE, y: -MAX_SHAKE },
  { x: -MAX_SHAKE, y: MAX_SHAKE },
] as const;

describe("pushSnapshotSprites' early cull", () => {
  const world = spread(6000);

  for (const zoom of ZOOMS) {
    for (const place of PLACES) {
      it(`keeps exactly the renderer's survivors, in order, at zoom ${zoom} at ${place.name}`, () => {
        for (const shake of SHAKES) {
          const cull = rendererCull(cameraBox(place.x, place.y, zoom));
          const view = frameView(cameraBox(place.x + shake.x, place.y + shake.y, zoom));
          const sprites = [...world, ...edgeBands(cull)];

          const without = run(sprites, cull, undefined);
          const withView = run(sprites, cull, view);

          expect(withView.drawn.length).toBeGreaterThan(0);
          expect(withView.drawn).toEqual(without.drawn);
          expect(withView.attempts).toBeLessThanOrEqual(without.attempts);
          // At the default zoom the view holds a ninth of the world, so most of the world's sprites go unprepared.
          if (zoom === 3) {
            expect(run(world, cull, view).attempts).toBeLessThan(run(world, cull, undefined).attempts / 4);
          }
        }
      });
    }
  }

  it("needs more than the renderer's margin: some sprites outside the cull box still draw something in it", () => {
    const cull = rendererCull(cameraBox(WORLD_W / 2, WORLD_H / 2, 3));
    const reaching = edgeBands(cull).filter(
      (s) =>
        (s.x < cull.left || s.x > cull.right || s.y < cull.top || s.y > cull.bottom) &&
        run([s], cull, undefined).drawn.length > 0,
    );
    expect(reaching.length).toBeGreaterThan(0);
    const furthest = Math.max(
      ...reaching.map((s) => Math.max(cull.left - s.x, s.x - cull.right, cull.top - s.y, s.y - cull.bottom)),
    );
    expect(furthest).toBeLessThanOrEqual(SNAPSHOT_CULL_MARGIN - RENDERER_CULL_MARGIN);
  });

  it("pushes everything for the renderer to cull when no view is given", () => {
    const sprites = kindsAt(-10_000, -10_000);
    const everything: Box = { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity };
    expect(run(sprites, everything, undefined).drawn.length).toBeGreaterThan(sprites.length);
  });

  it("uses the renderer's own cull margin", () => {
    const source = readFileSync(
      new URL("../../../../../engine/core/src/render/webgl2/renderer.ts", import.meta.url),
      "utf8",
    );
    expect(source).toMatch(new RegExp(`const CULL_MARGIN = ${RENDERER_CULL_MARGIN};`));
  });
});
