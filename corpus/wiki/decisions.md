---
summary: Locked tech choices that future briefs must not relitigate — stack, sim, ECS, renderer (WebGL2-only as of 2026-08-18; static-layer patches past 4096 px and the no-flip texture upload, 2026-11-03; every game on requestAnimationFrame, 2026-11-21), assets, palette, concurrency, tick-pump/speed semantics, build & verify gates (the turbo cache-key rule, the Node-importable barrel rule), the docs build's `domutils` layer (2026-12-24), WASM, and the gameplay source-of-truth.
updated: 2026-12-24
---

# Locked Decisions

Tech choices that are settled. Listed here so future briefs and reviews don't relitigate them. Change requires an explicit revisit + note in [log.md](../log.md).

## Stack

- **TypeScript strict.** No `any` escape hatches without a comment.
- **npm workspaces.** Not pnpm/yarn.
- **Vite** for dev/build.
- **Vitest** for tests; `node` env for engine, `jsdom` env for farm-valley UI.
- **Pinned versions.** No `^` or `~` in any `package.json`. Reproducibility wins.
- **No `.js` import suffixes.** TypeScript-style imports throughout.

## Sim

- **Fixed step at 20 Hz.** Render interpolates with `alpha`.
- **Fully deterministic.** Seeded `Rng` (mulberry32). No `Math.random` or `Date.now` in sim code.
- **Save model:** seed + event-sourced input log. Not snapshots.

## ECS

- **In-house ECS** at [engine/core/src/ecs/world.ts](../../engine/core/src/ecs/world.ts). Replaced miniplex in commit `020406d` to drop the external dep.
- **BDI as components.** `Beliefs` / `Desires` / `Intentions` + an `FSMState` component. Deliberation system dispatches by `Personality` tag.

## Renderer

- **WebGL2 is the single render backend.** *(Decided 2026-08-18 by user directive — supersedes "WebGPU-first, with Canvas2D as the fallback backend" (2026-07-09), which itself superseded "Canvas2D, not WebGPU".)* **✅ SHIPPED 2026-08-18.** `render/canvas2d/`, `render/webgpu/` and `render3d/webgpu/` are **deleted**; `@webgpu/types` and `wgsl_reflect` are gone from every package. The only backend is `engine/core/src/render/webgl2/` (2D) + `engine/core/src/render3d/webgl2/` (3D). All four games were verified rendering in a real browser. Build record: [todos/2026-08-18-webgl2-00-BUILD-ORDER.md](../todos/closed/2026-08-18-webgl2-00-BUILD-ORDER.md) · [todos/2026-08-18-webgl2-BUILD-STATE.md](../todos/closed/2026-08-18-webgl2-BUILD-STATE.md).

  **Why.** WebGPU compatibility. As of 2026-08 it ships in Chrome/Edge 113+, Safari 26 (macOS Tahoe 26 / iOS 26), and Firefox 141 (Windows) / 145 (macOS ARM64) — but **Firefox on Linux is still unshipped**, Android is in progress, and the no-hardware-acceleration tail (VMs, remote desktops, headless) has bitten this project twice already. Both 2D clients hard-forced `backend: "webgpu"`, so an unsupported browser got a **blank canvas**. WebGL2 is ~98% supported and universal on desktop since ~2017.

  **Why not keep WebGPU as a fast path with WebGL2 as the fallback.** The "passes come in pairs" rule from the 2026-07-09 entry had *already* drifted with only two backends: `setCloudOptions` existed only on WebGPU, and `OverlayFn` was honoured on Canvas2D and silently ignored on WebGPU. Paying that parity tax across a larger surface, forever, buys a fast path for browsers that mostly already run WebGL2 fine. One backend retires the tax.

  **Why Canvas2D's own justification didn't hold.** It was kept as "a real, tested second backend for the `node` test env" — but both backends were always tested against **stubs** (`canvas2d.test.ts` stubbed `getContext`, `webgpu/renderer.test.ts` stubbed `requestAdapter`). The stub, not the backend, is what makes `node`-env render tests work.

  **What this gives up, stated plainly:** compute shaders and storage buffers (neither was in use — audited 2026-08-18: zero `@compute` across all 7 WGSL files, and exactly one storage buffer, the `scene3d` materials table, which becomes a `std140` UBO), and WebGPU's lower per-draw CPU overhead — acceptable because the engine runs far under frame budget on real hardware (~1.4–2.3 ms of a 16.6 ms render budget, see [performance-measurements.md](performance-measurements.md)).

  **The replacement standing rule:** one backend, and **every colour in GLSL comes from a palette-role uniform** — no literals in shader source, enforced by `glsl-lint.test.ts` (one copy per shader directory: the lint globs from its own folder, so `render/webgl2/shaders/` and `render3d/webgl2/shaders/` each need their own).

  **Two non-obvious constraints this migration established — do not "tidy" either away:**
  1. **The renderer must be imported DYNAMICALLY.** `createRenderer` uses `await import("./webgl2/renderer")`, and `render/index.ts` exports `WebGl2Renderer` as a **type only**. The WebGL2 passes `import … from "*.glsl?raw"`, which only a bundler resolves — a static import or a value export crashes every Node consumer (both game servers, `run-sim`, `world-preview`, `citadel-sim`, `hollow-sim`) with `ERR_UNKNOWN_FILE_EXTENSION`. This happened once during the migration and **typecheck plus 689 passing tests did not catch it.**
  2. **Verification must include running things.** A green typecheck and a green suite say nothing about whether the app or the headless tools still start. `npm run build`, `sim`, `sim:citadel`, `sim:hollow` and `preview` are part of the gate, not ceremony.

- **A static layer past 4096 px or the device's limit is drawn as patches (decided and built 2026-11-03).**
  This replaces brief 07's single cached texture for any layer past either limit. A layer up to 4096 px a side
  (`SINGLE_TEXTURE_MAX`) that the device allows keeps one texture, which leaves Farm's 3840 px bake unchanged. A
  bigger one is cut into square **patches** (2048 px, or `MAX_TEXTURE_SIZE` if smaller). Each is baked from its own world
  region the first time the view touches it, and far ones are freed. A painted image arrives already cut, and loads
  the same way. Built record: [asset-pipeline.md](asset-pipeline.md) → *Patches as built*.
  - **Why.** One texture caps a world at `MAX_TEXTURE_SIZE`. Citadel's 6144 px boot bake failed on a
    4096 device, and Farm's 3840 px bake failed on a 2048 one. The owner wants worlds twice Farm's width
    on desktop while phones still run
    ([research](../todos/closed/2026-10-27-tiled-textures-for-large-assets-research.md)).
  - **Why 4096 and not the device's limit.** A desktop allows 8192 to 16384 px, so a world twice Farm's
    width (7680 px) would fit one texture there. That is 225 MB of texture held whatever the view, on a size
    phones can't load. Past 4096, which nearly every device supports, patches keep memory to the view.
  - **Rejected: Citadel's re-baking window, moved into the engine.** It re-bakes on every pan past
    its pad, and its size follows the camera, which is how the boot bake reached 6144 px. Citadel moves
    onto patches and its window code is deleted.
  - **Rejected: a quick cap in Citadel first.** The owner folded the boot fix into the patches work
    instead of writing code that would be deleted.

