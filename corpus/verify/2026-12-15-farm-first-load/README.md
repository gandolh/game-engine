# Farm's first load, cold, at 4× CPU

Evidence for [first-load.md](../../wiki/first-load.md) and briefs 64-67. The owner reported on 2026-12-15 that
Farm took a long time and a lot of the machine to load the first time on a lower-spec laptop. This folder times
the whole first load, from navigation to a few seconds of play, in a fresh browser context each run.

## Method

- **Build:** main at `6df2c1e4`, built in a scratch copy of the repo: the client's `vite build` served by
  `vite preview` (which keeps the `/sim` proxy) and the sim server's bundle run by `node`, on ports other than the
  defaults. The profiles used the same client built with `--minify false`, so function names survive.
- **Browser:** Playwright's headless Chromium, WebGL2 on SwiftShader, 1280×800, a new context per run (cold cache).
  Playwright is not a dependency of this repo: `PW_FROM=<path to a package.json whose node_modules has playwright>`.
- **Slow hardware:** CDP's `Emulation.setCPUThrottlingRate` at 4, the factor the repo already uses for a weaker
  device ([real-gpu-readings.md](../../wiki/real-gpu-readings.md)). It slows the page's main thread, not the GPU
  process or the sim server. `THROTTLE=1` turns it off.
- **What counts:** only CPU milliseconds of named work, long tasks, counters and memory. Frame times on
  SwiftShader measure the rasteriser, so none are quoted as frame rates.
- **Memory:** the summed RSS of every Chromium process, sampled every 150 ms. SwiftShader keeps textures in the GPU
  process's RAM, much as an integrated GPU keeps them in shared RAM.
- **Load:** the owner's rollout ran in another terminal during these runs, so absolute times carry noise. The
  comparisons that matter (with and without the cursor, one long task against the next) came from back-to-back runs.

## The scripts

| Script | What it does |
|---|---|
| [cold-load.mjs](cold-load.mjs) | `node cold-load.mjs <url> <out.json> [runs]`: one warm-up and `runs` timed cold loads. Boot to the home screen, Start, the `static-layer` message and its handler, the first baked frame, long tasks, GL program links and texture uploads, 2D canvases, heap and RSS. |
| [profile-load.mjs](profile-load.mjs) | `node profile-load.mjs <url> <prefix>`: one cold load under the CPU profiler. Prints the functions inside each long task of 200 ms or more, and frame gaps over 100 ms after Start. |
| [steady.mjs](steady.mjs) | `node steady.mjs <prefix>.cpuprofile [skipMs]`: inclusive and self time per function over the samples under `renderFrame`, after the first `skipMs`. |
| [layouts.mjs](layouts.mjs) | `WAIT=25000 node layouts.mjs <url>`: once the hotbar is up and `WAIT` ms have passed, counts page layouts, style recalculations and frames over 5 s. |
| [bench-4x.mjs](bench-4x.mjs) | `node bench-4x.mjs "<url>?bench&profile" <out.json>`: Farm's bench scene at 4× CPU; prints the named timers. |

[nocursor.patch](nocursor.patch) is the scratch-only change behind `?nocursor`: `applyToolCursor` returns at once.
It was never committed.

## Numbers

### Cold load at 4× CPU ([cold-4x.json](cold-4x.json), three runs after a warm-up)

| Step | Median | Runs |
|---|---:|---|
| Bytes fetched before the home screen | 394,810 | the same each run |
| Home screen ready (Start button in the page) | 2,619 ms | 3,204 / 2,619 / 2,482 |
| The long task before the home screen | | 2,552 / 2,142 / 1,979 ms |
| Start to the `static-layer` message | 858 ms | 950 / 858 / 419 |
| The message's handler (decode, bake, upload) | 2,526 ms | 2,627 / 2,526 / 2,198 |
| Start to the first baked frame | 4,675 ms | 4,971 / 4,675 / 3,900 |
| The long task after the first baked frame | | 6,891 / 5,269 / 6,204 ms |
| Chromium RSS: at the home screen, peak, playing | 641 / 890 / 773 MB | |

