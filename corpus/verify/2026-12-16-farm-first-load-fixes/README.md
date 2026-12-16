# Farm's first load: briefs 64-67, before and after

Evidence for briefs [64](../../briefs/done/64-farms-tool-cursors-are-cooked-files.md) and
[65](../../briefs/done/65-farm-looks-up-regions-and-walkability-in-a-grid.md), and for the update to
[first-load.md](../../wiki/first-load.md). The scripts are the ones in
[2026-12-15-farm-first-load/](../2026-12-15-farm-first-load/README.md), run the same way, with the changes listed below.

## Method

- **Machine:** a cloud container, 4 cores, 15 GB, no GPU, nothing else running. Not the machine of the 2026-12-15
  reading, so its numbers are compared only with each other.
- **Build:** each version of the client built with `vite build` into its own folder and served by `vite preview` on
  its own port. All of them proxied `/sim` to one Farm server bundle (`vite build` of `@farm/server`, run by
  `node`), except brief 65's "after", which also ran on that brief's server bundle. Node 26.15.0.
- **Browser:** Playwright 1.63.0's headless Chromium (the headless shell), WebGL2 on SwiftShader, 1280×800, a new
  context per run. `PW_FROM` is not needed where `playwright` resolves globally.
- **CPU throttle** through CDP, as before: `THROTTLE=4` slows the page's main thread 4×.

## The scripts

| Script | What it does |
|---|---|
| [cold-load.mjs](cold-load.mjs) | The 2026-12-15 script, with one change: the RSS sampler matches Chromium under `pw-browsers` as well as `ms-playwright`, so it also reads where Playwright's browsers are installed elsewhere. |
| [summarize.mjs](summarize.mjs) | `node summarize.mjs <cold-load.json>...`: one line per timed run with the long task before the home screen, the handler, the first game frame's long task (the second long task after Start), the longest task after the first baked frame, and RSS. |
| [server-timing.mjs](server-timing.mjs) | `npx tsx <it>` from the repo root: times importing `@farm/sim-core/world/regions` (which generates the world), importing the rest of `sim-bootstrap`, and `bootstrapSim` for seeds 0xc0ffee, 1 and 2, in one cold process. |
| [tool-cursors.mjs](tool-cursors.mjs) | `node tool-cursors.mjs <url>`: starts a game, presses 1-8, prints each slot's computed CSS cursor and the HTTP status of the file it names. |

## Brief 64: the tool cursor

**The block did not reproduce on this machine.** With the baseline build the first tool cursor was made as before
(a `data:image/png` URL, read from the canvas), and its `toDataURL` took 0-2 ms. Tried in the headless shell and in
full Chromium (`channel: "chromium"`), at 4× and unthrottled: no long task after the first baked frame passed 130 ms.
So on this machine the "before" already met the brief's bar, and the cooked files could not show the gain the
2026-12-15 reading predicts. Whatever made the readback wait there (a busier GPU process, another Chromium build)
is not present here.

| Run | Task before home | Handler | First game frame | Longest after first baked frame | RSS peak |
|---|---:|---:|---:|---:|---:|
| before, 4× ([64-cold-4x-before.json](64-cold-4x-before.json)) | 1,712 / 1,703 / 1,739 | 1,824 / 1,798 / 1,810 | 637 / 620 / 580 | 126 / 120 / 122 | 921 / 923 / 923 MB |
| after, 4× ([64-cold-4x-after.json](64-cold-4x-after.json)) | 1,753 / 1,648 / 1,685 | 1,902 / 2,011 / 1,885 | 597 / 607 / 614 | 122 / 130 / 128 | 920 / 921 / 923 MB |
| before, 1× ([64-cold-1x-before.json](64-cold-1x-before.json)) | 434 / 426 | 468 / 434 | 314 / 285 | 55 / 52 | 921 / 920 MB |
| after, 1× ([64-cold-1x-after.json](64-cold-1x-after.json)) | 431 / 435 | 470 / 474 | 270 / 288 | 76 / 55 | 921 / 922 MB |

All times in ms. The RSS peak didn't move either, since the extra 100 MB of the 2026-12-15 reading came with the
block.

[64-tool-cursors.txt](64-tool-cursors.txt): with the cooked files, every hotbar slot of a fresh game names its own
file (`cursors/tool-can.png` … `cursors/crop-pumpkin-seed.png`), and each file returns 200 from `vite preview`.
Each of the 30 files matches its frame on the atlas page pixel for pixel at 2× (alpha everywhere, colour where
opaque), checked by a scratch script.

## Brief 65: regions and walkability from a grid

**Before** is the brief-64 build, **after** the brief-65 client and server bundle, run back to back, three cold runs
at 4× each ([65-cold-4x-before.json](65-cold-4x-before.json), [65-cold-4x-after.json](65-cold-4x-after.json)).
The first game frame is the second long task after Start: it begins as the static-layer handler ends and finishes
just before the first baked frame, in every run.

| | Before | After | Bar |
|---|---|---|---|
| Home screen ready | 2,159 / 2,080 / 2,194 ms | 806 / 812 / 924 ms | |
| The long task before the home screen | 1,720 / 1,679 / 1,794 ms | 390 / 416 / 472 ms | under 900 |
| The first game frame's long task | 644 / 645 / 638 ms | 294 / 290 / 280 ms | under 500 |
| The static-layer handler (not this brief's) | 1,818 / 1,812 / 1,791 ms | 1,919 / 1,979 / 1,794 ms | |

**The server**, three cold processes each ([65-server-timing.txt](65-server-timing.txt)): importing the world module
76-97 ms after against 91-94 before, the rest of `sim-bootstrap` 98-134 against 127-129, and `bootstrapSim`
42-52 / 27-33 / 25-28 ms against 47-51 / 32 / 28-29 for seeds 0xc0ffee, 1 and 2. The server barely gains: it imports
the world but not the render systems that scanned every tile. `bootstrapSim` now builds the grid once per run too.

**The same answers.** `SEED=<s> TICKS_PER_DAY=20 MAX_DAYS=10 EXPORT=json npm run sim` for 0xc0ffee, 1 and 2, and
`npm run preview`, before and after: byte-identical ([65-determinism-sha256.txt](65-determinism-sha256.txt)).
