# Task 64: Farm's tool cursors are cooked files, so choosing a tool never stalls the page

**Origin:** the first-load reading of 2026-12-15 ([first-load.md](../../wiki/first-load.md),
[the verify folder](../../verify/2026-12-15-farm-first-load/README.md)), after the owner found Farm slow and heavy to
load the first time on a lower-spec laptop. A light optimization under the owner's rule of 2026-11-23
([decisions.md](../../wiki/decisions.md) → Frame budget).

**Builder:** Sonnet ([routing.md](../../routing.md)).

**Depends on:** none. Independent of [61](../todo/61-farms-ground-drawn-as-tile-chunks-if-the-laptop-agrees.md).

**Before you start:** run `brief-board guide`.

## Context

Right after the first frame with the ground, Farm freezes for seconds. The freeze comes from making the mouse cursor
for the tool in Pip's hand. Games ship cursors as image files, and so will Farm.

`applyToolCursor` in `games/farm/client/src/main/render-loop.ts` runs whenever the selected hotbar slot changes, and
the first time when Pip's hotbar arrives. It calls `frameDataUrl` (`games/farm/client/src/main/sprite-icon.ts`),
which creates a 32×32 canvas, draws the item's 16×16 frame from the atlas page's bitmap at 2×, and calls
`toDataURL()`. The result goes into `canvas.style.cursor` as `url(...) 16 16, crosshair`.

## What is known

- **The block.** In headless Chromium (SwiftShader), production build, cold, that one `rasterize` call held the
  main thread for 5.3-6.9 s at 4× CPU and 9.2 and 16.4 s unthrottled. The profile gives it 8,310 ms of self time
  at 4×. A wait, not work: it is longer without the CPU throttle than with it.
- **Without it.** A scratch build whose `applyToolCursor` returned at once (`nocursor.patch` in the verify folder)
  had no long task over 200 ms after the first baked frame, frames kept coming, and Chromium's peak memory over the
  start fell from 904-917 MB to 810-814 MB.
- **The cause is not proven.** The likeliest one is a synchronous readback: drawing a GPU-held `ImageBitmap` into a
  small canvas waits behind the GPU process's queue, which at that moment holds the 3840×3840 ground. A cooked file
  needs no canvas and no readback, so the fix doesn't depend on the cause.
- **Why SwiftShader counts.** Chrome falls back to SwiftShader on a GPU or driver it blocklists, which an older,
  cheaper laptop is the likeliest to have. Whether the block also happens on a real GPU is unknown.
- **The frames.** A hotbar slot's frame comes from `resolveItem` in
  `games/farm/sim-core/src/systems/player-control/items.ts`: `tool/<kind>` (can, hoe, axe, pickaxe, fishing-rod),
  `crop/<crop>/seed`, `crop/<crop>/mature`, `fish/<fish>` (only when that frame exists), `product/<product>` and
  `fruit/<fruit>`; some items have no frame (`""`), and those get the plain `crosshair` today.
- **The cook.** `tools/atlas-builder` (`npm run atlas`) bakes Farm's recipes into `games/farm/client/public/atlas/`,
  and those files are committed. It skips a sheet whose inputs hash the same as last time (`computeSheetHash` in
  `fingerprint.ts`).

## Decisions

All settled. None is open.

- **The files.** The cook writes one PNG per item frame the hotbar can show, at 2× the frame's size (32×32 for a
  16×16 frame), nearest-neighbour, to `games/farm/client/public/cursors/<name>.png`, where `<name>` is the frame with
  each `/` replaced by `-` (`tool/hoe` → `tool-hoe.png`). They are committed like the atlas. The cook writes a
  cursor whenever it cooks the sheet the frame lives on, so a recipe change re-cooks its cursor, and a missing cursor
  file makes the cook treat its sheet as stale.
- **Which frames.** Every frame in the atlas whose name matches the families above. A test in the client walks every
  item `resolveItem` can return (every tool, crop, fish, product and fruit in their registries) and fails if a
  non-empty frame has no cursor file.
- **The cursor.** `applyToolCursor` sets `url(${import.meta.env.BASE_URL}cursors/<name>.png) 16 16, crosshair`, so
  the deployed path under `/farm-valley/` works. No frame keeps the plain `crosshair`, and no slot keeps `default`,
  as today.
- **The old path goes.** `frameDataUrl` and `sprite-icon.ts` are deleted if nothing else imports them (as of
  2026-12-15 only `render-loop.ts` does), with their test if there is one.
- **The look doesn't change.** Same pixels, same size, same hotspot.

## Files you OWN

- `tools/atlas-builder/src/` (the cook step and its tests), `games/farm/atlas-recipes/` only if the cook's config for
  Farm needs a cursor entry
- `games/farm/client/public/cursors/` (new, cooked output)
- `games/farm/client/src/main/render-loop.ts` (`applyToolCursor` only), `games/farm/client/src/main/sprite-icon.ts`
  (delete), a new client test for cursor coverage
- `corpus/verify/` (a new dated folder), `corpus/wiki/first-load.md`, `corpus/wiki/asset-pipeline.md` (one line on
  the cursor files), `corpus/log.md`

## Files you must NOT touch

- The sim, the recipes' pixels, the atlas page and its manifests (a re-cook must leave them byte-identical)
- The static layer and `static-layer.ts` (brief 61 owns them), Citadel, MateQuest

## Steps

