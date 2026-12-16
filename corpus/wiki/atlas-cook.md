---
summary: The atlas cook as of 2026-11-21: one cook for every game's recipes through a per-game AtlasConfig (how to add a game, the palette check), one runtime page per game (the packing rule, the page-aware loader, texture grouping, and the measured 49 → 1 draw groups), and Farm's cooked tool cursors (2026-12-16).
updated: 2026-12-16
---

# The atlas cook

The background (the bake principle, cooking and atlas research, the cache keys) is on
[asset-pipeline.md](asset-pipeline.md); the decisions are in the Assets entry of [decisions.md](decisions.md).

## One cook for every game (brief 09)

[tools/atlas-builder](../../tools/atlas-builder/) knows no game. Each recipe package exports an
`AtlasConfig` ([config.ts](../../tools/atlas-builder/src/config.ts)): its recipes and the frame-to-sheet
function, the sheet order, the swatch table and the palette it is checked against, the files hashed into
each sheet, the output folder and the URL prefix. `buildAtlas(config, { force })` cooks one game, `npm run
atlas` cooks every registered game, and `npm run atlas -- farm` (or `-- --force`) one. Shelf packing, the
1 px padding, power-of-two sides, pinned PNG bytes and the per-sheet `inputsHash` skip are unchanged, and
`BUILDER_VERSION` is in every hash.

**Adding a game's recipe set:**

1. A recipe package in the game (`games/<game>/atlas-recipes/`) with recipes as character grids and a
   swatch table, colours from the game's palette.
2. An `atlas-config.ts` exporting `ATLAS_CONFIG`, as Farm's
   ([atlas-config.ts](../../games/farm/atlas-recipes/src/atlas-config.ts), exported as
   `@farm/atlas-recipes/atlas`). `palette` names an engine palette (`"EDG32"`) or lists the game's own
   colours (`{ name, colors }`). `hashInputs` lists every file a sheet's pixels come from, so a change re-cooks
   it. The game never imports the tool: the shape is checked where the cook registers it.
3. Add it to [games.ts](../../tools/atlas-builder/src/games.ts) and to the builder's dependencies.

A swatch outside the config's palette, or a character with no swatch, fails the cook with the recipe and
the character named. Farm's config is the values that were written into the cook, moved; its PNGs and
manifests came out byte for byte the same.

## One runtime page per game (brief 10)

WebGL2 batches per texture: [webgl2/renderer.ts](../../engine/core/src/render/webgl2/renderer.ts) ends a
draw group when the texture changes. With one texture per sheet, Farm's layer-40 dressing alternated `props`
and `buildings` and cost 40 of 49 groups. So the run time now sees one page, while the sheets stay what they
were for authoring and the per-sheet cache:

- **The cook** ([pages.ts](../../tools/atlas-builder/src/pages.ts)) packs a game's cooked sheets as whole
  blocks: tallest first into columns, in the smallest power-of-two page that holds them (the squarer on a
  tie), at most 2048 px a side, a second page only if the blocks don't fit one. `index.json` gains `pages`,
  `placements` (each sheet's page and corner) and `pagesHash`, a hash of every sheet's `inputsHash`, so the
  page is composed again only when a sheet changed. Farm: one 512×1024 `page-0.png`.
- **The loader** (`loadAllAtlasSheets`) fetches each page once and gives every sheet on it the page's
  bitmap, the page's size and its frames offset by the sheet's corner (`sheetOnPage`). Every
  `(atlasId, frame)` lookup keeps working, including the CPU raster that bakes the static layer.
- **The GL store** uploads one texture per bitmap, so sheets on one page share it; **the renderer** runs a
  group while the texture stays the same, and `lastDrawStats.atlases` counts textures.

Measured: the draw-group probe went from 49 groups to 1 (seed `0xc0ffee`); Farm creates 6 textures at
boot instead of 11; the bench scene's main pass draws 1 group a frame instead of 47.8. The `?card` scene
renders byte for byte the same, and `npm run preview` writes the same PNG.

## Declared animations (brief 22)

A recipe set may declare `animations` in its config: a name, frame names in order, `frameDurationMs` (one number or one per frame) and `mode` (`loop` or `once`). The type is `AnimationDeclaration` in `@engine/core/animation`; a recipe package writes plain data of the same shape and imports nothing. The cook (`checkAnimations`, `tools/atlas-builder/src/config.ts`) refuses a duplicate name, an empty list, a bad duration and a frame the set lacks, and refuses frames on more than one sheet because the animation goes into the manifest of its sheet, beside `frames`. A sheet with no animations gets no `animations` field at all, so its manifest is unchanged. The animations are not in the sheet's input hash, so the cook compares the manifest's `animations` with the declared ones and writes the sheet again when they differ (the PNG is deterministic, so its bytes stay). Farm declares eight in `games/farm/atlas-recipes/src/animations.ts` (brief 32): `foam` and `waterfall-fall` in `terrain.json`; `forge-fire`, `forge-smoke`, `campfire`, `weather-beacon` and `fishing-spot` in `buildings.json`; `bird-flap` in `props.json`.

## Cooked cursors (brief 64, 2026-12-16)

A config may name `cursors: { outDir, scale, include(frame) }`. Farm's picks the frames a hotbar slot can show
(`tool/*`, `crop/*/seed`, `crop/*/mature`, `fish/*`, `product/*`, `fruit/*`, 30 today) and writes each at 2×,
nearest-neighbour, to `games/farm/client/public/cursors/<frame with each / as ->.png`, committed like the atlas.
Cooking a sheet writes its cursors; a missing cursor file makes its sheet stale; a file whose frame is no longer
picked is removed. The sheet's hash doesn't cover the cursor settings, so after changing `scale`, cook with
`--force`. The client sets `url(<BASE_URL>cursors/<name>.png) 16 16, crosshair` (`main/tool-cursor.ts`), and
`tool-cursor.test.ts` fails if a frame `resolveItem` can return has no file. It replaced a canvas drawn and read
back with `toDataURL` whenever the tool changed, which blocked the page for 5-16 s on the 2026-12-15 reading
([first-load.md](first-load.md)).
