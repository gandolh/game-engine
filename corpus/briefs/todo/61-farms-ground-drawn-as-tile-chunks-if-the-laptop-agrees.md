# Task 61: Farm's ground drawn as tile chunks, if the laptop's reading agrees

**Depends on:** nothing. It settles two open ends at once: the slow bake ([34](../done/34-farms-ground-arrives-as-a-tile-grid.md)) and the tile-chunk spike ([21](../done/21-a-tile-chunk-ground-spike-in-farm.md)).

**Builder:** Opus: a measurement on real hardware, then a change to what every Farm player sees first.

**Before you start:** run `brief-board guide`.

## Context

Starting Farm freezes the page for about 0.6 s while it paints the whole ground into one huge picture, and that picture takes 56 MB of graphics memory. A spike already draws the ground as small chunks instead, for about 2 MB and a much shorter build, but nobody has tried it on a real graphics card. This brief takes that one reading on the owner's laptop, and switches Farm over if it holds 60 frames a second.

## What is known

- **The bake today:** about 630 ms of CPU for Farm's static layer in headless Chromium (2026-11-30), 39,843 `drawImage` calls into a 3840×3840 canvas, then the upload. It runs again at each season change. The time on a real machine was never read.
- **The chunks, behind `?tilechunks`:** the same world in 143-264 ms of CPU for the decoration and the build, 1.6 MB of buffers instead of 56 MB of texture, 9 chunk draws at the default zoom and 64 at the widest, about 0.06 ms of CPU a frame. On land most pixels are identical or 1-2 levels off.
- **The open question** is the GPU's time: in headless Chromium the chunks drew very slowly, for a reason nobody found, and that says nothing about a real card.
- **The tool:** `corpus/verify/2026-11-23-real-gpu-baseline/tools/bench-win.mjs` drives Windows Chrome in a throwaway profile at `?bench&profile`. Farm's reading of that day, baked: interval p50 8.4 ms and p95 16.7 ms, 0.03-0.06% of frames over 33.3 ms, GPU mean 2.6-2.7 ms.

## Decisions

All settled. None is open.

- **The reading:** a local production build, two passes baked and two with `?tilechunks`, back to back in both orders. Add the time of the client's `static-layer` handler for both paths, three starts each.
- **The bar for switching:** with the chunks, the interval's p95 stays at 16.7 ms or less, at most 1% of frames go over 33.3 ms, and the GPU's mean stays under 5 ms.
- **If it passes:** chunks become Farm's only ground. The flag, Farm's baked path in `static-layer.ts` and the decorators only that path used are deleted. `renderer.bakeStaticLayer` stays in the engine: Citadel and Farm's card use it.
- **If it fails:** nothing in Farm changes. Put the numbers in the wiki. If the baked handler took under 200 ms on the laptop, the matter is closed; if not, file a todo for baking in a worker, with the numbers.
- **Not Citadel:** its angled tiles overlap, and the chunk pass orders sprites per chunk.

## Files you OWN

- `games/farm/client/src/main/static-layer.ts` and its test, `games/farm/client/src/main/` files that name the flag or the tile-chunk profile
- `engine/core/src/render/webgl2/tile-chunk-pass.ts`, only for a fault the reading shows
- `corpus/verify/` (a new dated folder), `corpus/wiki/real-gpu-readings.md`, `corpus/wiki/frame-budget.md`, `corpus/wiki/asset-pipeline.md`
- `corpus/todos/2026-11-30-farm-static-layer-bake-takes-over-200-ms.md`, `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- The sim, the `static-layer` message, Farm's recipes and atlas, Citadel

## Steps

1. Build, take the reading, write it down before changing any code.
2. Apply the bar. On a pass, switch and delete; on a fail, stop as written above.
3. On a pass: screenshots of the spike's three views (default, coast, widest) before and after, and a look at the widest view while the camera moves, for shimmer. A season change and a saved game still load the ground.

## Acceptance

- The numbers are in the wiki with how they were taken, whichever way it went.
- On a pass: `grep -rn tilechunks games engine --include=*.ts` finds nothing, and Farm's counters show about 2 MB of texture instead of 61 MB.
- `npm run check` passes.

## Owner steps

- Leave the laptop alone for about ten minutes while a Chrome window runs by itself, plugged in. The builder says when.
- On a pass, deploy the games.
