# Task 67: Farm culls a snapshot sprite before it prepares it

**Origin:** the first-load reading of 2026-12-15 ([first-load.md](../../wiki/first-load.md),
[the verify folder](../../verify/2026-12-15-farm-first-load/README.md)). A light optimization under the owner's rule of
2026-11-23 ([decisions.md](../../wiki/decisions.md) → Frame budget).

**Builder:** Sonnet ([routing.md](../../routing.md)).

**Depends on:** none.

**Before you start:** run `brief-board guide`.

## Context

Farm already skips sprites the camera can't see, but only at the last moment: it prepares every sprite in the
snapshot first, then the renderer throws most of them away. At the default zoom the screen shows about 27×17 of the
world's 240×240 tiles, so most of that preparation is wasted. Culling first is the usual order in games.

`pushSnapshotSprites` (`games/farm/sim-core/src/render-systems/snapshot-sprites.ts`) runs once a frame from
`render-loop.ts`, inside the `pushSprites` timer. For every sprite it calls `resolveFrameAndBob` (which may call
`seasonalTreeFrame`), pushes a shadow for an entity, tests the frame name for foliage sway, builds a new sprite
object with spreads, looks up `frameToAtlasId`, and pushes a speech bubble or a health bar when there is one. Then
the renderer's `push()` and `pushShadow()` (`engine/core/src/render/webgl2/renderer.ts`) drop whatever falls outside
the camera box widened by `CULL_MARGIN` (32 px). The frame already has the view rect in world pixels: `render-loop.ts`
computes `viewLeft`, `viewRight`, `viewTop` and `viewBottom` and hands them to the water decor, the weather and the
ambient layer.

## What is known

- **The 4× profile of steady play at the default zoom** (`steady.mjs`): `pushSnapshotSprites` is 20.3% of the frame,
  with 11.3% self time, `resolveFrameAndBob` 5.3%, `seasonalTreeFrame` 3.2%, `frameToAtlasId` 2.1%.
- **The bench at 4×**: `pushSprites` mean 14.5 ms, p95 28.4 ms; 1,929 sprites drawn a frame on average, 4,621 at
  p95. The bench also sweeps at the widest zoom (0.5), where the view covers about 160×100 tiles.
- The kelp, fish and other water decor already test the view first.

## Decisions

All settled. None is open.

- **The test comes first.** `pushSnapshotSprites` takes the frame's view rect and skips a sprite before any other
  work when its position lies outside that rect widened by a margin.
- **The margin covers everything drawn for the sprite**: its scaled size, its z lift, its bob, its sway, the bubble
  a tile above, the health bar and the shadow, plus the renderer's `CULL_MARGIN`. Work it out from the code and keep
  it generous: drawing a few extra sprites costs little, losing a visible one is a bug. The test below decides.
- **The same draws as today.** The sprites and shadows that survive the renderer's own cull must be exactly today's,
  in the same order. The renderer keeps its cull in `push()` and `pushShadow()`, since every other caller relies on it.
- **Only the snapshot sprites.** Leave `pushOccluderSprites`, `pushBuildingSprites` and `pushBridgeSprites` alone. The
  outcome says whether they also prepare before the renderer culls, as a lead for a later brief.

## Files you OWN

- `games/farm/sim-core/src/render-systems/snapshot-sprites.ts` and its test
- `games/farm/client/src/main/render-loop.ts`, only to pass the view rect
- `corpus/verify/` (a new dated folder), `corpus/wiki/first-load.md`, `corpus/log.md`

## Files you must NOT touch

- The renderer and its cull, the other push functions named above, the sim's systems and the snapshot itself
- Citadel, Hollow, MateQuest

## Steps

