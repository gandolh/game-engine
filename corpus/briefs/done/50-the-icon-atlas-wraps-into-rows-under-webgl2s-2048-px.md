# Task 50: the icon atlas wraps into rows under WebGL2's 2048 px

**Origin:** found by the builder of [brief 49](../done/49-the-games-draw-no-emoji.md), 2026-12-09.

**Builder:** Sonnet. A small pack change, a guard and tests.

**Depends on:** none.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Brief 49 added ten icons to `ICONS` in `@engine/ui` (gift, people, hand, book, scales, mask, burst, speech, swords,
spade), 44 in all. `bakeIconAtlas` (`engine/ui/src/icon/bake.ts`) bakes three mask frames per icon into one row:
44 x 3 x 16 = 2112 px. WebGL2 guarantees a `MAX_TEXTURE_SIZE` of only 2048, and `addAtlas`
(`engine/core/src/render/webgl2/renderer.ts`) has no guard, so a device at the guaranteed minimum would fail to upload
the atlas.

Only Citadel bakes this shared atlas (`games/citadel/client/src/main/boot.ts` calls `loadIconAtlas`). Farm and
MateQuest register no icon atlas, and Hollow's overlay bakes its own 12-icon sheet (1630 px), which is separate.

The manifest already carries `x` and `y` per frame, and the renderer (`gl-atlas-store.ts` `uvInto`) and the Canvas2D
path (`ui-draw.ts`) read both, so no renderer consumer assumed `y = 0`. The one reader that did is the icon test, which
indexed the raster by `x` alone.

## Decisions

All settled, none open. These are the controller's calls.

- `bake.ts` packs the atlas into rows no wider than 2048 px. A frame is addressed by its `x` and `y`. The pixels each
  icon draws do not change.
- `addAtlas` checks both dimensions against the context's `MAX_TEXTURE_SIZE` and throws a `RangeError` that names the
  atlas and its size.
- Housekeeping from brief 49's builder, in this brief: `CLAUDE.md` says Hollow doesn't use `@engine/ui`, which is no
  longer true; the stale game counts in the icon source comments are corrected; the lint warning ceiling drops to the
  measured count.

## Steps

1. Add the tests first and see the width and `addAtlas` tests fail on today's code: the full `ICONS` bake is no wider
   than 2048; a sample of icons keeps its pixels at the frame's `(x, y)`; `addAtlas` refuses an oversized atlas (a
   fake GL with a small `MAX_TEXTURE_SIZE`).
2. Wrap the bake into rows; put the guard in `addAtlas`.
3. Fix `CLAUDE.md`, the four stale comments and the lint ceiling in `package.json`.
4. A headless browser look at Citadel, which still draws its icons.

## Files you OWN

- `engine/ui/src/icon/` (`bake.ts`, `icon.test.ts` and the comments in `icons.ts`, `recipe.ts`, `icon-atlas.ts`).
- `engine/core/src/render/webgl2/renderer.ts` and `renderer.test.ts`.
- `CLAUDE.md` (the `@engine/ui` line), `package.json` (the lint ceiling).
- Corpus: [log.md](../../log.md).

## Acceptance

- [ ] The full `ICONS` bake is no wider or taller than 2048 px; a frame's pixels sit at its `(x, y)`.
- [ ] `addAtlas` throws, naming the atlas and its size, when either dimension exceeds `MAX_TEXTURE_SIZE`.
- [ ] Citadel in a headless browser still draws its goods and build-bar icons.
- [ ] `npm run gates` passes; `bash corpus/lint.sh` passes.

## Owner steps

- Citadel is the only game that bakes the shared atlas: `node cli.ts citadel deploy` from the vps-deploy checkout (a
  static site, no server phase). Farm and Hollow do not bake it, so they need nothing from this brief. Brief 49's
  `node cli.ts hollow deploy` and `node cli.ts farm-valley all` are separate.

## Outcome

Built 2026-12-09. `bakeIconAtlas` now packs the frames into rows of whole 16 px cells no wider than 2048 px
(`ICON_ATLAS_MAX_WIDTH`): the 44 icons, 132 frames, bake to 2048 x 32 instead of 2112 x 16. Each frame's `x` and `y` are
in the manifest; the renderer and the Canvas2D path already read both, so only the icon test, which indexed the raster by
`x`, changed. `addAtlas` throws a `RangeError` naming the atlas and its size when either side is over `MAX_TEXTURE_SIZE`,
and registers nothing. The mocked GL context in `renderer.test.ts` gained a `getParameter`.

Only Citadel bakes the shared atlas. Farm and MateQuest register none; Hollow's overlay bakes its own sheet.
`CLAUDE.md` now lists Hollow among `@engine/ui`'s users; the stale game counts in `icons.ts`, `recipe.ts`, `bake.ts` and
`icon-atlas.ts` are corrected; the lint ceiling is 3553 (measured, 0 errors).

The width test and the `addAtlas` test failed on the old code first; the `(x, y)` pixel test passes on both, as a guard
for the new layout. In headless Chrome (dev server, Citadel's new-game screen) the goods strip and the build bar draw all
their icons.

- **Commits:** the brief and the code commit above.
- **Checks run:** `npm run gates` (all 11, exit 0); eslint over the repo (0 errors, 3553 warnings); `bash corpus/lint.sh`;
  the Chrome look.
- **Ticket:** ready_for_deploy.
- **Owner steps:** `node cli.ts citadel deploy` from the vps-deploy checkout.
