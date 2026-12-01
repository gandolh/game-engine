# A click on the canvas acts, and acts at once: the loop, before and after

Evidence for [brief 35](../../briefs/done/35-a-click-on-the-canvas-acts-at-once.md). The owner reported on 2026-11-29
that a click sometimes shows but does nothing (Citadel doesn't place the building, MateQuest doesn't take the input)
and that clicks lag. [loop.mjs](loop.mjs) is the loop that reproduced it on the built games and now passes; the
JSON files are its runs on the build before the brief (`33a0b5d`) and after it.

## Method

- **The local production build** of each client (`vite build`), served from its `dist/` by [serve.mjs](serve.mjs).
  Citadel and MateQuest run their sim in a Web Worker and need nothing else. Farm's home screen ran under
  `vite preview` with its sim server behind the `/sim` proxy, as in brief 34's
  [measure.mjs](../2026-11-30-farm-static-layer-grid/measure.mjs).
- **Headless Chromium** (Playwright's, WebGL2 on SwiftShader) in a cloud container, 1280×800, a fresh browser
  context per page. Input goes through CDP (`page.mouse`, `Input.dispatchTouchEvent`), so the browser builds the
  pointer, mouse and click events itself, as it does for a real mouse or finger.
- **The gestures**, each of which must act: a press, a 2 px move and a release (`jitter`); a press and a release with
  no game frame between them (`oneframe`: the page's `requestAnimationFrame` callbacks are held across the two);
  a click right after an in-canvas HUD click (`afterhud`); a one-finger tap with a 2 px move (`touch`), and the same
  held 800 ms (`touch hold`). Citadel: on the build bar's House button (a world click must then place a house) and
  on the world in the House tool. MateQuest: on a map node, on Atacă and on the keypad's 3. Farm: on the home
  screen's Randomize.
- **Latency**: ten plain clicks. In the page, the loop records the release, the command's `postMessage` to the sim
  worker, the snapshot that answers it, and every game frame with a pixel probe read right after the game drew
  (`readPixels` on the game's WebGL2 context, a small box where the change shows). *Visible* is the end of the first
  frame after the release in which more than 10% of the probe's pixels (1% for the typed digit) moved by more than
  40 in a channel against the last frame before the release; it reaches the screen at the next vsync. *Frame* is that
  frame's index after the release: 0 is the first frame after it.

## Before and after

| Gesture checks | Before (`33a0b5d`) | After |
|---|---|---|
| Citadel | 10 of 11: **fails** `jitter` on the House button (no tool, so the world click places nothing) | 11 of 11 |
| MateQuest | 11 of 13: **fails** `jitter` on Atacă and on the keypad's 3 | 13 of 13 |
| Farm (step 4) | 4 of 5: **fails** `jitter` on Randomize | 5 of 5 |

| Release to visible change, median of ten | Before | After |
|---|---:|---:|
| Citadel, a placing click: snapshot back | 31.1 ms | 32.2 ms |
| Citadel, a placing click: **first changed frame** | **105.3 ms, frame 3.5** | **1.6 ms, frame 0** |
| MateQuest, a typed digit (client only) | 1.5 ms, frame 0 | 1.7 ms, frame 0 |
| MateQuest, a map node to the fight (the worker's answer) | 55.5 ms, frame 1 | 54.4 ms, frame 1 |

Raw runs: [cit-before.json](cit-before.json), [cit-after.json](cit-after.json), [mq-before.json](mq-before.json),
[mq-after.json](mq-after.json), [farm-before.json](farm-before.json), [farm-after.json](farm-after.json). A frame takes
25-35 ms on SwiftShader here, so frame counts say more than milliseconds; on a GPU a frame is a few ms.

## What the loop found

- **The cause of "shows but doesn't act".** `@engine/ui`'s input dispatcher had a drag threshold of 0: any movement
  between press and release made the press a drag, and a drag activates nothing. The button went down (it shows) and
  came up without acting. Every in-canvas button in Citadel, MateQuest and Farm went through it. Taps by touch passed
  because Chrome sends a tap's compatibility mouse events at one point. MateQuest's map, with its own 5 px threshold,
  passed; so did Citadel's world clicks, which acted on the DOM `click`.
- **The lag in Citadel.** The command left on the release (0.2 ms) and the snapshot came back in about 31 ms, but the
  new building then eased in from nothing over 200 ms (brief 17's `placementScale`), so the first frame with a
  visible change was the third or fourth. The client now draws the placed building at once as a see-through stamp
  until the snapshot brings it, and the real one shows settled:
  [citadel-stamp-series.png](citadel-stamp-series.png) is the ghost before the click, the stamp (the sim's answer
  held back by the script), and the house built.
- **MateQuest's node click** waits for the worker: its own work is under 1 ms (timed in Node), and the answer reaches
  the page after the frame already under way, so it shows in frame 1 here. That is the sim's answer, which the brief
  leaves to its tick.
- `oneframe`, `afterhud` and the touch gestures passed on both builds. Citadel's other candidates (a world click
  dropped while `isPanning`, UI ownership left set for the next press) did not reproduce; both are gone with the
  move to pointer events, which ends ownership with every release and cancel and starts a pan only past the slop.

The kept regression is in the games' unit suites, against a real dispatcher:
[engine/ui input.test.ts](../../../engine/ui/src/input/input.test.ts) ("click slop"),
[Citadel input.test.ts](../../../games/citadel/client/src/main/input.test.ts) ("brief 35"),
[MateQuest canvas-input.test.ts](../../../games/mathquest/client/src/ui/canvas-input.test.ts),
[Farm ui-host.test.ts](../../../games/farm/client/src/ui/canvas/ui-host.test.ts) and
[Hollow camera-input.test.ts](../../../games/hollow/client/src/render3d/camera-input.test.ts). With the dispatcher's
old default put back, the jitter and touch cases in Citadel's and MateQuest's suites fail.

## Redo

Build each client, serve its `dist/` (`node serve.mjs <dist> <port>`), then
`node loop.mjs citadel|mathquest|farm http://127.0.0.1:<port>/ <out.json> 10`. The script exits 1 when a gesture did
not act. Playwright resolves from the machine's own install; it is not a dependency of this repo.
