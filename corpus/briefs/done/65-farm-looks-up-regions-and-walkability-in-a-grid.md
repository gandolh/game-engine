# Task 65: Farm looks up regions and walkability in a grid

**Origin:** the first-load reading of 2026-12-15 ([first-load.md](../../wiki/first-load.md),
[the verify folder](../../verify/2026-12-15-farm-first-load/README.md)). A light optimization under the owner's rule of
2026-11-23 ([decisions.md](../../wiki/decisions.md) → Frame budget). The same pattern as briefs
[17](../done/17-the-ghost-check-on-a-grid.md) and [25](../done/25-farm-finds-tile-features-by-cell.md): build the
static data into cells once, read one cell per question.

**Builder:** Sonnet ([routing.md](../../routing.md)).

**Depends on:** none.

**Before you start:** run `brief-board guide`.

## Context

Before Farm's home screen appears, the page spends 2-2.6 s (at 4× CPU) generating the world, and most of that time
goes to asking "which region is this tile in?" by checking every region in turn. The first game frame asks the same
question for the whole map again. A grid built once per world answers it in one read.

In `games/farm/sim-core/src/world/regions.ts`:

- `regionAt(x, y)` walks `REGIONS` (68 regions on the default world) and returns the id of the first whose bounds
  and mask contain the tile (`regionMaskAt`, which calls `inBounds`), or `null`.
- `isWalkable(x, y)` is `regionAt(x, y) !== null`, or else true if the tile is inside any of the 78 `ROADS`
  rectangles.
- The world is generated for `WORLD_GEN_SEED` by `activeWorld()`, which the module calls at load, and
  `setActiveWorld(world)` swaps every region export (`REGIONS`, `ROADS`, the named tiles) at once. The world is
  240×240 tiles (`WORLD_WIDTH`, `WORLD_HEIGHT`) and is the same for every run seed.

Who calls them in a loop over tiles: world generation and the render systems computed when the client imports
them (`computeCoral`, `computeBridges`, `computeWalls`, `computeShores`), and the client's first frame through
`getOpenWater` in `games/farm/client/src/render/water-decor.ts`. The server imports the same modules once per
process, and the sim calls `isWalkable` while it runs.

## What is known

- **Before the home screen**, cold, 4× CPU: one long task of 1,979-2,552 ms. In its profile `inBounds` has 1,057 ms
  of self time, `regionAt` 313, `isWalkable` 270, `regionMaskAt` 186: 1,826 of 2,335 ms. Unthrottled the task is
  700-752 ms.
- **The first game frame** at 4×: 1,284-1,613 ms, of which 1,150 ms is `getOpenWater` → `isWalkable`.
- **The server**, under `tsx`: importing the world takes 464 ms once per process; `bootstrapSim` takes 45-71 ms per run.
- `walkable-grid.ts` already builds the pathfinder's grid from the same regions and roads, once per sim. It stays as
  it is.

## Decisions

All settled. None is open.

- **One grid per active world**, built inside `setActiveWorld` (so also on the first `activeWorld()`), in
  `regions.ts` or a module beside it. One cell per tile holds the index into `REGIONS` (plus one, 0 for none) of the
  first region in `REGIONS` order whose mask contains the tile, so `regionAt` keeps today's "first region wins". A
  second array holds walkability: a region, or inside a road.
- **Same answers for every input.** For a tile inside the world, `regionAt` and `isWalkable` read the grid. For a
  tile outside it they keep today's scan, so an out-of-range call answers as it does now.
- **Nothing goes stale.** Before switching, grep for every write to region data after `setActiveWorld`: `REGIONS` or
  `ROADS` contents, a region's `bounds` or `mask`. Each one, if any exists, rebuilds the grid. The outcome lists what
  the grep found (2026-12-15's reading of the code found none).
- **Behaviour doesn't change.** This is a refactor of how a question is answered. Prove it with byte-identical
  multi-seed `EXPORT=json` runs and a byte-identical world preview, as the repo's determinism rule asks.
- **The callers stay as they are.** `computeCoral`, `getOpenWater` and the rest get faster without edits. Leave
  making world generation lazy, or moving it off the main thread, for later: after this brief the import should cost
  a fraction of what it does now, and the reading will say whether anything is left to move.

## Files you OWN

- `games/farm/sim-core/src/world/regions.ts` and `regions.test.ts`, and a new grid module beside them with its test
- `corpus/verify/` (a new dated folder), `corpus/wiki/first-load.md`, `corpus/wiki/world-generation.md` (one
  paragraph on the grid), `corpus/log.md`

## Files you must NOT touch

- `walkable-grid.ts`, `coral.ts`, `generate-world`, the render systems, `water-decor.ts` and every other caller
- The pathfinder, every system, the scheduler order
- Citadel, Hollow, MateQuest

## Steps

1. Take the "before": three cold runs at `THROTTLE=4` with the verify folder's `cold-load.mjs` on a local production
   build. Write down the long task before the home screen and the first game frame's long task (the second long task
   after Start). Time the server's world import and `bootstrapSim` as the verify README did.
