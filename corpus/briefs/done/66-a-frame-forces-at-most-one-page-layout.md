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

## Outcome (2026-12-16)

Built (commit `ffa3fb1`), with two reads outside the brief's list moved as well; see the deviations below. Both bars
are met; the numbers are in
[verify/2026-12-16-farm-first-load-fixes/](../../verify/2026-12-16-farm-first-load-fixes/README.md).

- **The mirror.** `reconcile` takes the node's index among its parent's mirrored children (the leading label is not
  one) and calls `insertBefore(el, parent.children.item(index))` only when that child is not already the element.
  `patchButton` sets `aria-pressed` only when it does not already read `true`. Two new tests in
  `mirror.test.ts`: a second `update` with an unchanged tree (a checkbox, a button, a nested group) leaves a
  `MutationObserver` with no records, and it fails against the old mirror; a reorder, a move between parents, an insert
  and a removal in one update end in the new tree order.
- **One read a frame.** `games/farm/client/src/main/frame-view.ts` holds `readFrameView(canvas)`: the canvas's CSS
  width and height and its rect's left and top. `renderFrame` calls it first; `juice.update`, the Pip farm marker,
  the world-anchored cards, `renderUiPanels`, `screenToTile`'s helpers and the tooltip's `hoveredSprite` take that
  view (a `CanvasCssSize`) instead of the canvas. The home and loading loops in `main.ts` read it once too, before
  `renderer.beginFrame()`, and the seed input writes its `left` and `top` only when they change. Pointer and keyboard
  handlers (`camera.ts`, the wheel and right-button handlers in `render-loop.ts`, `ui-host.ts`, the hotbar, the
  inventory) keep their reads.
- **Deviation 1: the 2D overlay.** With the two changes above steady play was at 1.77 layouts a frame.
  `Overlay2D.beginFrame` read the canvas size again inside `renderer.endFrame`, after the panels had written the
  mirror. It now takes the size as arguments, and `WebGl2Renderer` passes the size it read in `beginFrame`
  (`engine/core/src/render/overlay-2d.ts` and `webgl2/renderer.ts`, outside the brief's file list; no pass changed).
  A new test in `renderer.test.ts` checks that `endFrame` reads no size and that the overlay gets the frame's first
  reading; it fails against the old code. That made steady play 1.00. Citadel and MateQuest draw through the same
  renderer, so their frames lose this read too.
- **Deviation 2: the renderer's `beginFrame` comes before juice.** The brief assumed the renderer's read came before
  any write in the frame. In Farm, `juice.update` positioned its popups first, so every frame with a popup on screen
  forced a second layout (1.26 a frame in a run where 33 of 131 frames had one). `renderFrame` now calls
  `renderer.beginFrame()` after the camera's focus and pan and before juice. The renderer's cull box is therefore taken
  without juice's screen shake, which is at most 3 world units against the box's 32 of margin, so nothing on screen
  can be culled. Popups are still placed with the camera before the shake, as before.
- **Layouts a frame**, steady play, two runs: 3.39 / 3.45 before, 1.00 / 1.00 after (bar: at most 1.1). With juice
  popups on screen (`popup-layouts.mjs`, new): 3.17 / 3.14 before, 1.00 / 1.00 after.
- **The bench at 4×**, two runs: `panels` 6.84 / 6.88 ms before, 2.99 / 3.51 after; the frame 18.4 / 18.6 ms before,
  13.6 / 14.8 after. This machine's frame is about five times shorter than the 2026-12-15 reading's.
- **Nothing looks different.** Screenshots of a fresh game and after a camera drag match the brief-65 build's, and the
  seed input sits at the same place before and after a resize. The mirror's shape is identical in both builds.
- **Tab.** Farm cancels the browser's Tab (`SCROLL_KEYS` in `main.ts`) and binds it to the leaderboard, so Tab has
  never moved focus through the mirror, before or after this brief. The walk focused each mirror button instead:
  9 of 10 take focus in both builds, the tenth being the disabled Step button.
- **Other games.** Citadel's (630), MateQuest's (191) and Hollow's (375) client tests pass unchanged, as do
  `@engine/core` (818) and `@engine/ui` (234).
- **Gate.** `check:fast` and the touched tests passed here; the full `npm run check` ran once after brief 67.

**Owner steps:** from the vps-deploy checkout, `node cli.ts farm-valley deploy`, `node cli.ts citadel deploy`,
`node cli.ts mathquest deploy` and `node cli.ts hollow deploy` (the mirror is in all four, the renderer change in
all but Hollow).
