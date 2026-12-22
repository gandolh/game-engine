# Task 79: Farm's and Citadel's panels sit whole in the window

**Depends on:** none.

**Builder:** Sonnet: one helper, its callers, and one panel in two columns.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Farm and Citadel place their panels by hand, and three things go wrong.

- **Text loses its top row.** Both centre a panel with `(height - panelHeight) / 2`, which can end on half a pixel.
  Every letter's top row then falls between two rows of the screen. Looked at in a copy: Citadel's first dialog is cut
  at 1280x800 and sharp at 1280x801. Farm's home screen is the other way round, and in Farm's bag "Can" reads "Uan".
  So it hits half of all window heights. A screen scaled to 125% or 150% doesn't show it. MateQuest rounds the number
  (`games/mathquest/client/src/main.ts:521-522`) and is sharp.
- **Farm's panels stay behind when the window changes size.** `games/farm/client/src/main/render-ui-panels.ts` places
  the playback buttons, the leaderboard, the bag and the end panel only when their content changes. The hotbar and the
  right column also compare the size of the window. Walked in a copy: the window grew from 1280x800 to 1700x950, as
  the portal's Fullscreen button does, and the buttons stayed 170 pixels above the bottom, over the map. It shrank to
  1280x640, and the buttons were gone. They came back when P paused the game.
- **Farm's end panel is 756 pixels high.** The smallest window the games support is 640 high. There "Share this run"
  lies at 702, below the edge, and with many rivalries the last of them too. Nothing scrolls.

In the bag, the name "Winter Squash" also runs into the next cell. And in the end panel a rivalry is drawn as "Ana ?
Ion", because the game's font has no sign for the crossed swords.

## Decisions

All settled. None is open.

- **One helper in `@engine/ui`** gives the start of a panel: whole pixels, never outside a given edge. Farm and
  Citadel use it for each panel they place, the cards over the farmers too. MateQuest may keep its own line.
- **Farm places a panel again when its content or the window's size changes**, as the hotbar does today.
- **The end panel has two columns:** the standings on the left, the arcs and the rivalries on the right. "Share this
  run" comes directly under the seed line. Long lines wrap with `maxWidth`. When the lines still don't fit, the last
  arcs go first.
- **A rivalry reads "Ana against Ion: 4 adverse events".**
- **Item names in the bag stay inside their cell** and wrap to a second line. No name is cut off.
- **No colour, order or size of any other panel changes.**

## Files you OWN

- `engine/ui/src/` (the helper and its test)
- `games/farm/client/src/main.ts`, `main/render-ui-panels.ts`, `main/render-world-anchored-cards.ts`,
  `ui/canvas/game-over.ts`, `ui/canvas/inventory.ts`, `ui/canvas/hotbar.ts`
- `games/farm/sim-core/src/run-recap/index.ts` (the rivalry's words)
- `games/citadel/client/src/main/render-loop.ts` (the toasts, the settings and the start dialog)

## Files you must NOT touch

- The font, `engine/ui/src/text/`, the renderer

## What to do

1. Add the helper and test an odd and an even space.
2. Replace the placing lines. A search for `/ 2)` beside `clientWidth` or `clientHeight` finds the centred ones.
3. Give the end panel its two columns, and hold it with `assertFitsViewport(root, MIN_VIEWPORT, { includeContent: true
   })` for 21 farmers, 12 arcs and 12 rivalries.
4. Wrap the names in the bag.
5. Take screenshots at 1280x800, 1280x801 and 1280x640, and once after a change of size, and look at them.

## Acceptance

- Farm's home, loading, bag, help, leaderboard and end panels, and Citadel's start dialog and Settings, are sharp at
  1280x800 and at 1280x801.
- After the window grows from 1280x800 to 1700x950 and shrinks to 1280x640, Farm's playback buttons are in the bottom
  right corner each time, and an open bag is in the middle.
- The end panel's test passes at 1280x640.
- `npm run check` exits 0. Deploy step: `farm-valley` and `citadel`, the owner's.

## Outcome (2026-12-22)

- **Done.** `panelStart` in `@engine/ui` gives a panel's start in whole pixels, never before a given edge. Farm and
  Citadel use it for every panel they place. A card that follows the world gets no edge, so it still leaves the screen
  with its farmer.
- **Farm** places a panel again when its content or the window's size changes (`needsPlacing` in
  `render-ui-panels.ts`), the loading screen too.
- **The end panel** is 1244 wide: headline, seed line and "Share this run" across the top, then the standings and the
  winner on the left, the arcs and rivalries on the right. Arcs are dropped from the last one while it is higher than
  640.
- **The bag's cells are 68 high**, up from 60, so a two-line name and its count fit. The bag is 32 pixels taller.
- **A rivalry reads** "Ana against Ion: 4 adverse events".
- Looked at in a headless browser at 1280x800, 801 and 640, and through a change of size to 1700x950 and back.
- Left as it was: the help panel is higher than the window, so its last rows can't be seen.
