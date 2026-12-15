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