1. Take the "before": with the verify folder's `cold-load.mjs`, three cold runs at `THROTTLE=4` and two at
   `THROTTLE=1` on a local production build. Write the long tasks after the first baked frame and the RSS peak down.
2. Add the cook step, run `npm run atlas`, and check that `git status` shows only new files under `public/cursors/`.
3. Switch `applyToolCursor` to the files; delete the old path.
4. Take the "after" the same way, back to back with the "before" if the machine is busy.
5. In the browser, select each hotbar slot that holds a tool and read `getComputedStyle(canvas).cursor`: it names
   `cursors/tool-<kind>.png`, and that URL returns 200 from `vite preview`. Screenshots don't show the cursor, so
   don't take any for this.

## Acceptance

- In three cold runs at 4× and two unthrottled, no long task after the first baked frame lasts 1,000 ms or more
  (before: 5,269-6,891 ms at 4×, 9,203-16,358 ms unthrottled).
- Chromium's RSS peak over the start is at least 60 MB lower than the "before" taken on the same machine.
- If a stall shows up somewhere else once the cursor is gone (for example, frames stop for a second later on), the
  outcome says where and for how long, and `first-load.md` records it for brief 61.
- The coverage test and the atlas-builder's tests pass, and `grep -rn "frameDataUrl\|toDataURL" games/farm/client/src`
  finds nothing.
- `npm run check` passes.

## Owner steps

- Deploy Farm from the vps-deploy checkout: `node cli.ts farm-valley deploy` (the client only; the server doesn't change).

## Outcome (2026-12-16)

Built as written (commit `d1cde66`). The bar on the block and on memory could not be shown here, because the block
did not happen on this machine with the old code either.

- **The cook.** `AtlasConfig` takes an optional `cursors: { outDir, scale, include(frame) }`
  (`tools/atlas-builder/src/config.ts`). Cooking a sheet writes a cursor for each of its frames that `include`
  picks, at `scale`, nearest-neighbour (`rasterizeCursor` in `cook.ts`, straight from the recipe's pixels). A sheet
  whose manifest hash matches is still re-cooked when one of its cursor files is missing, and after the sheets the
  cook removes any PNG in `outDir` whose frame is no longer picked. Farm's config picks `tool/*`, `crop/*/seed`,
  `crop/*/mature`, `fish/*`, `product/*` and `fruit/*` at 2×: 30 files, `tool/can-held` among them because it
  matches `tool/*`. `npm run atlas` then re-cooked `crops` and `items-ui` with byte-identical sheets and manifests;
  `git status` showed only the 30 new files for Farm.
- **The client.** `main/tool-cursor.ts` holds `cursorFile(frame)` and `toolCursor(frame, base)`; `applyToolCursor`
  sets `toolCursor(frame, import.meta.env.BASE_URL)`. `sprite-icon.ts` is deleted; `grep -rn "frameDataUrl\|toDataURL"
  games/farm/client/src` finds nothing.
- **One deviation from the brief's text, none from today's look.** The brief says an item with no frame gets the plain
  `crosshair` today. The code gave it `default`: `if (!frame)` caught the empty string. `toolCursor` keeps `default`
  for an empty frame or no slot, so nothing a player sees changed. The `crosshair` only ever showed when a frame
  could not be drawn, and it stays as the CSS fallback if a file fails to load.
- **Tests.** `tool-cursor.test.ts` walks every tool, seed, crop, fish, resource, product, fruit and golden beans
  through `resolveItem` and fails on a non-empty frame without a file (checked by moving `fish-bass.png` away: it
  failed naming `fish/bass`); it also pins the URL under `/farm-valley/` and the `default` case. `cook.test.ts`
  gains three: a cursor at 2× with the right pixels, a missing file re-cooks its sheet, an unpicked frame's file is
  removed while the sheet's files stay byte-identical. A scratch script compared all 30 files with the atlas page at
  2×: no pixel differs.
- **The reading** ([verify/2026-12-16-farm-first-load-fixes/](../../verify/2026-12-16-farm-first-load-fixes/README.md)).
  On this machine (a 4-core cloud container, Playwright 1.63.0's Chromium on SwiftShader) the old cursor was made
  in 0-2 ms, in the headless shell and in full Chromium, at 4× and 1×. Before and after, three cold runs at 4× and
  two at 1×: the longest task after the first baked frame was 120-130 ms at 4× and 52-76 ms at 1×, both sides under
  the 1,000 ms bar; the RSS peak was 920-923 MB on both sides, so the 60 MB bar is not met here. No stall appeared
  elsewhere. The 2026-12-15 block needs a machine where it happens to be read again; `first-load.md` says how.
- **The browser.** With the cooked files, keys 1-8 in a fresh game gave `cursors/tool-can.png`, `tool-hoe`,
  `tool-axe`, `tool-pickaxe`, `tool-fishing-rod`, `crop-radish-seed`, `crop-wheat-seed` and `crop-pumpkin-seed`, each
  `16 16, crosshair`, each file 200 from `vite preview`.
- **Seen in passing.** `npm run atlas` also rewrites MateQuest's `combat.json` and `index.json` with new hashes and no
  pixel change, with or without this brief's code: MateQuest's committed hashes are stale. Left alone (not this
  brief's files).
- **Gate.** `check:fast` and the touched tests passed here; the full `npm run check` ran once after brief 67 (see that
  brief's outcome).

**Owner steps:** from the vps-deploy checkout, `node cli.ts farm-valley deploy` (the client only). If the laptop that
stalled is at hand, one cold load there would confirm the block is gone.
