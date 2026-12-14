# Task 60: Citadel's camera follows the villager it was told to follow

**Depends on:** nothing.

**Builder:** Sonnet: one wrong coordinate, with a test.

**Before you start:** run `brief-board guide`.

## Context

In Citadel, clicking a villager opens the follow panel, and then the camera slides away from the town and stops over empty grass. It should keep that Citadel villager in the middle of the screen. The camera is sent to the villager's place on a flat map, while the world is drawn at an angle.

## Why (read 2026-12-12)

`games/citadel/client/src/main/render-loop.ts`, the `followId !== null` block, sets the camera towards `fp.x * TILE_SIZE + TILE_SIZE / 2` and the same for `y`. Every other camera move goes through the projection first: `boot.ts:45` uses `iso.tileCenterToIso`, and `boot.ts:58`, `sim-client.ts` and `minimap-wiring.ts` use `iso.tileToIso`.

## Decisions

All settled. None is open.

- **The target is `iso.tileCenterToIso(fp.x, fp.y)`**, smoothed as today (`expSmooth`, rate 6). Nothing else about following changes.
- **The target becomes a small pure function** in `follow.ts`, so a test can check it without a canvas.
- **The map's edge:** the camera's usual bounds apply, so near the edge the villager may sit off the middle but stays on screen.

## Files you OWN

- `games/citadel/client/src/main/render-loop.ts` (that block), `games/citadel/client/src/main/follow.ts` and a test beside it
- `corpus/todos/2026-12-11-citadel-follow-camera-leaves-the-villager.md`, `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `engine/`, the other games, the panel's look

## Acceptance

- The test: for a few tiles, a corner included, the target equals the point the villager's sprite is drawn at, within one pixel.
- In the browser, a Cozy game: follow the first villager at 1x and at 4x for a minute; it stays in the middle, and on screen near the map's edge. Dragging the camera still ends the follow if it does today.
- `npm run check` passes.

## Owner steps

- Deploy the games.