- **Every game draws on `requestAnimationFrame`, Farm included (2026-11-21, brief 08).** This reverts brief 84's
  call (2026-06-12) to keep Farm's uncapped `setTimeout(renderFrame, 0)` loop for input latency. Farm now
  draws one frame per animation-frame callback, with its timestamp as `nowMs`
  ([render-loop.ts](../../games/farm/client/src/main/render-loop.ts), `animationFrameLoop`). **Why:** a frame the
  display never shows still costs CPU, GPU and battery, which on a phone is heat and then throttling; a
  timer loop drifts against vsync, so the frames shown are spaced unevenly; input read at the top of a
  display-paced frame is at most one frame old, which is what browser games ship; and the other three games
  already ran this way. Do not bring the timer loop back for "lower latency".
  ([brief](../briefs/done/08-farm-renders-on-request-animation-frame.md))

- **Every texture upload keeps `UNPACK_FLIP_Y_WEBGL` off; a source's top row is v=0 (fixed 2026-11-03).**
  Every shader here reads v=0 as the top edge, which is WebGL's default for any source. The WebGL2 port
  set the flag on, on the belief that WebGL stores images bottom-up. It does not, and the flag flips canvas
  sources while it is ignored for ImageBitmaps. So the atlases (ImageBitmaps) were right, and every baked static
  layer (a canvas) was drawn upside down under them: the houses in water in the README's Farm image.
  A mock GL can't see orientation, so the check is in a browser: the patch harness puts a sand band on its
  top edge only. Do not "restore" the flip.

## Frame budget (2026-11-20)