1. Take the "before": the bench at 4× twice (the verify folder's `bench-4x.mjs` on a local production build). Write
   down the `pushSprites` mean and p95.
2. Write the test before the change: a fake renderer that applies the renderer's box test to `push()` and
   `pushShadow()` and records what survives; a sprite set spread over the whole map (built from a short headless run's
   snapshot, or generated, with scaled sprites, z, bubbles, health bars and farmers among them); views at zoom 3, 1
   and 0.5 at the centre, at a corner and at an edge.
3. Add the early test and pass the view from the frame.
4. Take the "after" the same way.

## Acceptance

- The test shows the surviving sprites and shadows identical, in the same order, with and without the early test,
  for every view in it.
- The bench's `pushSprites` mean at 4× is at least 20% lower in both "after" runs than the lower of the two "before"
  runs.
- `npm run check` passes.

## Owner steps

- Deploy Farm from the vps-deploy checkout: `node cli.ts farm-valley deploy` (the render systems run only in the
  client).

## Outcome (2026-12-16)

Built as written (commit `9fc0076`). The bar is met; the numbers are in
[verify/2026-12-16-farm-first-load-fixes/](../../verify/2026-12-16-farm-first-load-fixes/README.md).

- **The early test.** `pushSnapshotSprites` takes an optional `view` (a `WorldRect` in world pixels) as its last
  argument, and `render-loop.ts` passes the rect it already builds for the decor and the weather (the camera box
  widened by a tile). A sprite is skipped before `resolveFrameAndBob` when its position lies more than
  `SNAPSHOT_CULL_MARGIN` outside the view. That margin is `SPRITE_REACH` (two tiles; the furthest thing a snapshot
  sprite draws is its bubble, 1.5 tiles above it) plus `RENDERER_CULL_MARGIN` (32, the renderer's `CULL_MARGIN`). A
  lifted sprite (`z > 0`) may also lie that much further below the view, since it is drawn higher. Without `view`
  nothing changes, and the meet markers are not culled early.
- **Brief 66's order.** Since brief 66 the renderer takes its cull box before juice adds its screen shake, and the
  view is computed after. The shake is at most 3 units, well inside the margin, and the test includes it.
- **Tests** (`snapshot-sprites.test.ts`, new). A fake renderer applies the renderer's own box test in `push()` and
  point test in `pushShadow()` and records what survives. 6,000 sprites of every kind spread over the world plus 1 px
  bands from 6 tiles outside to 2 inside each edge and corner of the cull box, at zoom 3, 1 and 0.5, at the centre, a
  corner and an edge, each with no shake and with ±3 units of shake: the survivors are identical, in the same order,
  with and without `view`. At zoom 3 the early test leaves fewer than a quarter of the world's pushes. A case shows
  that sprites outside the cull box do still draw into it (so the reach is needed) and that the furthest is within
  `SPRITE_REACH`. Another pins `RENDERER_CULL_MARGIN` to the renderer's source. Setting the reach to 0 or half a tile
  fails ten of the twelve cases; one tile fails the reach case.
- **The bench at 4×**, two runs each, back to back: `pushSprites` mean 3.00 / 2.99 ms before, 2.12 / 2.08 after,
  29% and 31% below the lower "before" (bar: 20%). p95 4.8 / 4.6 → 4.1 / 4.3 ms: the widest zoom, where little is
  culled, sets it. Sprites drawn a frame are the same (mean 2,251-2,292, p95 4,621-4,629, both sides).
- **The other three pushes** in the `pushSprites` timer all still prepare before the renderer culls, a lead for a
  later brief. `pushBridgeSprites` is the largest: for each of 1,074 bridge tiles it computes the sway and the rope's
  sag and moves three pooled sprites, 3,222 pushes a frame. `pushBuildingSprites` allocates a sprite and pushes a
  shadow for each of 39 big structures, with a seasonal frame and an atlas lookup each. `pushOccluderSprites` pushes 863
  sprites built once and cached, so it costs only the renderer's test per sprite.
- **Gate.** The full `npm run check` ran once here, after this brief, the last of 64-67, and passed (typecheck,
  lint, format, conventions and every workspace's tests).

**Owner steps:** from the vps-deploy checkout, `node cli.ts farm-valley deploy` (the render systems run only in the
client).
