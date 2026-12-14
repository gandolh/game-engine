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

## Outcome (2026-12-14)

`followTarget(iso, x, y)` in `games/citadel/client/src/main/follow.ts` is `iso.tileCenterToIso(x, y)` through `clampCenterToMap`; the `followId` block in `render-loop.ts` smooths the camera towards it as before (`expSmooth`, rate 6). The clamp is a no-op for any Citadel villager on the map, so the "usual bounds" decision costs nothing.

- `follow.test.ts`: for six tiles (the four corners, an interior tile, a fractional one) the target is within one pixel of the sprite's drawn centre, taken from `villagerQuad` and `iso.isoPointBox` (the calls `pushScene` makes), and it is far from the old flat-map position. The sprite's own gait and mood offsets are animation and are left out.
- **Browser walk** (dev server + headless Chromium at 1280x720, `?cozy`, the dev hook `window.__citadel`; sampled once a second for 60 s each, no screenshots): the Citadel villager's screen position against the canvas centre. 1x: median 0 px, max 28 px. 4x (zoom 3.8, the wheel's reachable step): median 0 px, max 63 px. The maxima are the sim position stepping a tile before the drawn sprite catches up (a tile is about 64 px at 4x); the old target put the camera hundreds of pixels away. After the click the offset fell from 45 px to 10 px in 200 ms.
- **Not walked:** the first Citadel villager of a Cozy game stands inside a farm for minutes (a Citadel villager at work is not drawn), and a click there opens the farm's inspect panel, so the walk followed Citadel villager 2 once it stood on a free tile. A villager near the map's edge: the three Cozy Citadel villagers never came within 90 tiles of an edge, so that walk was skipped; the corners are covered by the unit test. Dragging: the right-button pan does not end a follow today (only a click on empty ground, Escape and the build tools do), and this change does not touch it, so it was not walked.

**Owner steps:** `node cli.ts citadel deploy` from the vps-deploy checkout (static client; the multiplayer server is not deployed).
