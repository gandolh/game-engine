# Task 66: A frame forces at most one page layout

**Origin:** the first-load reading of 2026-12-15 ([first-load.md](../../wiki/first-load.md),
[the verify folder](../../verify/2026-12-15-farm-first-load/README.md)). A light optimization under the owner's rule of
2026-11-23 ([decisions.md](../../wiki/decisions.md) → Frame budget).

**Builder:** Sonnet ([routing.md](../../routing.md)).

**Depends on:** none.

**Before you start:** run `brief-board guide`.

## Context

Farm draws into one canvas, and its only other DOM is a hidden accessibility mirror. Even so, the browser
recalculates the page's layout about four times every frame. The mirror touches the DOM every frame even when nothing
changed. Farm then asks for the canvas's size a dozen times per frame, and each ask after a DOM change makes the
browser lay the page out again on the spot. That is layout thrashing, and the cure is the browser's own rule: read
layout once, then write.

- **The mirror** (`engine/ui/src/a11y/mirror.ts`): `reconcile` ends each node with `parentEl.appendChild(entry.el)`,
  whether or not the element already sits there. Every `update` therefore moves every element and dirties the
  layout. Farm, Citadel, MateQuest and Hollow all use it.
- **The reads during a Farm frame:** `canvas.clientWidth`, `clientHeight` or `getBoundingClientRect()` in
  `games/farm/client/src/main/screen-to-tile.ts` (`worldPerCssX` and `worldPerCssY`, called once per world-anchored
  card through `worldToCanvasCss`), `render-ui-panels.ts`, `render-world-anchored-cards.ts`, `camera.ts`, `juice.ts`,
  `pip-farm-marker.ts` and `render-loop.ts`. The home and loading screens in `main.ts` read them in their own
  animation-frame loops. The renderer's `beginFrame` also reads the canvas size, to resize
  (`engine/core/src/render/webgl2/renderer.ts` and `engine/core/src/render/overlay-2d.ts`).

## What is known

- **Layouts**, unthrottled, 5 s of steady play (the verify folder's `layouts.mjs`): 3.86 and 3.90 layouts a frame and as
  many style recalculations, 2.3-2.6 ms of layout and 0.5-0.9 ms of style a frame.
- **Where it shows** in the 4× profile of steady play (`steady.mjs`): `worldPerCssX`, a single division, has 6.7% of
  the frame as self time, and `renderRightColumnPanel` 6.6%. The browser charges a forced layout to the function that
  asked. The mirror's `update`/`reconcile` take 7.3%, with `appendChild` 3.8% self.
- **The bench at 4×**: `panels` is 35.2 ms of a 74.0 ms frame.

## Decisions

All settled. None is open.

- **The mirror leaves a node alone when it is already in place.** It moves an element only when it is not already
  the expected child of its parent at the expected position (an `insertBefore` against the current child at that
  index), so the final DOM order is the same as today's. An unchanged tree causes no DOM mutation.
- **A Farm frame reads layout once, before it writes anything.** At the start of `renderFrame`, before anything else
  touches the DOM, read the canvas's CSS width and height and its bounding rect into one frame-view object. Pass it
  to every function above that reads them now. The renderer's own read in `beginFrame` comes before any write in the
  frame, so it reuses the same layout rather than forcing a second one; if it doesn't, move the frame's read ahead
  of it.
- **The home and loading screens** read the size once per animation frame the same way.
- **Pointer and keyboard handlers** run outside the frame and keep their own reads.
- **No look changes.** Positions are computed from the same numbers, read earlier.

## Files you OWN

- `engine/ui/src/a11y/mirror.ts` and its test
- `games/farm/client/src/main.ts` (the home and loading loops), `games/farm/client/src/main/render-loop.ts`,
  `render-ui-panels.ts`, `render-world-anchored-cards.ts`, `screen-to-tile.ts`, `camera.ts`, `juice.ts`,
  `pip-farm-marker.ts` and their tests, and `games/farm/client/src/ui/canvas/` files only where they read layout
  inside a frame
- `corpus/verify/` (a new dated folder), `corpus/wiki/first-load.md`, `corpus/wiki/engine-ui.md` (one line on the
  mirror), `corpus/log.md`

## Files you must NOT touch

- The sim, the renderer's passes, the static layer
- Citadel, MateQuest and Hollow source: they get the mirror fix through `@engine/ui` and change nothing themselves

## Steps

1. Take the "before": `WAIT=25000 node layouts.mjs <url>` twice on a local production build, and the bench at 4×
   (`bench-4x.mjs`) twice. Write down layouts a frame and the `panels` mean.
2. Fix the mirror and its test.
3. Make the frame read layout once.
4. Take the "after" the same way, back to back with the "before" if the machine is busy.
5. Walk Farm for a minute in the browser: the panels sit where they did, the world-anchored cards follow their
   farms while the camera pans and zooms, and Tab still reaches the mirror's buttons.

## Acceptance

- The mirror test shows that a second `update` with an unchanged tree records no DOM mutation (a `MutationObserver`
  sees nothing), and that a reordered tree ends in the new order.
- In steady play, at most 1.1 layouts a frame in both runs (before: 3.86 and 3.90).
- The bench's `panels` mean at 4× is lower in both "after" runs than in both "before" runs; the numbers are in the
  outcome.
- Citadel's, MateQuest's and Hollow's tests pass unchanged.
- `npm run check` passes.

## Owner steps

- Deploy the four games from the vps-deploy checkout: `node cli.ts farm-valley deploy`, `node cli.ts citadel deploy`,
  `node cli.ts mathquest deploy`, `node cli.ts hollow deploy`.