Texture uploads before Start: 2.1 MB. After Start: 59.2 MB, almost all of it one 3840×3840 texture, baked through
one 3840×3840 `OffscreenCanvas`. Nine GL programs link in all, seven at boot and two after Start.

### Unthrottled ([cold-1x.json](cold-1x.json), [cold-1x-nocursor.json](cold-1x-nocursor.json), unminified build)

| | With the cursor (2 runs) | `?nocursor` (2 runs) |
|---|---|---|
| Home screen ready | 1,014 / 1,081 ms | 958 / 1,045 ms |
| The long task before the home screen | 716 / 752 ms | 700 / 733 ms |
| The handler | 1,308 / 2,101 ms | 1,527 / 1,816 ms |
| The long task after the handler (the first game frame) | 353 / 352 ms | 524 / 430 ms |
| The long task after the first baked frame | **9,203 / 16,358 ms** | none over 200 ms |
| Chromium RSS peak | 904 / 917 MB | 814 / 810 MB |

### Where the long tasks go ([prof-4x.txt](prof-4x.txt), [prof-4x-nocursor.txt](prof-4x-nocursor.txt), 4× CPU)

- **Before the home screen, 2,335 ms.** World generation run by importing `@farm/sim-core/world/regions`
  (`activeWorld()` at module level) and the render systems built on it: `computeCoral` 474, `computeBridges`
  185, `computeWalls` 178, `computeShores` 132, `generateWorld` 170 ms inclusive. The self time of four lookups
  is 1,826 ms of it: `inBounds` 1,057, `regionAt` 313, `isWalkable` 270, `regionMaskAt` 186.
- **The handler, 3,957 ms.** `bakeStaticLayer` 3,302 (`drawSprite` 1,773, the decorators 1,414), a shader
  compile inside `bakeWaterPattern` 290, `decodeStaticLayer` 191.
- **The first game frame, 1,376 ms.** `getOpenWater` (water-decor.ts) scans the map once through `isWalkable`:
  1,150 ms.
- **After the first baked frame, 8,439 ms.** `applyToolCursor` → `frameDataUrl` → `rasterize`: 8,310 ms of self
  time in a function that draws one 16×16 frame into a 32×32 canvas and calls `toDataURL`. With `?nocursor` the
  task is gone and frames keep coming (gaps of 117-233 ms, the SwiftShader frame).

### Steady play

- At 4×, default zoom, the `renderFrame` samples after the start ([prof-4x-nocursor.txt](prof-4x-nocursor.txt) via
  steady.mjs): `renderUiPanels` 34.6% (world-anchored cards 11.5%, of which `worldPerCssX` self 6.7%; the hotbar 9.7%;
  the right column 7.4%, of which 6.6% self; the mirror's `update`/`reconcile` 7.3%, with `appendChild` 3.8% self),
  `endFrame` 26.9%, `pushSnapshotSprites` 20.3% (self 11.3%, `resolveFrameAndBob` 5.3%, `seasonalTreeFrame` 3.2%,
  `frameToAtlasId` 2.1%). Over the last 4 s of that profile the main thread split 1,530 ms in frames, 191 ms in
  WebSocket messages, 989 ms native and 1,194 ms idle.
- The bench scene at 4× ([bench-4x.json](bench-4x.json)): `frame` mean 74.0 ms, `panels` 35.2, `render.endFrame` 20.8
  (`ui.flush` 7.1), `pushSprites` 14.5, `render.sort` 1.7, `interp` 0.9; 1,929 sprites drawn a frame on average.
- Page layouts (layouts.mjs, unthrottled, 5 s of play): 3.86 and 3.90 layouts and as many style recalculations a
  frame, 2.3-2.6 ms of layout and 0.5-0.9 ms of style a frame. A canvas game whose DOM did not change should need none.

### The server

- The Farm stack does not sleep (no Sablier entry), so no cold start sits in front of the first load.
- With `tsx`, importing the world takes 464 ms once per process; `bootstrapSim` takes 71, 53 and 45 ms for seeds
  0xc0ffee, 1 and 2. Brief 34 put the static-layer grid at 130-290 ms per send.
