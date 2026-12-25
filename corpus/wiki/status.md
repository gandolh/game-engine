---
summary: The current-state snapshot — where each game stands, current sim/determinism behaviour, which gates run, architecture milestones, and open gaps. Brief-by-brief history lives in log.md and the todos/briefs directories, not here.
updated: 2026-12-25
---

# Project Status

**What is true now.** This page was 119 KB (~30k tokens) until 2026-09-19, three times the next
largest page, because it had accumulated four things with four different lifetimes: current state, a
newest-first banner changelog, hand-maintained per-brief tables, and finished-programme records. Only
the first belongs here. The rest was not deleted — it moved to, or was already duplicated in, the
places that own it:

| what | where it lives now |
|---|---|
| the dated banners (a changelog) | [log.md](../log.md) — the chronological record, which already held a same-day entry for 55 of the 58 banners |
| per-brief one-liner tables | the directory itself: [todos/](../todos/) → [todos/closed/](../todos/closed/), which since 2026-09-19 is the **single** archive (the old `briefs/` tree was folded in) |
| the WebGL2 migration record | [decisions.md](decisions.md) → Renderer for the decision, [todos/closed/2026-08-18-webgl2-00-BUILD-ORDER.md](../todos/closed/2026-08-18-webgl2-00-BUILD-ORDER.md) + [-BUILD-STATE.md](../todos/closed/2026-08-18-webgl2-BUILD-STATE.md) for the build, [log.md](../log.md) for the bugs it found and the A/B probe technique |

**So: do not add a banner here.** Add a `log.md` entry and, if it changed what is *currently true*,
edit the matching line below.

## Where each game stands

- **Farm Valley** — shipped, in maintenance. 21 farmers over 100 in-game days, sim in a Node
  WebSocket server. [overview.md](overview.md) · [player-and-interaction.md](player-and-interaction.md)
