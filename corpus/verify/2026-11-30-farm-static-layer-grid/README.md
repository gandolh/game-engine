# Farm's static layer as a tile grid: before and after

Evidence for [brief 34](../../briefs/done/34-farms-ground-arrives-as-a-tile-grid.md): the size of the `static-layer`
message for seed 0xc0ffee, the time from Start to the first frame drawn with the ground under Chrome DevTools'
"Fast 4G" throttle, and a screenshot series of the same stretch, on the build before the brief (`31124b2`) and after
it (`e8291f6`).

## Method

- **The local production build**: the client's `vite build` served by `vite preview` (which keeps the `/sim`
  proxy), and the sim server's Vite bundle run by `node`, both on ports other than the defaults.
- **Headless Chromium** (Playwright's, WebGL2 on SwiftShader) in a cloud container, 1280×800.
- **Fast 4G** is DevTools' preset, set through CDP's `Network.emulateNetworkConditions`: 165 ms latency,
  1,012,500 B/s down, 168,750 B/s up. It reaches the WebSocket: unthrottled, the old message arrived 2.1 and
  2.5 s after Start ([before-unthrottled.json](before-unthrottled.json), an earlier version of the script; the
  controller's live reading was 2.2 s); throttled, 5.5 to 5.8 s.
- **Runs**: a fresh browser context each, one warm-up run, then three timed runs; the median of the three. Start is
  clicked through the accessibility mirror's Start button on the default seed, 0xc0ffee.
- **In the page**, [measure.mjs](measure.mjs) wraps the WebSocket's `onmessage` and times the client's own handler
  for the `static-layer` message (parse, decode and bake). The **first baked frame** is the start of the animation
  frame after the first one drawn with the ground, so that one is on screen.
- **The bake's share**: two more runs per build with a CPU profile (100 µs samples), summing the inclusive CPU time
  under `renderer.bakeStaticLayer` ([before-profile.json](before-profile.json), [after-profile.json](after-profile.json)).
  The profiler slows the page, so these runs aren't in the timings.

## Numbers

| Fast 4G, seed 0xc0ffee | Before | After |
|---|---:|---:|
| `static-layer` message (JSON) | 4,817.7 KiB | 251.9 KiB |
| the same, deflated (zlib in Node; the server sends with permessage-deflate) | 155.6 KiB | 33.1 KiB |
| Start to the message's handler | 5,728 ms (5,544 / 5,728 / 5,783) | 645 ms (629 / 645 / 729) |
| the handler: parse, decode, bake | 801 ms (773 / 801 / 926) | 695 ms (605 / 695 / 748) |
| **Start to the first baked frame** | **6,771 ms** (6,704 / 6,771 / 6,822) | **1,768 ms** (1,666 / 1,768 / 2,000) |
| Start to the first snapshot | 6,841 ms | 1,839 ms |

Raw runs: [before.json](before.json), [after.json](after.json). Parsing the old message took 16-35 ms in the page;
the new one parses in under 1 ms and decodes in 5-20 ms (timed in Node). The bake didn't change: under the profiler
`renderer.bakeStaticLayer` took 598-960 ms before and 781-1,059 ms after, 87-93% of the handler in every run. So the
bake alone is about **630 ms** after the change (91% of the 695 ms handler), over the brief's 200 ms; the todo is
[2026-11-30-farm-static-layer-bake-takes-over-200-ms.md](../../todos/2026-11-30-farm-static-layer-bake-takes-over-200-ms.md).

On the server, per send (Node, seed 0xc0ffee): building the sprite list takes 130-290 ms either way, and packing it
about 25 ms more; `JSON.stringify` went from 21-32 ms to under 1 ms and deflating from 28-40 ms to 5-10 ms.

## The series

- [series-before.png](series-before.png): from +0.32 s to +5.41 s after Start the canvas shows the islands' buildings,
  bridges and trees on bare water, with `tick 0` and `ents 0` in the overlay, the owner's report of 2026-11-29. The
  game's render loop was drawing over the loading screen. The ground is there at +7.05 s.
- [series-after.png](series-after.png): the loading screen, "Starting sim…", at +0.02, +0.34 and +0.65 s. The message
  arrived at +0.71 s; the next shot, at +2.10 s, is the world with its ground. No screenshot can be taken while the
  page is busy with the bake, so there are no shots in between.

The rule itself is tested in
[loading-handover.test.ts](../../../games/farm/client/src/main/loading-handover.test.ts): the game's loop starts on the
first bake and not before, and the loading screen ends in the same call.

The small empty box at the top left of the loading screen is the debug overlay: the panels create it before the bake
and the game's loop fills it in.

## Redo

Serve each build as [measure.mjs](measure.mjs)'s header shows, then:

- `node measure.mjs http://localhost:4183/ after.json 3` for the timings;
- `PROFILE=1 node measure.mjs http://localhost:4183/ after-profile.json 2` for the bake's share;
- `node measure.mjs http://localhost:4183/ shots.json 1 <shots-dir>` then
  `node sheet.mjs shots.json "<title>" series.png` for a series.