2. Save the "before" sim output: `SEED=<s> TICKS_PER_DAY=20 MAX_DAYS=10 EXPORT=json EXPORT_FILE=<scratch>/before-<s>.json
   npm run sim` for seeds `0xc0ffee`, `1` and `2`, and `npm run preview` into a scratch file. Keep these runs this
   small (the routing's resource limit); no full determinism check is needed.
3. Build the grid and switch both lookups.
4. Write the equality test: for the default world and two more generated worlds (`generateWorld(seed)` then
   `setActiveWorld`, restoring the default world afterwards), every tile of the world and of a two-tile ring
   outside it gives the same `regionAt` and `isWalkable` answer as the old scan, which the test keeps as its
   reference.
5. Take the "after" the same way and diff the three exports and the preview.

## Acceptance

- The equality test passes.
- The three `EXPORT=json` files and the preview PNG are byte-identical before and after.
- At 4× CPU, in three cold runs, the long task before the home screen is under 900 ms in every run (before:
  1,979-2,552) and the first game frame's long task under 500 ms (before: 1,284-1,613).
- The server's import time and `bootstrapSim` time, before and after, are in the outcome. They carry no bar.
- `npm run check` passes.

## Owner steps

- Deploy Farm from the vps-deploy checkout: `node cli.ts farm-valley all` (the sim code runs on the server and in the
  client).

## Outcome (2026-12-16)

Built as written (commit `fe57465`). Both bars are met; the numbers are in
[verify/2026-12-16-farm-first-load-fixes/](../../verify/2026-12-16-farm-first-load-fixes/README.md).

- **The grid.** `games/farm/sim-core/src/world/region-grid.ts`: `buildRegionGrid(regions, roads)` fills a
  `Uint16Array` (region index plus one, the first region in order wins) and a `Uint8Array` (walkable), clipped to
  the 240×240 world. `setActiveWorld` builds it, so the module's own first `activeWorld()` and every `bootstrapSim`
  do too. `regionAt` and `isWalkable` read one cell when `gridCell(x, y)` finds a whole-number tile inside the world,
  and keep the old scan for anything else (outside, fractional, `NaN`). `inBounds` and `regionMaskAt` moved into the
  grid module so it imports nothing from `regions.ts` (no import cycle); `regions.ts` re-exports `regionMaskAt`, so
  `build.ts` and the tests import it as before. No caller changed.
- **Nothing goes stale.** The grep for writes after `setActiveWorld` (array mutators on `REGIONS`/`ROADS`, assignments
  to `.bounds`, `.mask` or a road's edges, any write into a mask) found only the two mask fills during generation
  (`carveCorners` in `regions.ts`, and `organic-mask.ts`, which nothing outside its test imports), both on fresh
  arrays before a world is set. Nothing rebuilds the grid but `setActiveWorld`.
- **Tests.** `region-grid.test.ts` keeps the old scan as its reference and compares `regionAt` and `isWalkable` on
  every tile of the default world and of world seeds 1 and 2, plus a two-tile ring outside and five odd inputs
  (fractional, `NaN`, `-0`, `Infinity`); it restores the default world afterwards. Unit cases cover first-region-wins
  on a shared tile, a masked-out tile falling to the next region, roads clipped at the edge, and `gridCell`. Leaving
  one road out of the grid made the equality test fail, naming the road's tiles.
- **Behaviour.** The three `EXPORT=json` runs (seeds 0xc0ffee, 1, 2; 20 ticks a day, 10 days) and the world preview
  are byte-identical before and after.
- **At 4×, three cold runs each, back to back:** the long task before the home screen went from 1,679-1,794 ms to
  390-472 ms (bar: under 900), the first game frame's long task from 638-645 ms to 280-294 ms (bar: under 500). The
  home screen came at 806-924 ms instead of 2,080-2,194.
- **The server** (no bar): world import 91-94 → 76-97 ms, the rest of `sim-bootstrap` 127-129 → 98-134 ms,
  `bootstrapSim` 47-51 / 32 / 28-29 → 42-52 / 27-33 / 25-28 ms for seeds 0xc0ffee, 1, 2. On this machine the world
  import is far below the 464 ms of 2026-12-15, which was another machine under load.
- **Gate.** `check:fast` and the world tests passed here; the full `npm run check` ran once after brief 67.

**Owner steps:** from the vps-deploy checkout, `node cli.ts farm-valley all` (the sim code runs on the server and in the
client).