- **Citadel** — shipped. Settlement sim; the 2026-06-28 **cozy pivot** is the design of record, and
  **multiplayer is deprecated** (decision #21). Challenge mode is built. The follow camera goes
  through the isometric projection (`followTarget`, brief 60, 2026-12-14).
  [citadel-overview.md](citadel-overview.md) · [citadel-decisions.md](citadel-decisions.md) ·
  [citadel-mp-deprecated.md](citadel-mp-deprecated.md)
- **Hollow** — M1–M5 shipped (headless sim, 3D layer, research surfaces, governance/antagonism, Daily
  Life), plus hollow-13's LLM rationalizer seam (**off by default, byte-identical when off**). The 3D
  image is **no longer Chrome-gated** — it is WebGL2 and renders in-sandbox. The seam is **low-rate
  and genuinely live**: ~12% adoption under the contrarian diagnostic, and when an answer is adopted
  the world provably diverges (hollow-16, 2026-09-19 — every run now prints its own rate). hollow-17
  (2026-10-06) added a second site, the leader's `shareRate` vote; it adopts 16.5% rather than the
  hoped-for much more, because leaders turn over at the pass timescale
  ([finding](../todos/closed/2026-10-06-hollow-leadership-churn.md)). No Hollow spec is queued. Hollow also builds as an ImbatranimOS
  marketplace module (`npm run build:os -w @hollow/client` → `dist/os/hollow.mjs`, 2026-10-06),
  and ImbatranimOS installs and runs it from its catalog at `0d83f70` (walked 2026-10-07,
  [spec](../todos/closed/2026-10-06-hollow-os-mount-build.md)). The built copy once committed at
  `games/hollow/os-app/` for ImbatranimOS's sandboxed install-from-URL is gone (2026-11-09): the OS
  retired that path, and the catalog is the one way in.
  [hollow-overview.md](hollow-overview.md)
- **MateQuest** — built and playable, M0–M5 complete. Romanian-curriculum math roguelike; UI defaults
  to Romanian. **Grades I–IV** — settled 2026-09-19
  ([audit-54](../todos/closed/2026-09-18-audit-54-mathquest-grades-v-viii.md)): the repo used to
  advertise I–VIII, which was the curriculum the design was drawn from, not the build. Within I–IV it
  covers arithmetic and comparison; division, fractions, units and geometry are not implemented.
  Live at `/mathquest/`, with a build of 2026-12-22 (checked 2026-12-25).
  [mathquest-overview.md](mathquest-overview.md)
- **The games portal** (built 2026-11-03, live with a build of 2026-12-22, checked 2026-12-25) — `/games`,
  a card per game played in a same-origin frame, with a warning page under 1280×640 (all four games are
  computer-only).
  [portal.md](portal.md)

## Current sim behaviour & determinism

- **Tests/typecheck:** green; latest counts in the newest [log.md](../log.md) entry (not tracked here). farm-valley runs node-by-default with jsdom scoped to the ~9 DOM test files (vitest `projects`); `CHECK_DETERMINISM` runs its passes in parallel `worker_threads`.
- **Determinism is load-bearing**, verified `MATCH ×3` (seeds `0xc0ffee/1/42`). The contract is *same seed reproduces itself byte-for-byte* — **not** equality to pre-change numbers. The 2026-06-09 radial reorg, briefs 41–46/48 (new systems), and 70/73/74/75 (balance/region/economy) each **re-baselined outcomes by design**; reproducibility was re-verified each time. Brief 48 verified MATCH ×3 at both `ticksPerDay=20` and `1200` (raw `Math.random` in ACT paths is a nondeterminism bomb — fishing/mining use forked rng channels; grep confirms zero `Math.random` in sim-core source).
- **Headless-probe pitfall:** a headless `bootstrapSim` check **must** pass `pathfinder: new JsPathfinder()`, or `TravelSystem` is omitted and every travel-gated action silently no-ops (false "dormant"). See [open-questions.md](open-questions.md) for the JS-vs-WASM route caveat.
- **Leader-runaway / peer-interaction:** the old "one farmer runs away, field flat, peer layer inert" premise is **stale** (21-farmer radial field self-distributes; brief 59 fixed the peer-trade price bug + added `OFFER_CROP`). Full detail + the residual drama gaps in [open-questions.md](open-questions.md).

## Gates that run

- **There is no hosted CI.** `.github/` and its Actions workflow were **removed 2026-09-19** at the
  user's request. The workflow is gone; the checks are not — the sequence it ran is now
  [`scripts/gates.mjs`](../../scripts/gates.mjs), run with **`npm run gates`**: typecheck → lint →
  format:check → conventions → test → build → four **startup smokes** (`sim`, `sim:citadel`, `sim:hollow`, `preview`) → `pack-smoke`. It
  keeps going after a failure and exits non-zero with the list.
  - **The smokes are the part that matters.** `typecheck` and `test` both stayed green through a
    `.glsl` dynamic-import break that made every Node consumer of the renderer throw at import
    ([decisions.md](decisions.md) → Renderer). Only *starting* the real entry points caught it.
  - **Be honest about what was lost:** nothing schedules this any more. It runs when a human
    remembers, which is the state [audit-06](../todos/closed/2026-09-13-audit-06-ci-gate.md) existed
    to fix. The gate is reproducible; the *enforcement* is not.
  - `sim:hollow` takes **`MAX_YEARS`**, not `MAX_DAYS`/`TICKS_PER_DAY` like the other two sims —
    `tools/hollow-sim` reads a different env var for run length (`tools/hollow-sim/src/env.ts`), and
    passing `MAX_DAYS` silently no-ops into a full-length run.
- **`npm run check` is the agents' gate** (typecheck, lint, format:check, check:conventions, test) and
  `npm run check:fast` its changed-file subset. Lint is `eslint . --max-warnings 0`: `!` is an error in
  source and off in tests, and dependency-cruiser's `no-circular` is an error (both since 2026-12-11). See [decisions.md](decisions.md) → The house
  style, formatted and checked.
- **Node `>=26`** is pinned in the root `package.json` `engines` field. It matches
  `infrastructure/Dockerfile`'s `node:26.15.0-alpine` (exact since brief 30; 24.24.0 under task 62, 26.15.0 since task 63) — the one pin backed by a real deploy constraint —
  and clears both vite's and vitest's own `engines` ranges. (README's old "Node 20+" was the drift.)
- **`npm run pack-smoke`** proves the publish contract, not just that `npm pack` exits 0: it packs
  `@engine/core` + `@engine/ui` + `@engine/wasm-modules`, installs the tarballs into
  `examples/library-consumer` *outside* the workspaces, and runs its Node smoke. It is the last
  step of `npm run gates`.
- **Slow tests declare their budget.** No workspace sets a global `testTimeout`, so everything runs
  on vitest's **5s default** — and four sim/fuzz/property tests sat just over it, so a full
  `npm run test` failed 2–4 random tests per run depending on machine load (playtest-06, 2026-09-20).
  The pathological one was made cheap (`walkable-grid`'s adjacency scan, 5207ms → ~1100ms, via an
  exact bounds pre-filter); the three that are legitimately slow now pass an explicit `20_000` with a
  comment naming what makes them slow. **Do not fix a new instance by raising a global default** —
  that would also hide a test that got slow *because something regressed*.
- **In-canvas UI must fit `MIN_VIEWPORT` (1280×640).** `assertFitsViewport`
  ([fits-viewport.ts](../../engine/ui/src/layout/fits-viewport.ts)) walks a laid-out tree and fails
  naming every interactive node outside the box; each game calls it in its own HUD/screen tests.
  Pass `includeContent: true` where clipped *text* also matters (Citadel's goods chips, Farm's home
  screen) — the default watches interactive nodes only, and that alone would have missed half of what
  the playtest found.
- **Path-scoped guard tests** that fail on drift rather than on opinion: **determinism across all four
  `sim-core` packages plus `engine/core/src/{sim,ecs,runtime}`, the `.js`-suffix ban and the
  version-pinning rule** ([conventions.test.ts](../../engine/core/src/conventions.test.ts), sweep-01 —
  all three were previously enforced by comments and reviewer memory); the **client `build.target`**
  ([build-target.test.ts](../../engine/core/src/build-target.test.ts)); the **single
  `devicePixelRatio` reader** ([dpr-guard.test.ts](../../engine/core/src/dpr-guard.test.ts)); the
  **panel-prefs storage keys** ([panel-storage-keys.test.ts](../../engine/core/src/panel-storage-keys.test.ts));
  the per-game palette scan
  ([palette.test.ts](../../engine/core/src/render/palette.test.ts), which reads HTML and CSS too, not
  just TS), the layering rule ([layering.test.ts](../../engine/core/src/layering.test.ts), which
  classifies every workspace **on disk**), the per-directory GLSL lint, and the wasm drift check.
## Architecture milestones (no brief / cross-brief)

- **Seed-generated world (briefs 92 + 93, 2026-06-14):** the world is now **fully generated per seed** — rectangular islands (farms fixed-area/varied-aspect) placed by BSP, straight axis-aligned bridges with loops, ~60% land, runtime-varying via `WORLD_SEED`. Retired the radial-ring model + the brief-91 organic CA mask. Single funnel `generateWorld(seed)` + mutable `setActiveWorld` singleton; open-ocean boats (pass under bridges). Determinism: same `WORLD_SEED` → byte-identical (fast diff). Full detail in [world-generation.md](world-generation.md).
- **Client/server split (briefs 55–58):** the sim moved out of the browser into a Node server; the Vite app is a pure WebSocket client. Sim logic in `@farm/sim-core`; `@farm/server` hosts it; `npm run dev` runs both (Vite proxies `/sim`). Determinism held (WASM baseline). *(This bullet used to end with "Deploy gained a pm2 + Caddy-WS phase (dry-run-verified only)" — a mechanism that was never in the repo. Settled 2026-09-19, [audit-59](../todos/closed/2026-09-18-audit-59-deploy-not-in-version-control.md): this repo builds the sim server as a container ([`infrastructure/`](../../infrastructure/)); the **deployment configuration is maintained outside it** and deliberately not duplicated here. See [`infrastructure/README.md`](../../infrastructure/README.md).)* Since 2026-11-04 the image runs **built JavaScript** with `node` directly (a Vite bundle of `@farm/server`, no npm, tsx or `node_modules` at runtime; idle memory 188 → 27 MiB measured locally); dev still runs it under tsx. Found along the way: JS≠WASM pathfinder routes (server uses WASM), and a fixed module-global `lastFacing` bug (now per-run `SnapshotSpriteState`). See [architecture.md](architecture.md), [decisions.md](decisions.md).
- **Post-corpus (no brief):** Canvas2D renderer (replaced WebGPU), in-house ECS (replaced miniplex), WASM pathfinding infra, the sim↔render snapshot/interpolate boundary, home screen, headless run-sim, offline world-preview, README, **Pip** + interaction systems, and the **160×160 radial archipelago** (2026-06-09, since grown to 240×240 and **superseded 2026-06-14 by the seed-generated rect-island world** — briefs 92/93 above). A 2026-06-06 refactor split every >300-line file into module directories fronted by barrels — see [architecture.md](architecture.md) → *Module-directory convention*.

## Render backend

**WebGL2 is the only backend**, 2D and 3D, since 2026-08-18. `Canvas2dRenderer` and both WebGPU
backends are deleted; `createRenderer` takes no `backend` option. All four games were verified
rendering in a real browser at the time, and Hollow's 3D was re-verified in-sandbox 2026-09-19.
Decision and its rationale: [decisions.md](decisions.md) → Renderer. Build record, the six bugs the
migration exposed, and the reusable A/B probe technique: the 2026-08-18 entries in
[log.md](../log.md) and [todos/closed/2026-08-18-webgl2-BUILD-STATE.md](../todos/closed/2026-08-18-webgl2-BUILD-STATE.md).

**Since 2026-11-03:**
- **Patches:** a static layer past 4096 px or the device limit is drawn as 2048 px patches. Citadel's
  terrain always is, and it boots on 4096 px devices.
- **The right way up:** every texture upload has `UNPACK_FLIP_Y_WEBGL` off. Until then every baked
  static layer was drawn upside down under the sprites.
- **Where it's recorded:** both calls are in [decisions.md](decisions.md) → Renderer, and the record is
  [asset-pipeline.md](asset-pipeline.md) → *Patches as built*.

## Open gaps

See [open-questions.md](open-questions.md) for the live list.

- **Unslop** (researched 2026-12-01 in brief 36, built 2026-12-05 in briefs 47 and 48, and 2026-12-09 in brief 49): the games' and portal's text, Hollow's chronicle stripe and the emoji drawn as icons are fixed, see [ai-tells.md](ai-tells.md). The portal, Citadel, Hollow and MateQuest deploys and `farm-valley all` are owner steps.

## Where spec and brief state lives

**The directory is the answer, not a table on this page.** A closed spec's own `status:` line is
frozen at authoring time, so it lies; a hand-maintained index here would be a third copy to keep in
step, and it was not kept in step.

- **Ready or in progress** — [briefs/todo/](../briefs/todo/) since 2026-11-03; captured ideas in [todos/](../todos/). **Finished** — [briefs/done/](../briefs/done/), and every spec from before 2026-11-03 in [todos/closed/](../todos/closed/), where numbered names (`117-…`) sit beside dated ones.
- **Why a thing was done that way** — [log.md](../log.md), newest first.
- **What must not be relitigated** — [decisions.md](decisions.md) and
  [citadel-decisions.md](citadel-decisions.md).

## Recent changes

Newest first, one line each. Detail is in the [log.md](../log.md) entry for the same date.

- **2026-12-02**: [brief 37](../briefs/done/37-research-what-matequest-can-borrow-from-dead-cells-and-slay-the-spire.md):
  what MateQuest can borrow from Dead Cells and Slay the Spire ([the page](research-dead-cells-and-slay-the-spire.md)).
  Eight patterns became briefs 38 to 45, waiting for the owner's pick.

- **2026-12-01**: [brief 35](../briefs/done/35-a-click-on-the-canvas-acts-at-once.md): a click that wobbles a pixel
  acts (the engine dispatcher took any movement for a drag); every game's canvas is on pointer events with capture and
  the shared click slop; a Citadel placement shows on the release's frame (first changed frame 3.5 to 0, headless).

- **2026-11-30**: [brief 34](../briefs/done/34-farms-ground-arrives-as-a-tile-grid.md): Farm's `static-layer` message
  is a tile grid (4,818 to 252 KiB for seed 0xc0ffee) and the loading screen stays up until the first bake; Start to
  the first baked frame at "Fast 4G" went from 6.8 s to 1.8 s. The bake itself, about 630 ms headless, is a
  [todo](../todos/2026-11-30-farm-static-layer-bake-takes-over-200-ms.md).

- **2026-11-26**: seven of the nine measure-first todos closed, their briefs built (15–18, 20, 21, 23). The two
  with a step left became briefs and were built the same day: [31](../briefs/done/31-hollow-merges-its-static-geometry.md),
  Hollow's static geometry merged into two meshes (3 GL calls a frame fewer, a `releaseMesh` in `SceneRenderer3D`),
  and [32](../briefs/done/32-farms-other-clips-declared-with-the-recipes.md), Farm's other clips declared with the
  recipes. The queue is 13 and 14.

- **2026-11-23**: the laptop half of brief 07's real-GPU reading ([real-gpu-readings.md](real-gpu-readings.md)).
  Citadel, Hollow and MateQuest meet the 60 fps bar; Farm meets it at its edge and is CPU-bound. The sprite sort
  todo became [brief 15](../briefs/done/15-the-sprite-sort-under-1-ms.md), and the counter budgets are on
  [frame-budget.md](frame-budget.md). The owner decided the phone is estimated from the laptop, not
  measured, so brief 07 is done. Later that day the owner promoted the other eight measure-first todos to
  briefs 16–23, each kept light, so `corpus/todos/` holds no open todo.

- **2026-11-03** — the four follow-up specs were grilled and built:
  - the engine's patched static layer, which surfaced the old upside-down static layer;
  - Citadel's terrain on patches, with the re-baking window deleted;
  - `@engine/ui`'s optional immediate-mode layer, with MateQuest's `?imgui` gone;
  - the games portal, with card art and vps-deploy stacks for it and MateQuest.

  Nothing is pushed or deployed. The owner's steps:
  - push this repo and vps-deploy;
  - deploy `mathquest` and `games-portal`, then the three live games;
  - measure Hollow framed on a real GPU;
  - check the portal on an Android phone.
  By 2026-11-23 the first three were done: this repo pushed, the stacks deployed, and Hollow framed
  measured on the laptop (no gap, [portal.md](portal.md)). The Android check is left.
  The README's Farm and Citadel images were retaken on 2026-11-07 ([brief 01](../briefs/done/01-retake-readme-images-after-the-flip-fix.md)).

- **2026-09-20** — a **visual** pass over the six fixes produced two more closed specs and one
  correction. **The font silently substituted `?` for glyphs it had not baked:** MateQuest's map-pan
  edge arrows used `‹`/`›`, which the vendored UNSCII does not contain, so an affordance that has
  always existed had never once rendered — and playtest-05's claim that "nothing indicates the map
  pans" was wrong about the cause. Citadel's road-drag readout had two more (`—`, `·`). `glyphRows`
  now **reports** an uncovered code point once per glyph instead of substituting silently
  ([playtest-08](../todos/closed/2026-09-20-playtest-08-the-font-had-no-glyph-and-said-nothing.md)).
  Also: MateQuest's language toggle discards the run **by design** (now recorded in
  [decisions.md](decisions.md)) but never said so — it does now
  ([playtest-07](../todos/closed/2026-09-20-playtest-07-locale-toggle-silently-discards-the-run.md)).
  **The lesson of the pass:** the geometry guard added that morning has teeth, and is blind to paint
  order and glyph coverage — a draw-order regression that blanked the locale indicator passed all 14
  map-screen tests and was caught only by a screenshot.
- **2026-09-20** — first browser **playtest** of all four games, and all six specs it produced
  ([playtest-01..06](../todos/closed/)) **built, verified in a browser, and closed**. Two of them
  turned out to be one bug: an in-canvas root laid out with **no viewport bound** stranded MateQuest's
  submit + lifelines below the canvas and Citadel's `Pause`/speed past the right edge. Both HUDs'
  tests were green because they assert the retained *tree* and never asked **where it landed** — so
  the fix is a shared [`assertFitsViewport`](../../engine/ui/src/layout/fits-viewport.ts) plus a
  written floor, `MIN_VIEWPORT = 1280×640` ([decisions.md](decisions.md) → *Minimum supported
  viewport*), which did not exist before. Also: MateQuest's comparison teach step now reasons about
  single-digit pairs (~72% of grade 1) instead of quoting a place-value rule at them; Farm's home
  screen reads its rival count off the roster; Citadel gained `Space`/`1`/`2`/`4`; the bitmap font
  gained `→` (it had baked `←` only); and `npm run test` is no longer flaky — four tests were
  **timing out** against vitest's 5s default, not failing. `npm run gates` passes 8/8 and the suite
  passed three consecutive uncached full runs. **Hollow produced no defects.** Two premises
  corrected: **Farm's client does start in this sandbox** (the blocker was synthetic pointer events
  on in-canvas widgets, not the WebSocket proxy — route table in
  [architecture.md](architecture.md) → *Driving the clients headlessly*), and the `walkable-grid`
  adjacency test's tile×tile scan **could never have failed**, because every region pair is already
  ≥2 apart at the bounds level.
