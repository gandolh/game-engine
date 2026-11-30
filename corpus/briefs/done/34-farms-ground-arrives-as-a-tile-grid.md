# Task 34: Farm's ground arrives as a tile grid, and the loading screen waits for it

**Depends on:** nothing.

**Builder:** Opus (the sim protocol, the client's boot).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-11-29 the owner reported that after Start, Farm Valley shows the islands' buildings, fences and trees on bare
water, and the island tiles appear only some time later. Their screenshot shows `tick 0`, `ents 0`.

The controller measured the live build the same day (headless Chrome, a fast connection, seed `0xc0ffee`):

| After the Start click | |
|---|---:|
| WebSocket `attach` | 0.6 s |
| `static-layer` message arrives | 2.2 s |
| its size (JSON) | 4,818 KiB |
| the long task that parses and bakes it | 517 ms |
| first `snapshot` | 2.9 s |

The ground is baked only when `static-layer` arrives (`client/src/main/static-layer.ts`, `bakeStaticLayer` →
`client.onStaticLayer`). The message is one JSON object per static sprite (`buildStaticLayerSprites`,
`sim-core/src/render-systems/static-layer.ts:216`: x, y, width, height, frame, atlasId, rotation, layer, alpha), most of
them the 240x240 tile grid. On a slower connection than the controller's, the 4.8 MB takes seconds, which is the gap the
owner saw. The server sends it again at every season change (`server/src/sim-host.ts:307`), to every client of the run.

## Decisions

All settled. None of them is open.

- **The tiles travel as a grid.** The message carries a frame table and one index per tile (a `Uint16Array`, base64 in
  the existing JSON message, so the protocol stays one format), plus the grid's origin and tile size. Static sprites that
  aren't one-per-tile (structures, bridges, decor) stay a sprite list.
- **The client expands it back** to the `Sprite[]` the bake takes today, so the renderer, the patches and the three
  decorators don't change. The bake draws sprites in list order (`spritesInRect` keeps it), so the decoded list must
  draw identically to today's.
- **The season re-send uses the same form.**
- **The loading screen stays up** ("Starting sim…") until the first static layer is baked. No frame shows the world
  without its ground.
- **Not in this brief:** generating the world on the client from the seed (it would duplicate the sim's world
  generation on the main thread), and moving the bake to a worker. If the bake alone still takes over 200 ms after this
  change, write a todo with the number.

## Files you OWN

- `games/farm/sim-core/src/render-systems/static-layer.ts`, `games/farm/sim-core/src/protocol/messages.ts` and a new
  encode/decode module beside them, with tests
- `games/farm/server/src/sim-host.ts`, `games/farm/server/src/run-registry.ts` (only where they build or cache the
  message)
- `games/farm/client/src/net/sim-client/client.ts`, `games/farm/client/src/main/static-layer.ts`,
  `games/farm/client/src/main.ts` (the loading screen's end)
- `corpus/` pages for this brief: the outcome, `log.md`, a line in the wiki page that describes the static layer

## Files you must NOT touch

- `engine/` (the renderer and its bake), `games/farm/atlas-recipes/` (brief 33's), the other games.

## Steps

1. Take the "before": the message size and the time from Start to the first baked frame, on the local build with Chrome
   DevTools' "Fast 4G" throttle, three runs, median.
2. The grid encoding and its decoder, with a round-trip test: for the seed's world in every season, decode(encode(x))
   draws the same as x.
3. Server and client switch to it, the season re-send included.
4. The loading screen ends on the first bake, not on connect.
5. The "after", the same way as step 1.

## Acceptance

- [x] The `static-layer` message for seed `0xc0ffee` is at most 400 KiB of JSON.
- [x] The round-trip test passes for all four seasons.
- [x] Between Start and the first bake the loading screen is shown: a test on the boot sequence, or a screenshot series
      in the verify folder.
- [x] Before and after numbers (size, Start to first baked frame at "Fast 4G") are in the outcome.
- [x] `npm run check` exits 0 and `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts farm-valley all` from the vps-deploy checkout (the server and the client both change).

## Owner decisions

- Reported 2026-11-29 (owner): the islands' tiles appear late after Start. The grid encoding, the loading screen rule
  and leaving the bake where it is are the controller's calls, from the measurement above.

## Outcome

Done 2026-11-30, waiting on the deploy. Evidence: [the verify folder](../../verify/2026-11-30-farm-static-layer-grid/README.md).

| Fast 4G, seed 0xc0ffee, median of three | Before (`31124b2`) | After |
|---|---:|---:|
| `static-layer` message (JSON) | 4,817.7 KiB | 251.9 KiB |
| Start to the message | 5,728 ms | 645 ms |
| **Start to the first baked frame** | **6,771 ms** | **1,768 ms** |

Measured on the local production build (`vite preview` and the server's bundle under `node`) in headless Chromium,
with DevTools' "Fast 4G" preset set over CDP; the verify README has the method, each run, and the series.

**The wire.** [static-layer-codec.ts](../../../games/farm/sim-core/src/protocol/static-layer-codec.ts) packs the list
onto the 240×240 grid: a frame table of 141 looks (frame, atlas, rotation, layer, alpha), the ground as one `Uint16`
index per tile, the 11,372 tile sprites above it as (tx, ty, look) `Uint16` triples, both base64 in the JSON, and a
sprite list for anything off the grid (empty for Farm today). `decodeStaticLayer` gives back the exact list in its
order, so the bake, the ambient anchors and the tile-chunk decor are untouched. The server sends it at the start, at
each season change and to a late joiner (`buildStaticLayerGrid`); `SimClient` decodes it.

**The loading screen.** The game's render loop used to start on connect and draw over the loading screen from its
own `requestAnimationFrame` loop, which is the owner's screenshot (buildings on bare water, `tick 0`, `ents 0`). It
now starts on the first bake, and the loading screen's loop is cancelled in the same call
([loading-handover.ts](../../../games/farm/client/src/main/loading-handover.ts)).

**The bake.** It still takes about 630 ms in this headless setup (91% of the 695 ms message handler, by CPU profile),
over 200 ms, so it is a todo: [2026-11-30-farm-static-layer-bake-takes-over-200-ms.md](../../todos/2026-11-30-farm-static-layer-bake-takes-over-200-ms.md).
The game's first frame after it is a 400-580 ms long task here (the loop's first-frame setup and the static layer's
upload); the setup used to run at Start and now runs after the bake.

**Deviations.**

- The brief expected only the ground as a grid and the rest as a sprite list. The rest is 11,372 tile-sized sprites
  (5,362 shores, 4,577 walls, 8 boats, and 1,425 coral, set pieces, seabed life, interior decor, fishing, casino and
  port statics and plot tiles), about 1.3 MB as sprite objects, over the 400 KiB bound; they travel as (tx, ty, look)
  triples. The sprite list is kept for anything off the tile grid. The buildings and bridges aren't in the static
  layer; they are pushed every frame.
- The frame table holds looks rather than bare frames, since the triples need rotation, layer and alpha.
- The loading screen already waited for the bake and the first frame; the fault was the second loop drawing over it.
  It now ends on the first bake alone, as the brief says; `?bench` still starts on the first frame with the sim's
  sprites.
- A new module beside `main.ts`, `main/loading-handover.ts`, holds the handover so the boot sequence has a test.
- `run-registry.ts` needed no change (it caches the message object); its test's fixture moved to the grid form.
- "Fast 4G" is DevTools' preset applied through CDP in headless Chromium, not the DevTools panel.

Commits: 78a6368 (the tile grid: codec, round-trip test, server and client), e8291f6 (the loading screen), and the
closeout.
Checks run: `npm run check` exited 0 after the last code change (typecheck, lint, format:check, check:conventions,
test); the codec, client, server and sim-core tests beside the changes; `bash corpus/lint.sh` passes.
Checks skipped: `npm run gates` (the Acceptance doesn't name it); a reading on a real device (none here); the
brief-board steps (brief-board was not available in this session).
Owner steps: `node cli.ts farm-valley all` from the vps-deploy checkout (the server and the client both change).
