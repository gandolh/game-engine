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

- [ ] The `static-layer` message for seed `0xc0ffee` is at most 400 KiB of JSON.
- [ ] The round-trip test passes for all four seasons.
- [ ] Between Start and the first bake the loading screen is shown: a test on the boot sequence, or a screenshot series
      in the verify folder.
- [ ] Before and after numbers (size, Start to first baked frame at "Fast 4G") are in the outcome.
- [ ] `npm run check` exits 0 and `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts farm-valley all` from the vps-deploy checkout (the server and the client both change).

## Owner decisions

- Reported 2026-11-29 (owner): the islands' tiles appear late after Start. The grid encoding, the loading screen rule
  and leaving the bake where it is are the controller's calls, from the measurement above.
