---
summary: Farm's first load on a weak machine (2026-12-15, cold, 4× CPU, headless) step by step, where the time and memory go, which costs brief 61 already covers, the game-industry patterns weighed against each, and the four briefs (64-67) filed from it, all done 2026-12-16 with their before and after.
updated: 2026-12-16
---

# Farm's first load

On 2026-12-15 the owner reported that Farm took a long time and a lot of the machine to load the first time on a
lower-spec laptop. This page breaks that load into steps. The numbers and the scripts are in
[verify/2026-12-15-farm-first-load/](../verify/2026-12-15-farm-first-load/README.md). They come from headless
Chromium on SwiftShader with the page's CPU slowed 4×, so only CPU milliseconds, long tasks, counters and memory
mean something ([frame-budget.md](frame-budget.md) explains why frame times on SwiftShader don't).

SwiftShader numbers matter more than usual here. Chrome falls back to SwiftShader when it blocklists a laptop's GPU
or driver, and an older, cheaper laptop is the likeliest to get that fallback. On such a machine the headless
numbers are the player's numbers.

## The load, step by step (4× CPU, medians of three cold runs)

| Step | Time | What runs |
|---|---:|---|
| Download | small | 395 KB fetched in all: 115 KB of gzipped JS, a 170 KB atlas page, manifests, the font and four tiny wasm files |
| Boot to the home screen | 2.6 s | one 2.0-2.6 s long task: importing the sim-core modules the client uses generates the whole world |
| Start to the `static-layer` message | 0.4-0.95 s | the server's `bootstrapSim` (45-71 ms) and the static-layer grid (130-290 ms, brief 34), on a server that never sleeps |
| The message's handler | 2.5 s | `bakeStaticLayer`: about 40,000 `drawImage` calls into a 3840×3840 canvas, three decorators, a 59 MB upload |
| The first game frame | 1.3-1.6 s | `getOpenWater` scans the whole map once for kelp spots, through the same slow lookups as boot |
| After the first baked frame | 5.3-8.4 s | the first tool cursor: `frameDataUrl` blocks in a 32×32 `toDataURL` |

From Start to a responsive game takes about 10-13 s at 4× CPU. Unthrottled it is still 12-20 s, because the
cursor block is a wait, not work: 9.2 and 16.4 s unthrottled against 5.3-8.4 s throttled.

Memory: Chromium's processes sit at about 645 MB on the home screen, peak at about 890-917 MB during the start
and settle at 770-835 MB in play. The start adds 59 MB of texture, a transient 59 MB canvas, and about 100 MB
more at the peak that goes away when the cursor is skipped.

## What each cost is, and the pattern that answers it

### The ground bake: brief 61, waiting on the owner

The 2.5 s handler and the 59 MB texture are what [brief 61](../briefs/todo/61-farms-ground-drawn-as-tile-chunks-if-the-laptop-agrees.md)
replaces. It draws the ground as tile chunks (about 2 MB of buffers, decoration in the shader), the static-batching
pattern applied to a tile map. It needs one reading on the owner's laptop first, because the chunks drew slowly
on SwiftShader for a reason nobody found. Nothing filed here touches the ground or `static-layer.ts`.

### The tool cursor: cook it, don't draw it at run time (brief 64)

`applyToolCursor` (render-loop.ts) makes a CSS cursor from the selected item's frame: a fresh 32×32 canvas, one
`drawImage` from the atlas page's bitmap, then `toDataURL`. In the profile that call has 8.3 s of self time. With it
skipped (a scratch-only `?nocursor`), the block is gone and frames keep coming. The cause is not proven. The
likeliest one is a synchronous readback of a GPU-held bitmap queued behind the GPU process's work, which at that
moment includes the 3840×3840 ground. Games ship cursors as assets, so no cause needs proving:
[brief 64](../briefs/done/64-farms-tool-cursors-are-cooked-files.md) has the atlas cook write them as PNG files.

**Done 2026-12-16** ([atlas-cook.md](atlas-cook.md) → Cooked cursors). The block did not reproduce on the machine
that took the after reading ([verify/2026-12-16-farm-first-load-fixes/](../verify/2026-12-16-farm-first-load-fixes/README.md)):
there `toDataURL` took 0-2 ms in the old code too, in the headless shell and in full Chromium, at 4× and 1×. So the
fix is in, but its gain (no 5-16 s block, about 100 MB less at the peak) is still unread. Read it on a machine where
the old code blocks: `cold-load.mjs` against a build from before commit `d1cde66` and one after.

### World lookups by scan: a grid built once per world (brief 65)

`regionAt` (world/regions.ts) tests the tile against all 68 regions' bounds and masks, and `isWalkable` then
tests 78 road rectangles. World generation and the render systems built at import (coral, bridges, walls,
shores) call both for every tile and its neighbours. So does the client's first-frame open-water scan. Four
tiny functions carry 1.83 s of self time before the home screen and 1.13 s in the first frame. The world is
240×240 tiles and fixed for every run (`WORLD_GEN_SEED`), so a 57,600-cell grid answers both questions in one read. This is
the spatial-grid pattern that briefs [17](../briefs/done/17-the-ghost-check-on-a-grid.md) and
[25](../briefs/done/25-farm-finds-tile-features-by-cell.md) already used, and the brief is
[65](../briefs/done/65-farm-looks-up-regions-and-walkability-in-a-grid.md).

**Done 2026-12-16** ([world-generation.md](world-generation.md) → The region grid). Same machine, back to back,
three cold runs at 4×: the long task before the home screen fell from 1,679-1,794 ms to 390-472 ms, the home screen
came at 806-924 ms instead of 2,080-2,194, and the first game frame's long task fell from 638-645 ms to 280-294 ms.
The answers are the same (an equality test over three worlds; three sim exports and the world preview
byte-identical). What remains in the boot task and the first frame was not profiled; making world generation lazy
or moving it off the main thread, which the brief left for later, has little left to win on this reading.

### Layout thrashing: a frame forces at most one layout (brief 66)

In steady play the page lays out 3.9 times a frame and recalculates style as often, though Farm's DOM is a hidden
accessibility mirror. Two things combine. `A11yMirror.update` (engine/ui) calls `appendChild` on every node every
frame, even when the node is already in place, which dirties the layout. Then Farm reads `canvas.clientWidth`,
`clientHeight` or `getBoundingClientRect()` in a dozen places during the frame (`worldPerCssX` once per world-anchored
card), and each read after a write forces a synchronous layout. That cost lands in the reader's self time:
`worldPerCssX`, a single division, holds 6.7% of the frame, and `renderRightColumnPanel` 6.6%. The fix is the
browser's own rule (read layout once, then write), in
[brief 66](../briefs/done/66-a-frame-forces-at-most-one-page-layout.md). The mirror fix helps every game.

**Done 2026-12-16** ([engine-ui.md](engine-ui.md) → Accessibility). Same machine, back to back: 3.39 and 3.45
layouts a frame before, 1.00 and 1.00 after, and 1.00 with juice popups on screen too (3.17 and 3.14 before). The
bench's `panels` mean at 4× fell from 6.84 and 6.88 ms to 2.99 and 3.51, and the frame from 18.4 and 18.6 to 13.6 and
14.8. Two reads the brief did not list had to move as well: the 2D overlay read the canvas size again at the end of
the frame (the renderer now hands it the size it read in `beginFrame`), and the renderer's `beginFrame` came after
juice positioned its popups (it now comes before). The one layout left is the browser's own, for what the frame wrote.

### Culling before the work, not after it (brief 67)

The renderer culls in `push()`, against the camera box with a 32 px margin
([performance.md](performance.md), Tier 2). `pushSnapshotSprites` does its per-sprite work first: the frame and bob,
the foliage sway test, the atlas lookup, a shadow and a new sprite object. Only then does `push()` throw most of it
away. At the default zoom a 1280×800 view shows about 27×17 of the 240×240 tiles. That per-sprite work is 20% of
the frame at 4×. [Brief 67](../briefs/done/67-farm-culls-a-snapshot-sprite-before-preparing-it.md) tests the camera
rect first. The kelp, fish and other water decor already cull first.

**Done 2026-12-16.** `pushSnapshotSprites` takes the frame's view rect and skips a sprite whose position lies more than
`SNAPSHOT_CULL_MARGIN` (two tiles of reach plus the renderer's 32 px) outside it; a test over every sprite kind and
nine views shows the renderer's survivors unchanged, in order. The bench's `pushSprites` mean at 4× fell from 3.00 and
2.99 ms to 2.12 and 2.08 on the 2026-12-16 machine. **The next lead** is the other three pushes in the same timer,
which still prepare before the renderer culls: `pushBridgeSprites` moves and pushes three pooled sprites for each of
1,074 bridge tiles (3,222 pushes a frame, each tile's sway and sag computed first), `pushBuildingSprites` builds a new
sprite and a shadow for each of 39 big structures (a seasonal frame and an atlas lookup each), and
`pushOccluderSprites` pushes 863 cached sprites, which costs only the renderer's test.

## Weighed and not filed

- **Download size and caching.** 115 KB of gzipped JS and 250 KB of assets; Caddy compresses. Not the problem.
  The six per-sheet atlas PNGs still ship in `dist/atlas/` (about 160 KB) but are never fetched, since the page
  is one texture (brief 10).
- **Shader warm-up.** Seven of nine programs link at boot. The static-layer and water-pattern programs link
  during the bake, 290 ms of compile at 4× on SwiftShader. Compiling every program behind the home screen, with
  `KHR_parallel_shader_compile` where present, is the usual answer. It waits for brief 61, which changes the
  ground's programs.
- **The noise module.** `main.ts` fetches and instantiates `noise.wasm` before the home screen, and nothing uses it:
  `bakeStaticLayer` takes it as `_noiseGen`. A few milliseconds; drop it the next time a brief touches `main.ts`.
- **Snapshot parsing.** 191 ms of 4 s in steady play at 4× (about 5%). A binary codec stays not worth doing
  ([performance.md](performance.md)).
- **The UI panels as a whole.** `panels` is 35 ms of a 74 ms bench frame at 4×. Brief 66 removes the forced layouts
  inside it; caching panel quads between changes (a retained UI that redraws only when dirty) is the next step if
  the bench still shows panels on top after 66. After 66, on the machine of the 2026-12-16 reading, `panels` is
  3.0-3.5 ms of a 13.6-14.8 ms frame, level with `pushSprites` (2.9-3.0 ms) and behind the renderer's `endFrame`
  (6.9-7.3 ms).
- **A lower render resolution without a GPU.** On SwiftShader a frame took 120-230 ms at 1280×800, almost all of it
  raster. Rendering at half resolution when the renderer string names a software rasteriser would cut that about
  4×. It changes how the game looks on those machines, so it waits for the owner's word, and for knowing whether
  the laptop in the report renders without a GPU.
- **Streaming the static layer as lazy patches** (the engine's patch path, `?patches=`). Brief 61's chunks replace
  the baked layer outright, which leaves nothing to stream.

## Order

64 first (one small change, the biggest single block), then 65 (boot and the first frame), then 66 and 67 in either
order. 61 is independent of all four and is the largest win for memory.