- **Every game holds 60 fps on the reference devices, measured as a percentile, gated on counters.**
  *(The owner, 2026-11-20; recorded by brief 05.)* The rule: in each game's bench scene, on each
  reference device, the frame interval's 95th percentile is at most 16.7 ms and fewer than 1% of frames
  take longer than 33.3 ms. A 120 Hz display does not raise it. The reference devices are the Windows 11
  laptop with the AMD Radeon integrated GPU (Chrome, ANGLE on Direct3D 11) and the owner's Android phone
  (Chrome). The plan and the briefs that build toward it are on [frame-budget.md](frame-budget.md).
  - **Why a percentile and not an average fps.** An average hides the hitches players feel; p95 and the
    long-frame share are what studios gate on.
  - **Why builders gate on counters.** A builder's sandbox renders on SwiftShader, a CPU rasteriser whose
    frame times this repo has twice learned not to trust. So a brief's acceptance uses what the GPU does
    not change (draw groups, GL draw calls, UI quads, texture bytes uploaded, the CPU milliseconds of
    named steps), and the real-GPU reading is an owner step. The shared `?profile` export
    (`game-engine-profile/1`, [performance-measurements.md](performance-measurements.md) → Measuring)
    carries both.
  - **Revisited 2026-11-23: the phone is estimated, not measured.** *(The owner, 2026-11-23: "skip
    mobile performance and assume some proportion on the laptop capability".)* The laptop is the one
    measured reference device. The rest is the session's reading, for the owner to overrule: the factor
    is 4× (Chrome's and Lighthouse's stand-in for a mid-tier phone CPU, assumed for the GPU too), and an
    estimate informs a decision but never fires or closes a measure-first todo, because it rests on an
    assumed factor. Read as a gate, it would fail Farm. The method and the first estimate are on
    [real-gpu-readings.md](real-gpu-readings.md). The session had offered driving the phone's Chrome over
    USB debugging, which would measure it; an Android emulator would only measure the laptop again. For
    context: the portal marks all four games as not playable on phones (`playsOnPhones: false` in
    `portal/src/games.ts`).
  - **Revisited 2026-11-23: light optimizations don't wait for a number.** *(The owner, 2026-11-23:
    "Optimizations are cool and we should do it if it's not too heavy, complex or refactors too many
    components.")* The rule "nothing that only helps speed gets built before a number says it is needed"
    is replaced: every measure-first todo became a brief (16–23), each kept to a contained first step.
    A brief that would need a large refactor stops at its spike or its first game, and the next step is a
    new brief. Measuring stays: each brief times what it changes, before and after.
  - **Rejected: frame times read in the sandbox as the gate.** They measure the rasteriser, not the game.

## Assets

- **Build-time procedural atlas** via [tools/atlas-builder](../../tools/atlas-builder/). PNG + JSON manifest. No external art pipeline.
  **One cook for every game's recipes (2026-11-21, brief 09).** The cook takes a per-game `AtlasConfig`
  (recipes, sheets, swatches and palette, hashed files, output) instead of Farm's values written into its code,
  as TexturePacker, Unity's sprite atlas and Godot's import step take a project's configuration. **Why:** with
  Farm hard-coded no other game could have an atlas, and MateQuest's combat sprites are drawn from rectangles
  every frame. Still no external art pipeline: recipes stay code. How to add a game:
  [atlas-cook.md](atlas-cook.md).
  **One runtime page per game (2026-11-21, brief 10).** The sheets stay the authoring and cache units, and the
  cook packs them as whole blocks into one power-of-two page (a second only past 2048 px); the renderer groups
  by texture. This reverts "keep about six sheets, don't merge" at run time only. **Why:** WebGL2 batches per
  texture, and Farm's world went from 49 draw groups to 1, and from six atlas textures to one, with nothing
  drawn differently. Rejected: texture arrays across the sprite path (a large change for one layer's problem)
  and merging the sheets themselves (loses the per-sheet cache and small diffs).

## Art / Palette

- **A fixed color palette is mandatory per game — no raw hex anywhere.** Every color drawn anywhere (sprites, tiles, particles, day/night wash, all HTML/canvas UI) must be a named palette-role constant. **Engine + Farm = EDG32** (Endesga-32, <https://lospec.com/palette-list/endesga-32>). **Citadel = Apollo-46** (<https://lospec.com/palette-list/apollo>) as of 2026-07-13 — EDG32's gamut lacked the desaturated earthy midtones a cozy medieval town wants; see [citadel-decisions #28](citadel-decisions.md). The guard is per-scope (below).
  - **Single source of truth:** [engine/core/src/render/palette.ts](../../engine/core/src/render/palette.ts) exports `EDG32` (the 32 hex colors), `EDG` (named constants — use these in code), `EDG32_SET`, and `isEdg32()` / `nearestEdg32()` / `rgbOf()` helpers. Re-exported from `@engine/core/render`.
  - **No raw hex literals.** New code references `EDG.<name>`; the atlas `SWATCH` table uses EDG32 RGB tuples. Day/night and particle *gradients* lerp between EDG32 anchors with alpha — the anchors are on-palette; the per-pixel interpolated tint is a deliberate overlay, not a flat fill.
  - **Citadel's palette** lives at [games/citadel/client/src/render/citadel-palette.ts](../../games/citadel/client/src/render/citadel-palette.ts): `APOLLO` (46 hex), `APOLLO_SET`, `nearestApollo()`, and `CITADEL_PAL` — the **same 32 role keys as `EDG`** remapped to Apollo hex (luminance ordering preserved per ramp). Citadel code imports it as `CITADEL_PAL as EDG`, so role-named call sites are unchanged. Shared `@engine/ui` chrome is re-skinned by injecting a Citadel Apollo `Theme` ([ui/citadel-theme.ts](../../games/citadel/client/src/ui/citadel-theme.ts)) — the engine defaults stay EDG32, so Farm is unaffected.
  - **Enforced by test (per-scope):** [engine/core/src/render/palette.test.ts](../../engine/core/src/render/palette.test.ts) scans every `engine/` + `games/` + `tools/` source file and fails on any off-palette `#rgb`/`#rrggbb` literal — validating files under `games/citadel/` against **Apollo** and everything else against **EDG32**. It asserts the atlas `SWATCH` tuples are all EDG32 (Farm), checks `EDG` ⊆ `EDG32` and `CITADEL_PAL` ⊆ `APOLLO`, and keeps a tiny documented allowlist (currently empty). Since the engine never imports a game, the Apollo swatches are inlined in the engine-side scan and pinned to the Citadel module by a colocated Citadel test so they cannot drift.

## MateQuest — the locale toggle re-inits the sim

- **Switching language discards the run in progress, on purpose.** Locked by the M5 slice-2 brief and
  recorded until now only in
  [i18n.ts](../../games/mathquest/sim-core/src/i18n.ts)'s module doc — written down here 2026-09-20
  because a playtest found it and, quite reasonably, read it as a bug
  ([playtest-07](../todos/closed/2026-09-20-playtest-07-locale-toggle-silently-discards-the-run.md)).
  - **Why.** Generators draw their operands **first, then format** for the locale, so a live run
    already holds an old-locale problem prompt and an old-locale enemy name/title. `locale` is
    therefore an *input* like `seed` and `mastery`, not a render-time setting, which is also what
    keeps the determinism claim clean: locale changes only which words a generator emits, never an
    `Rng` draw. Persistent mastery survives the reset because it is stored separately and re-loaded
    on the new `init`.
  - **Rejected: preserve the run across a switch.** It would mean carrying locale-independent sim
    data and formatting at the render boundary — a real architectural change, and the opposite of
    what the brief settled. Reopening it needs a spec that starts there, not a bug fix.
  - **What playtest-07 DID change: the player is now told.** While a run is in progress the toggle
    reads `RO | EN (repornește rulajul)` / `(restarts the run)`. The rule lives in
    `localeSwitchCostsTheRun(run)` (`visitedIds.length > 0`), unit-tested, and deliberately stays
    silent on an untouched run — a warning with nothing at stake is noise that teaches players to
    ignore the one that matters.

## Minimum supported viewport

- **The minimum supported viewport is `1280×640` CSS px, repo-wide, for every in-canvas UI.** Decided
  2026-09-20, forced by the [2026-09-20 playtest](../todos/closed/2026-09-20-playtest-05-ui-polish-notes.md):
  two games shipped controls that were laid out off the screen because **no number existed to test
  against**. MateQuest's answer keypad put `Trimite` and all three lifelines below the canvas bottom;
  Citadel's resource HUD measured **1500 px** wide (1716 px at three-digit stockpiles) and pushed
  `Pause`/speed past the right edge. Both were unreachable by pointer, with no keyboard fallback.
  - **Why this number.** These are desktop browser games whose canvas is sized to the window. The two
    smallest laptop panels in real use are **1366×768** and **1280×800**, so 1280 is the honest width
    floor; both leave roughly **640–660 px** of viewport once browser chrome (tab strip + omnibox +
    bookmarks, ~110–130 px) is subtracted, so 640 is the honest height floor. A game that fits
    1280×640 fits every desktop a player is likely to bring.
  - **Rejected: `1024×640`.** It only buys 1024-wide screens nobody runs these games on, and it would
    force Citadel's goods strip to drop the good *names* (icon+count only) or grow to a third HUD row
    — a real legibility cost for a hypothetical display.
  - **Rejected: "1366×768", i.e. a screen size.** A screen size is not a viewport; stating one would
    let a 768-px-tall *window* fail the bar while nominally passing it. The bar is on `clientWidth`/
    `clientHeight`, which is what `computeLayout` is handed.
  - **Enforced by test, not by reviewer memory:** `assertFitsViewport(root, viewport)`
    ([engine/ui/src/layout/fits-viewport.ts](../../engine/ui/src/layout/fits-viewport.ts)) walks a
    laid-out tree and fails naming every interactive node that lands outside the box. Each game calls
    it at `MIN_VIEWPORT` in its own HUD/screen tests. The pre-existing HUD tests all asserted the
    retained *tree* and never asked where it landed, which is exactly how both bugs shipped.
  - **This is a floor, not a target.** Bigger viewports get the space; nothing may *require* more
    than the floor to be operable. Panels that legitimately want more room (Hollow's research
    sidebars) scroll instead — Hollow's DOM panels already do, which is why Hollow produced no
    findings in the playtest.

## UI — retained by default, immediate mode optional (2026-10-28)

- **`@engine/ui` stays retained, and gains an optional immediate-mode layer.** The owner decided this on
  2026-10-28, after the [MateQuest research](mathquest-ui.md) prototyped a keyed immediate layer on
  the combat screen behind `?imgui`. The prototype kept the tree, the a11y mirror and the keyboard identical and
  cut the screen's tree code by a third. But it costs 6-18× the per-frame refresh and delivers clicks a frame
  late, and no shipped bug came from retained sync. So MateQuest keeps its retained screens.
  - **Rejected: delete the prototype.** The research recommended it, and the owner kept it instead:
    the layer moves into `@engine/ui` as an opt-in feature for a future game whose screens
    are mostly dynamic lists, since it sits on the same nodes, layout and renderer.
  - **Rejected: switch MateQuest to it.** Doing so would pay the per-frame cost on a screen that has no
    sync bugs.

## Concurrency

- **Sim runs in a Web Worker** (moved 2026-05-29) — ***superseded for Farm by the client/server split
  below; still how Citadel, Hollow and MateQuest run.*** Read the next bullet before acting on this one. The Worker owns the ECS `world` and the fixed-step clock; each tick it posts a `RenderSnapshot` (plain, structured-clone-friendly) to the main thread. The main thread keeps the latest two snapshots and **interpolates sprite positions between them** (the prevX/prevY interpolation that used to live on the entity Transform). Transport is `postMessage` only — **no SharedArrayBuffer**, so no COOP/COEP cross-origin-isolation headers are required. See `games/farm/client/src/worker/` (`sim-worker`, `sim-client`, `snapshot`, `snapshot-builder`) — *that
  directory is gone: the Worker was deleted by brief 58 and what remained was renamed `worker/` → `net/`
  by brief 115, so the live path is [games/farm/client/src/net/](../../games/farm/client/src/net/).*
  - Determinism is preserved: the sim only depends on the tick *count*, never wall-clock, so driving ticks from the Worker's `setInterval` changes nothing. `npm run sim` (headless, no Worker) and the in-browser Worker run produce identical sim outcomes for a seed.
  - The headless `run-sim` tool and all unit tests still drive `bootstrapSim` + `scheduler.tick` directly on the main thread (no Worker) — the Worker is a rendering/UX boundary, not a sim dependency.
- **Client/server split** (briefs 55–58, 2026-06-10) — _done (code; deployment lives outside this repo — see **Prod hosting** below)._ The sim was relocated from the in-browser Web Worker into a long-running **Node.js** process; the renderer is now a pure client over a **WebSocket** carrying the *same* `WorkerInbound`/`WorkerOutbound` protocol (`@farm/sim-core/protocol`). Brief 56 extracted `@farm/sim-core`; brief 57 added `games/farm/server` (`@farm/server`): a `ws` `WebSocketServer` (`ws` 8.21.0 — the repo's one runtime dep beyond the engine; Node has a WS client but no server), **one sim per connection**, the worker tick-loop ported verbatim into `SimHost` (`send` callback + `handleInbound` instead of `postMessage`/`onmessage`), **drop-stale backpressure** (skip per-tick snapshots when `ws.bufferedAmount` is high; never drop static-layer/profile), and the **WASM** pathfinder read from `engine/wasm-modules/dist/` to match the browser. `npm run server` starts it.
  - **Brief 58** reskinned `SimClient` to a WebSocket transport (public API unchanged → `main/*` untouched), **deleted the in-browser Worker** (`sim-worker.ts`), and made `npm run dev` start both server + Vite (Vite proxies `/sim` → `ws://localhost:8787`). Verified live in-browser via Playwright: connects, renders the full game off the server, pause freezes the tick, resume advances it. The WASM-bytes fetch on the client is gone (the server owns the pathfinder).
  - **Prod hosting — CORRECTED 2026-09-19 ([audit-59](../todos/closed/2026-09-18-audit-59-deploy-not-in-version-control.md)).** This bullet used to describe a `deploy.ts` with an rsync + `npm ci` + process-manager `server` phase, a process-manager entry and a reverse-proxy snippet, and noted the automation was *"dry-run-verified only"*. **None of it was ever in this repo** — a `find` for `deploy*`, `*pm2*`, `ecosystem*` or `Caddyfile*` returns only corpus markdown — so the "dry-run-verified" claim could not even be re-checked. It is deleted rather than rewritten.
    **What is true:** this repo builds the sim server as a **container image** and nothing else. `infrastructure/` holds a `Dockerfile` + `docker-compose.yml` that publish it on **loopback only**; the three static clients and the docs site are built from the same checkout and served as files, not from the image. **The deployment configuration — the reverse proxy that fronts the container and serves those files, the service definition, the host layout, the release procedure — is maintained outside this repository and is deliberately not duplicated here**, because a second copy drifts and then reads as authoritative, which is precisely what this bullet did for three months. The repo's job is the image/runtime contract: port (`PORT`, default 8787), **WebSocket** transport (the proxy must *upgrade*, not merely forward), loopback binding, Node `>=24`, and the self-enforcing wasm check the image build now performs. Written up in [`infrastructure/README.md`](../../infrastructure/README.md), which is the file to keep correct. **Revisited 2026-11-04 ([brief 02](../briefs/done/02-the-farm-server-runs-built-javascript.md)): the container runs built JavaScript, `CMD ["node", "games/farm/server/dist/index.mjs"]`, not source under tsx through `npm run server`.** The owner decided that day that the apps on the box run built JavaScript started by `node`, because the box's RAM is shared by the whole estate and the npm wrappers, the tsx loader and its esbuild service held memory for nothing. The bundler is Vite (`vite.build.config.ts` in `@farm/server`), not `tsc`: the workspace packages export raw `.ts` with extensionless imports, which Node cannot load, and the `.js`-suffix ban rules out emitting them. `ws` is inlined, so the runtime stage has no `node_modules`. Dev stays on tsx (`npm run server`).
  - **Pathfinder choice is load-bearing:** the JS (`run-sim`) and WASM (browser/server) pathfinders are **not route-equivalent** — same seed, different equal-cost paths, different outcomes. The server uses WASM to preserve what players see; the determinism baseline for the split is captured with `PATHFINDER=wasm` on `run-sim` (a new env knob), not the default JS.
  - **Per-run render memo:** `snapshot-builder/sprites.ts` moved its `lastIntention`/`lastFacing` memos from module globals into a per-run `SnapshotSpriteState` (the server passes one per connection), so multiple sims in one process don't cross-contaminate cosmetic facing. Callers that omit it fall back to a shared default (browser worker, tests) — byte-identical to before.
- **Scale target:** 50–100 agents. Engine APIs should not assume that ceiling.

## Tick pump & speed semantics (Citadel + Hollow)

**Fixed period, variable batch — Hollow's model wins over Citadel's prior one.** (audit-26,
2026-09-15.) All three Worker-hosted continuous sims (Citadel, Hollow; MateQuest has no pump — it's
turn-based, deliberately removed by audit-03) used to hand-roll their own `setInterval` lifecycle and
had silently drifted onto two different meanings of "speed": Hollow held the fire period fixed at a
base ms-per-tick and ran `speedMultiplier` ticks per fire; Citadel instead re-periodized the interval
itself (`1000 / (20 * speed)`) and tore down/recreated it on every speed change, producing a one-off
timing hitch exactly when the player worked the speed control. Alternatives considered: keep Citadel's
re-periodization (rejected — the hitch is user-visible and gets worse the more often speed changes);
let each game keep its own model (rejected — this is a duplicated concern with only one game-agnostic
answer, and the divergence itself was unintentional drift, not a considered choice per game).

Both workers now share one engine primitive, `createTickPump` in
[engine/core/src/runtime/tick-pump.ts](../../engine/core/src/runtime/tick-pump.ts) (`/runtime` barrel
export): a fixed-Hz `setInterval` whose period never changes for the life of the pump, plus a
per-fire `getBatchSize()` read fresh on every fire — so a caller changes how many logical ticks run
per fire (its own "speed") without ever touching the timer.

**Batch overrun: cap the batch and drop the debt — never accumulate.** A fire runs at most
`getBatchSize()` logical ticks and then returns, whatever the wall clock says. There is no catch-up
queue, no delta-time accumulator, and no computing "how many ticks should have run by now" from
elapsed wall-clock time. On weak hardware the sim simply advances slower in wall-clock terms; it must
never enter a death spiral trying to catch up. Determinism is unaffected either way — sim output
depends only on tick *count*, and `setInterval` is pacing only (see Concurrency, above).

Farm's client is intentionally NOT on this primitive — it's WebSocket-driven and the server
([@farm/server](../../games/farm/server/)) owns its own clock; forcing a client-side pump onto it
would fight that ownership rather than fit it.

## Build & verify gates

**There is no hosted CI; the gate is `npm run gates`.** (2026-09-19, user directive — supersedes
audit-06's GitHub Actions workflow, which is deleted along with `.github/`.) The sequence is
preserved verbatim in [`scripts/gates.mjs`](../../scripts/gates.mjs): typecheck → test → build →
four startup smokes (`sim`, `sim:citadel`, `sim:hollow`, `preview`) → `pack-smoke`, continuing past
a failure and exiting non-zero with the list. **The checks survived; the enforcement did not** — it
now runs when a human remembers, which is the condition audit-06 was written to end. Say that
plainly rather than describing the repo as gated. `sim:hollow` takes `MAX_YEARS`, not `MAX_DAYS`.


**`typecheck`/`test` use topological (`^task`) deps, not `dependsOn: []`.** (audit-01, 2026-09-13.)
The original `dependsOn: []` was a *deliberate* choice with a sound-sounding rationale written into
[turbo.json](../../turbo.json) — maximum parallelism, and each package reporting its own failure
independently rather than being skipped when an upstream one fails. **Do not restore it.** What that
rationale missed is that `^task` is also what folds an upstream package's source hash into the
downstream cache key. Every internal package exports raw TS source, so with `dependsOn: []` a
dependency could change and its dependents would still report a *cached success they never re-ran*.
Proven by experiment: adding a required field to `Personality` printed `18 successful, 1 failed`,
while `--force` showed **8 packages genuinely broken** — including two that reported cached success
while broken. Because [routing.md](../routing.md) makes `npm run typecheck` the verify gate between
dispatch waves, this silently weakened **every** "verified" claim made through a warm cache for as
long as turbo had been adopted. The parallelism concern is preserved instead by
`--continue=always` on the root scripts. `@engine/core`'s own `#test` override keeps `dependsOn: []`
legitimately — it has no workspace dependencies for `^` to resolve.

**A warm-cache green is only trustworthy because of the above.** When a run's conclusion depends on
it (a release, a behaviour-preservation claim), still force a cold pass — `turbo run typecheck
--force` — rather than reasoning about whether the key was right.

**The engine's public barrels must stay Node-importable.** (audit-19, 2026-09-15; enforced by
`engine/core/src/node-import.test.ts`.) `@engine/core`'s WebGL2 render passes import `*.glsl?raw`,
which is a Vite-only specifier — a plain Node consumer (`@farm/server`, the headless sim tools, any
Node test) crashes with `ERR_UNKNOWN_FILE_EXTENSION` the moment a barrel pulls that reach in as a
**value** import. Type-only reaches are fine, because they erase. This is invisible in the code: the
offending line looks like an ordinary export and typechecks perfectly. Before adding a value export
to a barrel, check the gate — and note that a green `npm run typecheck` plus a full green test suite
did **not** catch this class of break when it last happened (see Renderer), which is why the gate
sequence has **startup-smoke steps** that merely prove the entry points *start*.

**The publish fixture carries no lockfile.** (audit-35, 2026-09-15.)
`examples/library-consumer/` installs `@engine/core`, `@engine/ui` and `@engine/wasm-modules` from
tarballs packed out of the working tree, so a committed `package-lock.json` pins integrity hashes
that **any** engine source change invalidates — a plain `npm install` there fails `EINTEGRITY` by
construction. The lockfile is deleted rather than regenerated: a lock whose hashes are disposable
documents nothing, and regenerating it inside `pack-smoke` would commit churn on every engine edit.
The fixture is also outside the root `workspaces` on purpose, which is why it packs with
`npm pack -w <pkg>` — `npm pack --prefix <dir>` from the repo root packs the **whole monorepo**.
If a lockfile reappears in that directory, it is a mistake.

**A verify gate that does not re-read its input is not a gate.** (audit-36, 2026-09-15.)
`pack-smoke` ran green through an entire audit while the `@engine/core` tarball it validates
contained three files and no code. The fixture's dependencies are `file:` tarballs with **fixed
filenames**, and once audit-35 correctly deleted the lockfile there was no integrity hash left to
compare — so npm treated the already-unpacked copy in `node_modules` as satisfying the spec and never
re-extracted. The assertions passed against a *previous good install*. `pack-smoke` therefore removes
the fixture's `node_modules` before installing, and that step is load-bearing: without it the gate
reports on whatever it unpacked last, not on what was just built. The same caution generalises — when
a gate's input is an artifact rather than source, prove the gate can still go red by corrupting the
artifact, not by reasoning about the script.

**Stale-`dist/` cleanup belongs at the front of `build`, never in `prepack`'s second half.**
(audit-36, 2026-09-15.) `prepack` is `npm run build && pack-swap --to-dist`, so anything that removes
`dist/` inside `--to-dist` deletes what the build just produced and npm packs an empty tarball. The
cleanup exists because `noEmitOnError` is unset — a failing `tsc` still **emits** into `dist/` then
exits 1, aborting the pack before `postpack`/`--restore` can run — so it has to happen before `tsc`
does, in a `--clean-dist` mode wired ahead of the build. `postpack` still removes `dist/` on the
success path.

**The client bundler target is pinned to `es2022`, tracking `tsconfig.base.json`.** (sweep-07,
2026-09-19.) All four `games/*/client/vite.config.ts` used Vite's `esnext`, while
[`tsconfig.base.json`](../../tsconfig.base.json) says `"target": "ES2022"` — the two halves of the
build disagreed and neither was written down anywhere in this corpus. `esnext` is not a baseline; it
means *whatever the current esbuild considers newest*, so every dependency bump could silently narrow
the set of browsers that can parse the bundle, with no lockfile signal — the one unpinned thing in a
repo whose first locked convention is *"pinned versions, reproducibility wins"*. And the failure mode
is a **blank page**: a syntax the browser cannot parse never evaluates, which is precisely what the
Renderer decision above rejected WebGPU to avoid, citing WebGL2's ~98% reach. Shipping that renderer
inside a newest-engines-only bundle gives the reach back.
**Nothing in the tree needs it** — no top-level await, no decorators, no `using` declarations; the
newest syntax present is `.at()` and `??=`. Proven rather than argued: rebuilding Farm under each
target produced **byte-identical output, down to matching content-hash filenames**. Guarded by
[`engine/core/src/build-target.test.ts`](../../engine/core/src/build-target.test.ts), which globs the
configs off disk so a fifth game trips a count tripwire instead of going unscanned, and scopes its
match to the `build: { … }` block — unscoped, it reads the first quoted `target:`, which in Farm's and
Citadel's configs is the dev proxy's upstream URL.
Alongside it: the three **published** manifests now declare `engines: node >=24`, matching the root
and the `node:24-alpine` deploy constraint. Previously only the root declared it, so a registry
consumer installing `@engine/core`, `@engine/ui` or `@engine/wasm-modules` got no Node floor at all.

**Duplicate-vs-promote: "games never import each other" forbids a game→game edge, not a shared
engine helper.** (sweep-09, 2026-09-19.) The layering rule is real and enforced
([`layering.test.ts`](../../engine/core/src/layering.test.ts)), but it was being read as a licence to
duplicate. Citadel's `panel-prefs.ts` said so in its own header — *"Citadel never imports Farm code
(games never import each other — see CLAUDE.md), so this is a from-scratch port"* — every clause true,
the conclusion wrong: both clients already depend on `@engine/ui`.
**The test.** A helper is a *promotion* candidate when it contains no game concept, only types and
values its caller supplies (a `Storage`-backed keyed-boolean store parameterised by key, ids and
defaults). It *stays duplicated* — and should say so in its header — when it encodes a game's own
rules, geometry, balance or vocabulary (iso projection, tick pacing, a game's snapshot shape).
**Why it earns an entry: getting it wrong compounds silently.** The two `panel-prefs` copies had
already diverged. Citadel's gained per-id defaults; Farm's `isOpen` stayed `load()[id] === true`, so
Farm could not express a default-open panel *at all* — its five panels defaulted closed partly because
the implementation had no way to say otherwise. The improvement was made on the copy and never
travelled back. Promoted to `@engine/ui/state`, following the `createTickPump` precedent (audit-26,
*Tick pump* above) which established the same pattern for Citadel/Hollow's speed semantics.
This does **not** license a sweep of the ~15 other Citadel files that cite Farm as their source; most
of those genuinely encode game-specific things and stay duplicated.

## Hollow — the LLM-rationalizer seam

**The seam is low-rate and genuinely live, and the rate is printed by every run.** (hollow-16,
2026-09-19.) Measured with the `contrarian` diagnostic provider — which disagrees with the substrate
on *every* decision, so it is the **upper bound** on how often the seam can change anything — over
four seeds at 1500 ticks:

| | value |
|---|---|
| consultations | **52** |
| adopted | **6 (11.5%)** |
| kept-default | 3 |
| rejected | **43 — every one `stale-candidates`** |
| median answer-lag | 40–46 ticks |

**Why most answers are refused, measured rather than assumed.** The seam's own brief attributed it to
trust decay. The real cause is narrower and sharper: **the chosen peer is no longer actionable.** In
**43 of 43** rejections the chosen `kind`+`targetId` pair was absent from the live candidate set — not
once was it merely re-scored or re-sized. An answer lands ~42 ticks later (one `SOCIAL_COOLDOWN_TICKS`),
and over that window the set of peers an agent can act on turns over completely.

**This is why relaxing choice identity to `kind` alone is refused.** In **33 of those 43**, the same
verb *was* available — against a **different person**. A kind-only match would therefore have adopted,
in the large majority of cases, an action aimed at someone the model never reasoned about, while the
chronicle carried the model's rationale about the original target. For an instrument whose purpose is
comparing **stated** against **revealed** reasoning, that does not raise the adoption rate; it
falsifies the record. Do not "fix" the rate this way.

**And the seam is not inert — that reading came from one seed.** hollow-13's closeout found seed 7
byte-identical to `RATIONALIZER=off` and concluded the seam changed nothing. Seed 7 has **zero**
adoptions, so identity was the expected result, not a finding. Seed 11 (4 adoptions) diverges
substantially: **303 vs 284 births, 19 vs 21 generations of descent, 719 vs 426 cooperative events,
33 vs 25 communities formed**, with `lineage.json` differing — *different people are born*. A handful
of adopted choices cascade. Compare `metrics.csv`/`lineage.json`/`summary.json`, **never**
`events.jsonl`, which differs trivially because it carries the rationalize rows themselves.

**So the accepted position is: occasional influence, stated honestly and self-reported.** The seam is
for "occasional significant decisions" and that is what it delivers. `tools/hollow-sim` now prints a
`rationalizer —` block in every run summary (consultations, adopted + %, rejection reasons, median
lag), including an explicit note when zero were adopted. A figure in a wiki page drifts from the code
that produces it; a figure every run prints cannot.

**The latency itself is unfixed, and fixing it means moving the attachment point** — not loosening
anchoring and not preempting mid-intention (which would redirect an agent between deliberations, a
behavioural change well beyond this seam and a break of its "superset, never a different shape"
guarantee). Filed as [hollow-17](../todos/closed/2026-09-19-hollow-17-rationalizer-attachment-point.md).

**The second consultation site is the leader's vote on `shareRate`.** (hollow-17, 2026-10-06;
settled before any enumeration was written, as the spec required. The owner chose governance, with the
leader deciding.)

- **Which pass: the GOVERNANCE norm vote, `shareRate` only.** Sanctions were the other governance
  candidate and were measured out. Across the four reference seeds (7, 11, 23, 42, 1500 ticks), all
  545 sanctions were fines and none were exclusions. Most violators are sanctioned once (seed 7: 58 of
  176). So a sanction's subject, *this violator, still violating*, rarely survives to the next pass
  50 ticks later, which is the turnover that sinks the social site. `shareRate` is the norm with
  consequences downstream: it sets the hoarding-sanction threshold and drives norm-clash defection.
  One norm, not three, because three consultations a pass would triple the cost for little new signal.
- **Who decides: the leader, and only their own vote.** The governance model already gives the
  leader a vote weighted ×`LEADER_VOTE_WEIGHT_MULTIPLIER`: influence, not dictatorship. The model
  chooses how the leader casts that vote, and every other member's standing-weighted vote still
  counts. An adopted answer therefore moves the target and never sets it. A leader cannot be
  consulted on a community they do not lead.
- **What a candidate is.** The leader's vote is one of `low` (`NORM_SHARE_RATE_MIN`), `own`
  (their genome-implied preference, which is the substrate's default) or `high`
  (`NORM_SHARE_RATE_MAX`). Each is a legal value in the range the pass already uses, so nothing new
  enters the sim's vocabulary. Score is closeness to the leader's own preference.
- **Identity.** `share-rate-vote` with `{communityId, leaderId, stance}`. If leadership changes, the
  live set carries the new `leaderId`, the old answer is `stale-candidates`, and a vote reasoned as
  one leader is never cast by another. Dropping `leaderId` would raise the rate the same way a
  kind-only match would have on the social site, and is refused for the same reason.
- **When.** At a pass, for a community with a leader and at least two members, when the vote is live:
  the standing-weighted target differs from the current `shareRate` by at least
  `NORM_CHANGE_EMIT_EPSILON`, so the norm would move this pass anyway. A parked answer is claimed at
  the leader's next pass, so a community is consulted at most every other pass.
- **Determinism.** One seam serves both sites, with its maps keyed by site and agent, so a leader's
  social consultation and their vote never collide. Communities are visited in ascending id and
  answers are claimed by key in that order, so arrival order never reaches stage output. A governance
  answer expires after two governance intervals. The social site's 50-tick timeout would race the
  50-tick pass.
- **Reporting.** Every decision row carries its `site`, and the run summary prints one line per site.
  A governance answer that expires unclaimed is recorded as `rejected: expired`, so dissolved
  communities cannot flatter the rate. Social expiries stay silent, as in hollow-16.

**Measured, the premise was wrong: the vote's subject does not outlive the lag either.** Same four
seeds, `contrarian`: the governance site adopted **23 of 139 (16.5%)**, against the social site's
6 of 52 (11.5%). That is not the material improvement hollow-17 was after. Every `stale-candidates`
(73) was a leadership change; every `expired` (43) was a community merged or dissolved in the same
tick the vote was asked (COMMUNITY runs right after GOVERNANCE). Across all communities, a leader
survives only **40–60% of 50-tick passes**, and about half of all communities last under two passes.
The spec's "a community, a norm, a leader persist for hundreds of ticks" does not hold in this sim.
Dropping the live gate changed nothing (24 of 144, 16.7%), so the gate is not the cause. Adoption
does not always move the world: a vote in the direction the norm already drifts at the step cap
changes nothing, and seed 7's six adoptions left it identical to `off`. Seeds 11 and 42 diverge in
`lineage.json`. The owner chose to ship the site anyway (2026-10-06): it is off by default,
byte-identical when off, and a leader's vote is a deliberate decision worth studying. The churn is
filed as its own finding about the governance model.

**Anchoring is per-choice by identity, not per-set by position.** (hollow-13, 2026-09-15.) The seam
hands the model a set of BDI-produced candidates and takes back a choice among them. The obvious
guard — remember the set, and accept an index into it — **does not work here, and the failure is
silent**: `SOCIAL_COOLDOWN_TICKS` is 40, so an agent that submits at tick T does not socially
deliberate again until T+40, while trust decays *every* tick and every verb's score drifts with it.
Whole-set fingerprint matching therefore rejected **100%** of answers when measured — the seam was
completely inert behind a fully green suite. Instead, the chosen option's `kind` + grounded payload
is looked up in the **live** candidate set and adopted at its new index; absent → `stale-candidates`
→ BDI default. This is *stronger* than index matching, not weaker: the action taken is provably the
one reasoned about even if the set was reshuffled, and being present in the live set is what proves
it is still feasible. The literal per-set rule remains available as `strictCandidateSet`, off by
default and tested.

**Score is deliberately excluded from choice identity.** A choice can therefore be adopted after its
score has collapsed — the agent committed to it two in-game days ago and it is still feasible. That
is the intended reading of "adopts the LLM's choice when it returns", and studying the gap between
stated and revealed reasoning is the seam's whole research purpose. If this ever needs tightening,
add a score-floor check; do not reintroduce positional matching.

**A full-repo `turbo run test --force` is not a trustworthy gate on this hardware.** (2026-09-15.)
Running all 19 packages' vitest suites in parallel times out four heavy sim tests at 5000ms —
including a `@farm/sim-core` test that the change under test had not touched — while every one of
them passes when run scoped (`@farm/sim-core` 888/888, `@hollow/sim-core` 322/322). Treat a
full-repo cold red as *contention until proven otherwise*: re-run the failing workspace scoped
before believing it. The inverse trap is real too — see *A verify gate that does not re-read its
input is not a gate* above — so the rule is not "trust scoped runs", it is **make the gate's failure
mode explicit before trusting either colour**.

**Agreement is not an instruction.** If the model returns the index the request presented as the BDI
default, that is concurrence, not an override: the **current** default runs, never the stale one the
request was built from. Without this the echoing stub visibly changed the run, because a
stale-but-still-feasible option outranked a fresh valuation. The invariant this buys is testable and
load-bearing — **seam ON with the echoing stub is byte-identical to seam OFF**, while a contrarian
stub provably diverges. Those two tests together are what prove the seam is neither inert nor leaky.


## Hollow — leadership is volatile by design (2026-10-06)

**A Hollow leader holding office for about one governance pass is intended.** Measured on the four
reference seeds (1500 ticks, seam off), a leader survives a pass 41–61% of the time and about half of
all communities last under two passes. The owner read the numbers and kept it: "contestable" means
contested. **Rejected:** hysteresis, a minimum tenure, and smoothing the trust term. Each would change
every run, and nothing in the design needs a leader to last.

The consequence to carry: anything keyed to the leader (hollow-17's `shareRate` vote site, jobs
assignment) inherits the churn, so a leader-keyed site will always be a low-rate one. Don't re-open
this to raise a rationalizer adoption rate; pick a site that isn't keyed to the leader instead.
The measurement: [the finding](../todos/closed/2026-10-06-hollow-leadership-churn.md).
## WASM

- **AssemblyScript** for native-speed kernels — TypeScript-shaped, no native toolchain, ships as an npm package. See [engine/wasm-modules/README.md](../../engine/wasm-modules/README.md).
- **Built artifacts are committed in BOTH locations, and `engine/wasm-modules/dist/` is the
  canonical one.** (audit-34, ruled 2026-09-15; supersedes the earlier "only the browser copy is
  tracked" state.) `dist/` is what the package's own `exports` map resolves
  (`"./pathfinding.wasm": "./dist/pathfinding.wasm"`) and what **seven Node-side consumers** read —
  the Farm server, `@tool/run-sim`, and four test files. `games/farm/client/public/wasm/` stays
  tracked as well because it is a **Vite public-dir URL contract**: the client loads
  `${import.meta.env.BASE_URL}wasm/noise.wasm` at runtime, so that copy cannot move.

  **The rejected alternative matters.** Pointing the Node consumers at `public/wasm/` instead (so
  there is only one tracked location) was considered and refused: it would make the repo exercise a
  path the published package does not ship, so a broken `exports` map would pass every local test.
  The repo must read what consumers read. Keeping `build-wasm` as a required bootstrap step and
  fixing the docs instead was also refused — it leaves audit-29's drift guard permanently CI-blind.

  The cost that made this easy: the four `.wasm` files total **3.8 KB**. The generated `.wat` text
  dumps (~31 KB) are debug output and stay gitignored — `dist/` tracks `*.wasm` + `manifest.json`
  only.

- **Wasm drift is a hard CI failure, not a warning.** (audit-34, 2026-09-15.) With `dist/` tracked,
  CI no longer runs `build-wasm`, so audit-29's drift guard finally compares committed artifacts
  against committed source and **can** fail. It must. Editing an AssemblyScript kernel is therefore a
  two-step commit: change the source, run `npm run build-wasm`, commit both. That friction is
  deliberate and cheap — those kernels change roughly never, and a silent divergence between a
  committed binary and its source is precisely what audit-29 exists to catch.

## Hollow chronicle & headless export

**The chronicle is capped; the export is never silently short.** (audit-12, extended by audit-32,
2026-09-15.) The chronicle is a ring buffer, so a long run drops its oldest events rather than
growing without bound. Both surfaces that read it — the client store and `@tool/hollow-sim` — must
report the exact dropped count, in the printed run summary *and* in the exported artifact. Hollow is
a research instrument: an export that quietly truncates invalidates an analysis months later, when
nobody remembers the run.

**The headless cap is higher than the browser's, and still finite.** A CLI run has no DOM and a
different memory budget, so it gets its own explicit larger constant. It does **not** get an
unbounded chronicle: trading a truncated export for an OOM-killed run is a worse failure, and this
project runs on constrained hardware.

**Dropping events does not fail the run** — it warns and records, exit 0. Refusing to hand over the
data a run *did* collect helps nobody; the honesty requirement is satisfied by making it impossible
to analyse a truncated export unaware, which a summary line plus an export field does.

## Farm sim-host tick-fault policy

**On a mid-tick fault, the run halts and the client is told — it does not log-and-continue.**
(audit-17, 2026-09-13.) [`SimHost.runOneTick`](../../games/farm/server/src/sim-host.ts) used to wrap
the whole tick body — `scheduler.tick(...)` included — in a `try` whose `catch` only logged and nulled
`pendingShock`, after which `tick += 1` ran unconditionally. Systems run in a fixed, dependency-ordered
sequence ([system-ordering.md](system-ordering.md)); if system N throws, systems `1..N-1` already wrote
their mutations for that tick and `N..last` never ran — a world state no clean tick could ever produce
(e.g. inboxes written but never drained, since `PerceiveSystem` clears them and `MarketSystem` drains
them, both late in the order). The old code fed that corrupted state into the next tick forever, with one
console line as the only signal, on the one game whose sim runs unattended server-side (one per WebSocket
connection, for 100 in-game days). `this.stop()` also lived inside that same `try`, above the
catch, so a throw before the `gameOver` check meant a *finished* run failed to stop too.

Two policies were rejected: **keep going** (a corrupted world is never better than a stopped one for an
unattended spectator sim — nothing downstream can tell a valid trajectory from a post-fault one, and
`CHECK_DETERMINISM` can't catch this class of bug since it compares two runs of the *same* seed that
would fault identically), and **halt silently** (a dead run with no client-visible signal is
indistinguishable from a frozen/stalled connection — worse than either working or loudly broken).

**What shipped:** the catch now mirrors what `start()` already does on a startup fault — it logs, calls
`this.stop()` (clears the interval, sets `stopped`), and returns, so the
faulted tick's partial mutations are never turned into a snapshot and no further tick runs. It also sends
a new terminal `SimFaultMsg` (`{ type: "fault", tick, message }`, in `@farm/sim-core/protocol`) so a
connected client knows the run crashed rather than seeing a screen that has merely stopped moving.
`SimClient` ([net/sim-client/client.ts](../../games/farm/client/src/net/sim-client/client.ts)) exposes
this as `faulted` / `faultMessage` / `onFault(cb)` (same shape as `owner`/`onAttach`) and shows a small
self-contained banner ([fault-banner.ts](../../games/farm/client/src/net/sim-client/fault-banner.ts)) —
deliberately *not* wired into `main/render-loop.ts`'s canvas UI panels, so the signal doesn't depend on
the render loop still running.

A test seam, `SimHostOptions.onSchedulerReady` (test-only; never set in production), lets tests
`scheduler.add(...)` a throwing system without touching any real `@farm/sim-core` system — this is a
policy fix, not a claim that any real system throws today.

## The house style, formatted and checked (2026-11-11)

The estate's house style is vendored into `vendor/house-style/` (a generated copy, refreshed by
`npm run house-style:sync`, never a git dependency: the image's `npm ci` runs without git). Prettier
runs at **120 columns** over the code files, in one reformat commit listed in `.git-blame-ignore-revs`.
The width is the estate's, not this repo's minimum: 120 and 130 tie on changed lines, and 970 files
move at any width, because Prettier lowercases hex literals and rewraps hand-wrapped lines. It is
behaviour-free: every changed file transforms to the same esbuild output before and after, and three
seeds' `EXPORT=json` hashes and the Citadel and Hollow summaries match.

- **The source guards stay tests.** `conventions.test.ts` (no `Math.random` or wall clock in sim code,
  no `.js` suffixes, no `^`/`~`), `layering.test.ts` and `palette.test.ts` already run in `npm run test`,
  and they scan by path with allow-lists a lint rule would have to copy. The lint config does not
  repeat them.
- **`!` is an error in source and off in tests** (since 2026-12-11). From 2026-11-11 it was a warning
  with a ceiling: about 550 in source and 3,000 in tests, each one an index read that
  `noUncheckedIndexedAccess` makes the compiler ask for. Briefs 52 to 57 took the source ones out with
  guards, defaults, `entries()` and named throws, every game's seeded runs byte-identical before and after,
  and brief 58 let the house default (an error in source) back. The `game-engine/tests-non-null` block in
  `eslint.config.js`, after the house blocks, sets it off for tests: a fixture indexes a known array and a
  wrong index fails the test at the line that broke, while the house default for tests (a warning) would
  keep about 3,000 warnings and a ceiling forever. `npm run lint` is `eslint . --max-warnings 0`.
- **Three tsconfig flags came on** with their fixes: `erasableSyntaxOnly` (168 parameter properties are
  declared fields, placed first in the class, which is where TypeScript already emitted them, so every
  instance keeps its key order; `TerrainType` is an `as const` object with the same five values),
  `noUnusedLocals` (a call whose result was unused stays a bare statement, so no `Rng` draw moves) and
  `verbatimModuleSyntax`. The module style is unchanged: `ESNext`, `Bundler`, extensionless imports.
- **`no-warning-comments` matches `TODO:`, `fixme` and `xxx`**, not the word `todo`: this repo's word for
  a spec is "todo" ("Todo 2026-07-16: ..."), and 17 comments say it that way.
- **`docs/` is out of Prettier and ESLint.** It is the Docusaurus site, with React, default exports and
  its own build. AssemblyScript (`engine/wasm-modules/`, whose drift test hashes the sources) and the
  generated glyph tables are out too.
- **dependency-cruiser's `no-circular` is an error** (the house default, again since 2026-12-11). It was a
  warning from 2026-11-11; briefs 52 to 57 untangled the 39 cycles without a behaviour change, most by
  moving a type or constant both files needed into a module that imports neither. `.dependency-cruiser.cjs`
  is the house preset alone, and `npm run check:conventions` runs knip, dependency-cruiser and the two
  house checkers.

## The docs build takes `domutils` through a layer of our own (2026-12-24)

`domutils` up to 4.0.2 has six advisories about deep and wide documents, fixed in 4.1.0, and no Docusaurus release asks for
that line. A plain override to 4.1 breaks the docs build (`adapter.isTag is not a function`): the 4 line dropped seven
names that `css-select` and `cheerio-select` still call. So [`vendor/domutils-compat/`](../../vendor/domutils-compat/README.md),
29 lines, exports the fixed `domutils` plus those seven names. The real package is installed as `domutils-upstream`, where
`npm audit` still checks it by its true name and version. Rejected: accepting the advisories, and writing the whole package
ourselves.

- **It goes in as two steps, and npm writes the lockfile.** First the override to the fixed version alone, with
  `npm install` and `npm update domutils`, until the lockfile holds one copy. Then the folder as a root dependency, the
  override as `$domutils`, and `npm install` twice. Both at once leaves links to folders that don't exist, and `npm audit`
  is clean over them. The proof is `npm ls domutils`: exit 0, every user on `./vendor/domutils-compat`.
- **What looks odd is on purpose.** Nothing in the root imports `domutils`, so knip has an entry for it.
  `infrastructure/Dockerfile` copies the folder before `npm ci`: without it `npm ci` exits 0 and leaves a dead link. The
  four files are a copy; their tests live with the source.
- **The day it goes:** when `cheerio`, `cheerio-select`, `css-select`, `htmlparser2` and `renderkid` ask for `domutils` 4.1
  or newer themselves, the dependency, the override, the folder, the knip entry and the `COPY` line leave together.

## Source-of-truth for gameplay

The Python SPADE prototype (XMPP + FIPA-ACL + BDI + FSM) is the gameplay spec. The TS rewrite ports the agent semantics — performative + ontology + body, BDI components, FSM states, day-clock — onto the ECS engine. When the Python design and the TS implementation disagree, the Python design wins unless explicitly overridden here.
