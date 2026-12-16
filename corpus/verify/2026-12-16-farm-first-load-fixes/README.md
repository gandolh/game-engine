# Farm's first load: briefs 64-67, before and after

Evidence for briefs [64](../../briefs/done/64-farms-tool-cursors-are-cooked-files.md),
[65](../../briefs/done/65-farm-looks-up-regions-and-walkability-in-a-grid.md),
[66](../../briefs/done/66-a-frame-forces-at-most-one-page-layout.md) and
[67](../../briefs/done/67-farm-culls-a-snapshot-sprite-before-preparing-it.md), and for the update to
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
| [popup-layouts.mjs](popup-layouts.mjs) | `node popup-layouts.mjs <url>`: the 2026-12-15 `layouts.mjs`, but it plays at 4x and waits for a juice popup (the floating "+12g") before its 5 s window, so the window holds frames where the page has popups to move as well as the mirror. Prints layouts a frame and how many frames had a popup live. |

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

## Brief 66: one layout a frame

**Before** is the brief-65 build, **after** the brief-66 build, both on brief 65's server bundle, run back to back.
Unthrottled for the layouts, 4× for the bench, two runs each ([66-layouts.txt](66-layouts.txt),
[66-bench-4x.txt](66-bench-4x.txt), and the bench's profiles in [66-bench-4x-before.json](66-bench-4x-before.json)
and [66-bench-4x-after.json](66-bench-4x-after.json)).

| | Before | After | Bar |
|---|---|---|---|
| Layouts a frame, steady play (`layouts.mjs`, `WAIT=25000`) | 3.39 / 3.45 | 1.00 / 1.00 | at most 1.1 |
| Layouts a frame with juice popups live (`popup-layouts.mjs`, about 34 of 130 frames) | 3.17 / 3.14 | 1.00 / 1.00 | |
| Layout time a frame | 0.29 / 0.34 ms | 0.17 / 0.14 ms | |
| The bench's `panels` mean at 4× | 6.84 / 6.88 ms | 2.99 / 3.51 ms | lower in both |
| The bench's `frame` mean at 4× | 18.4 / 18.6 ms | 13.6 / 14.8 ms | |

The one layout left is the browser's own, in its rendering step after the frame, for what the frame wrote (the debug
overlay's text, the mirror's changed labels, the popups). This machine's frame is four to five times shorter than the
2026-12-15 reading's 74.0 ms, so the absolute numbers are not comparable with it.

**What it took beyond the brief's list.** Fixing the mirror and reading the canvas once at the top of `renderFrame`
brought steady play to 1.77 layouts a frame, not 1.1. Two reads were left, both after a write:

- **The 2D overlay** (`engine/core/src/render/overlay-2d.ts`) read the canvas size again in `endFrame`, after the
  panels had written the mirror. The renderer now keeps the size it read in `beginFrame` and hands it to the overlay;
  [renderer.test.ts](../../../engine/core/src/render/webgl2/renderer.test.ts) checks that `endFrame` reads no size.
  That took steady play to 1.00.
- **The renderer's own `beginFrame` read** came after juice had positioned its popups, contrary to the brief's
  assumption. Frames with a popup live still forced a second layout (1.26 a frame in the popup run, one extra
  layout for each of 33 popup frames). `renderFrame` now calls `renderer.beginFrame()` before `juice.update`. The
  renderer's cull box is therefore taken before juice's screen shake is added, and the shake is at most 3 world units
  against the cull box's 32 of margin, so nothing that is on screen can be culled.

**Nothing looks different.** Screenshots of a fresh game and after a camera drag match the brief-65 build's (the
panels in place, the Pip tooltip on Pip), and the home screen's seed input sits at the same place before and after a
resize (541.5, 402 at 1280×800; 351.5, 352 at 900×700). The mirror's shape (every root's tags and roles) is identical
in both builds, and 9 of its 10 buttons take focus; the tenth is the disabled Step button, in both.

**Tab.** The brief's walk says "Tab still reaches the mirror's buttons". It never did: Farm cancels the browser's Tab
(`SCROLL_KEYS` in `games/farm/client/src/main.ts`) and uses Tab to open and close the leaderboard, so in both builds
pressing Tab leaves focus where it is. Focusing each mirror button directly is the check above.

## Brief 67: cull a snapshot sprite before preparing it

**Before** is the brief-66 build, **after** the brief-67 build, both on brief 65's server bundle, run back to back,
the bench at 4× twice each ([67-bench-4x.txt](67-bench-4x.txt), profiles in
[67-bench-4x-before.json](67-bench-4x-before.json) and [67-bench-4x-after.json](67-bench-4x-after.json)). The bench
spends 12 s of its 30 at the default zoom (3), 12 s at the widest (0.5) and the rest back at the default.

| | Before | After | Bar |
|---|---|---|---|
| `pushSprites` mean at 4× | 3.00 / 2.99 ms | 2.12 / 2.08 ms (29% and 31% below 2.99) | at least 20% below the lower "before" |
| `pushSprites` p95 at 4× | 4.8 / 4.6 ms | 4.1 / 4.3 ms | |
| `frame` mean at 4× | 14.3 / 14.4 ms | 13.8 / 13.2 ms | |
| Sprites drawn a frame (mean, p95) | 2,255 / 2,263, 4,627 / 4,628 | 2,251 / 2,292, 4,621 / 4,629 | the same scene |

On the 2026-12-15 machine `pushSprites` was 14.5 ms of a 74 ms frame; here it is about 3 ms of 14, so the gain is
read only against this machine's own "before". The p95 falls less than the mean: it comes from the widest zoom,
where the view holds most of the world and little is culled.

**The same draws.** [snapshot-sprites.test.ts](../../../games/farm/sim-core/src/render-systems/snapshot-sprites.test.ts)
pushes sprites of every kind (decor, trees, crops, a fishing spot, farmers idle, walking, mid-swing and lifted,
bubbles, health bars, meets) spread over the world and in 1 px bands across each edge of the renderer's cull box,
through a fake renderer that applies the renderer's own box and point tests. At zoom 3, 1 and 0.5, at the centre,
a corner and an edge, and with juice's shake (up to 3 units) between the renderer's cull camera and the view, what
survives is identical, in the same order, with and without the early test. Shrinking the margin's sprite reach to 0
or half a tile fails ten of its twelve cases; at one tile (less than a bubble's 1.5) the case that measures the reach
fails. A screenshot after a camera drag matches the brief-66 build's.

