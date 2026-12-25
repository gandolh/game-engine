# README images

How each image was made, so the next refresh is a re-run. Retake an image when the screen it shows changes. All were taken on 2026-12-25 in headless Chrome, which renders WebGL2 in software, so expect 3 to 10 frames per second: Playwright's Chromium launched with `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`.

| File | Shows | How to reach that state | Viewport | Data | Taken |
|---|---|---|---|---|---|
| four-games.webp | The four games in a 2×2 grid | One screenshot per game (below), each scaled to 1200×750 and stacked with a 12 px gap | 1440×900 @2x each | see each row | 2026-12-25 |
| mathquest-combat.gif | Map, then two correct answers landing as hits | `npm run dev -w @mathquest/client -- --port 5311 --strictPort`, then open the page with `?seed=1`. Click Clasa I, the top-left map node, Atacă, 4, Trimite; then Atacă, 0, Trimite | 1280×800 @1x | seed 1, grade I (problems: 6 - 2, then 4 - 4) | 2026-12-25 |
| hollow-chronicle.webp | Hollow's chronicle and metric charts beside the 3D town | Crop of the full 2880×1800 Hollow capture: top-left 1440×1360 px | 1440×900 @2x | seed 42 | 2026-12-25 |
| farm-farmers-panel.webp | Farm Valley's Farmers panel beside Pip's island | Crop of the full 2880×1800 Farm capture: 1440×1360 px starting 1440 px from the left | 1440×900 @2x | seed 0xc0ffee | 2026-12-25 |
| portal.webp | The portal with its four cards | `/games/` on the one-origin server below; the top 540 px of the page | 1440×900 @2x | the committed card art | 2026-12-25 |

## The four grid tiles

Each was captured at 1440×900 @2x, after hiding the engine's debug overlay (fps, tick, entity count), which is a plain `div` with `white-space: pre`. The games come from a local production build of `main`, served from one origin the way the VPS serves them: build each client and the portal with its base path (`FARM_VALLEY_BASE=/farm-valley/ npm run build -w @farm/client`, and the same with `CITADEL_BASE`, `HOLLOW_BASE`, `MATHQUEST_BASE` and `PORTAL_BASE=/games/`), then run `npm run server` (Farm's sim, :8787) and `PORT=8090 npm run serve-all -w @game-engine/portal`, and open the paths below on `http://localhost:8090`. Every button drawn on a canvas has a DOM twin with the same name, so a script finds it by role and calls the element's `click()`; a pointer click misses, because the twins sit under the canvas. The overlay snippet:

```js
[...document.querySelectorAll("div")].filter(d => d.style.whiteSpace === "pre").forEach(d => d.style.display = "none")
```

- **Farm Valley.** Open `/farm-valley/`, seed 0xc0ffee, Start. Zoom in two mouse-wheel steps, `+ Panels` (Farmers opens with it), 4x, and Pause on the first day. The clock is one game minute per tick from 6:00 AM, and the debug overlay shows the tick, so read it before you hide the overlay. In software rendering a minute at 4x reaches about tick 270, 10:41 AM. The sim server keeps going while the page catches up, so the exact minute varies. Park the pointer on the panel's empty area so no button shows its hover colour.
- **Citadel.** Open `/citadel/?cozy`, which skips the ruleset picker. Extend the starter road south-east with the road tool, then place two houses beside it and a well, a chapel and a market off it. Run a few days, then pick the road tool so no placement ghost shows, and park the pointer over the build bar. The layout, in tiles (the starter road is x 90–101 on y 96): road dragged from (102, 96) to (108, 96), houses at (103, 97) and (106, 97), chapel at (103, 94), market at (106, 94), well at (108, 98), which leaves Wood 14; then 4x until Day 5, back to 1x, and about 12 s for the day's event toasts to fade. Park the pointer on the bar's empty space right of the Defense row: over a button it raises a tooltip. This tile came from Citadel's dev server, whose `window.__citadel.tileToScreenCss` gives each tile's screen point.
- **Hollow.** Open `/hollow/`, set the seed to 42, Start, choose 4x and run until the chronicle's newest lines read `Y18` or `Y19` (about 45 s), then 1x.
- **MateQuest.** Open the page with `?seed=1` (it picks a new seed per visit otherwise), pick Clasa I, click the top-left map node, then Atacă, so the first problem shows. The canvas centres at 1440×900 rather than scaling, so a script should use the DOM mirror buttons (`Clasa I`, `Drumul 1 din 2: …`, `Atacă`) instead of 1280×800 coordinates.

GIF: the MateQuest frames are single screenshots, joined with ffmpeg's concat demuxer (0.25 to 1.6 s per frame, four quick frames after each answer for the hit numbers), then `fps=10,scale=960:-1` with a two-pass 128-colour palette. Screenshots convert with `ffmpeg -i shot.png -c:v libwebp -quality 82 shot.webp`.

No real names or accounts appear. The farmer, villager and hero names on screen are the games' own generated content.