- **2026-09-19** — the reader-facing docs refreshed against this corpus. The root README was still a
  single-game Farm Valley README (Node 20, "fails CI", one palette, 4 farmers, `worker/sim-client/`);
  the Starlight site had never been told about MateQuest and still carried **WebGPU** claims,
  including Hollow's M2–M4 listed as *unbuilt* on a deleted backend. Both rewritten, a
  `games/mathquest` page added, and `hollow-overview.md`'s "branch `hollow`, local, unpushed / M1
  complete" opener corrected. Site builds clean (27 pages).
- **2026-09-19** — the `sweep-01`..`sweep-09` queue built out, all nine. Three repo-wide guards that
  can fail (determinism across every `sim-core`, `.js` suffixes, version pinning); the client bundler
  target pinned to `es2022`; one `effectiveDpr()` with Hollow's 3D finally applying the cap; Apollo-46
  collapsed from five copies to one; `panel-prefs` promoted to `@engine/ui`; Farm's boot no longer
  dies over plain HTTP; the UI moved off the CPU rasterizer onto the sprite batch. **The measurement
  that matters:** draw-group fragmentation is real (49 groups, 12.3× the floor) but lives in **one
  layer** — seven of eight coalesce perfectly.
- **2026-09-19** — audit sweep build-out: 23 of the 26 `audit-38..63` specs shipped. Four guards that
  could not fail now can (palette reads HTML/CSS, layering reads the filesystem, the `Rng` has golden
  vectors, the scheduler has a branch-agreement test); a Vickrey auction stopped charging the winner
  their own duplicate bid; `.dockerignore` stopped stripping the wasm the sim server reads.
  audit-53 corrected three pages that described deleted code.
- **2026-09-18** — a second six-lens audit sweep filed `audit-38..63` (46 raw findings → 26 filed).
- **2026-09-15** — hollow-13: the LLM seam exists and is anchored per-choice by identity. Its
  adoption rate was settled by
  [hollow-16](../todos/closed/2026-09-15-hollow-16-rationalizer-adoption-latency.md) on 2026-09-19.
  Also: the 2026-09-13 audit backlog (30 specs) and audit-32..37 all landed.
- **2026-09-14** — a CI gate was added (`audit-06`); **removed again 2026-09-19** by user
  request, with its checks preserved as `npm run gates` (see *Gates that run*).
- **2026-08-18** — WebGL2 became the single render backend; a corpus audit found the work queue was
  fiction and 452 links were dead.
