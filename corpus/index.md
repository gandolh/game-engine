# Corpus Index

The catalog. **Read this page, then at most 2–3 wiki pages** — the `summary:` line of each page below
is the triage signal, so you should rarely need to open a page to find out whether it's relevant.
If answering a question needs more than three pages, a page needs splitting (see [CLAUDE.md](CLAUDE.md)).

Every wiki page carries `summary:` + `updated:` frontmatter. The lines below are **hand-authored** —
they add the per-game grouping and trim each summary for triage — but they **must never contradict**
the page's own `summary:`. `bash corpus/lint.sh --index` prints the frontmatter-derived version to
diff against; shorter here is fine, *disagreeing* is a bug. (Audited 2026-08-18: 21 of 28 had drifted,
which is how a "WebGPU-only render path" line outlived the page that already said WebGL2.)

## Schema & log

- [CLAUDE.md](CLAUDE.md) — how this directory works; conventions; workflows; the retrieval budget
- [routing.md](routing.md) — which question goes to which layer (wiki / code graph / grep / tests)
- [log.md](log.md) — chronological record of corpus changes
- [briefs/](briefs/) — **the work queue** since 2026-11-03, numbered from 01: [todo](briefs/todo/) ·
  [done](briefs/done/) · [superseded](briefs/superseded/). brief-board reads it.
- [todos/](todos/) — captured ideas. Until 2026-11-03 it was also the queue; every spec finished
  before then is in [todos/closed/](todos/closed/). A closed brief's own `status:` line is frozen at
  authoring time — the directory and [status.md](wiki/status.md) are what tell you its real state.
- [verify/](verify/) — evidence attached to a specific verdict (screenshots, gamut data, a rebuildable page)

## Wiki — start here for synthesis

### Cross-cutting (all four games)

- [wiki/scheduler-order.md](wiki/scheduler-order.md) — Why each game's sim-bootstrap registers its systems in that order, one note per registration (moved out of the code comments on 2026-12-01).
- [wiki/architecture.md](wiki/architecture.md) — The load-bearing map: workspaces, the four-layer dependency rule, the sim loop, ECS, message bus, per-tick data flow, render, and WASM.
- [wiki/code-graph.md](wiki/code-graph.md) — The CodeGraph symbol index as the code-understanding layer: the two-layer why/what model, and its **measured failure modes** (it conflates same-named symbols across games).
- [wiki/decisions.md](wiki/decisions.md) — Locked tech choices that future briefs must not relitigate — stack, sim, ECS, renderer, assets, palette, concurrency, tick-pump/speed semantics, build & verify gates, WASM, and the gameplay source-of-truth.
- [wiki/glossary.md](wiki/glossary.md) — The project's vocabulary: one canonical name per concept across the engine and the four games, each listing the synonyms it displaces (tick vs frame, spec vs brief, the two senses of "villager").
- [wiki/status.md](wiki/status.md) — The current-state snapshot: where each game stands, current sim/determinism behaviour, which gates run, architecture milestones, and open gaps. **Brief-by-brief history is not here** — it is in [log.md](log.md) and the `todos/` · `briefs/` directories.
- [wiki/open-questions.md](wiki/open-questions.md) — Live list of what is genuinely unresolved, plus settled premises that must not be re-litigated. Resolved items are deleted, not archived.
- [wiki/performance.md](wiki/performance.md) — Ranked optimization backlog for the engine, filtered against what the code actually does — tiers 0–3, what is already done, and what is explicitly not worth doing at Farm Valley's scale.
- [wiki/frame-budget.md](wiki/frame-budget.md) — The 60 fps rule (the bar, the reference devices, the metric), the counter budgets per bench scene, the 2026-11-20 asset pick and the three decisions it reverts, the brief order 05-32, and the former measure-first todos, all promoted to briefs on 2026-11-23 (their last two steps on 2026-11-26), with the laptop's reading against each trigger.
- [wiki/real-gpu-readings.md](wiki/real-gpu-readings.md) — The bench scenes read on real GPUs (brief 07): the laptop's AMD iGPU on 2026-11-23, each game's verdict against the 60 fps bar, where Farm's frame goes, Hollow framed against direct, the heap, main-thread time outside the frame, an emulated-phone pass, and the phone estimate that replaces a phone reading.
- [wiki/performance-measurements.md](wiki/performance-measurements.md) — The profiling record: how every game measures itself since 2026-11-21 (`?profile`, the `game-engine-profile/1` export, what means something on SwiftShader), plus the measured baselines every optimization claim is scored against.
- [wiki/first-load.md](wiki/first-load.md) — Farm's first load on a weak machine (2026-12-15, cold, 4× CPU, headless) step by step: where the time and memory go, which costs brief 61 covers, the game-industry patterns weighed, and briefs 64-67 filed from it (all done 2026-12-16).
- [wiki/bench-scenes.md](wiki/bench-scenes.md) — The fixed `?bench` scene in each game (brief 06): what each does, running one by hand, framed in the portal or headless with `npm run bench`, what to compare on SwiftShader, and two runs that agree.
- [wiki/research-sm64-decomp.md](wiki/research-sm64-decomp.md) — What the Super Mario 64 decompilation does with objects, collision, the camera, the frame and animation, set against this engine idea by idea (borrow, already have, not for us); four ideas became briefs 24-27.
- [wiki/asset-pipeline.md](wiki/asset-pipeline.md) — The bake principle (assets are code, not images), asset-cooking and atlas research, the cache-key/incremental-build recommendations that became brief 71, the 2026-10-28 large-image research (texture inventory, breaking points, patches), the 2026-11-24 tile-chunk spike, and Farm's static art redrawn with pixel-draw (2026-11-30).
- [wiki/atlas-cook.md](wiki/atlas-cook.md) — The atlas cook as of 2026-11-21: one cook for every game's recipes through a per-game AtlasConfig (how to add a game, the palette check), one runtime page per game (the packing rule, the page-aware loader, texture grouping, and the measured 49 → 1 draw groups), Farm's cooked tool cursors (2026-12-16), and the test that keeps every committed manifest's hashes current (2026-12-20).
- [wiki/engine-ui.md](wiki/engine-ui.md) — The shared in-canvas UI toolkit (@engine/ui): the UNSCII text stack, the palette-agnostic icon pipeline, pointer input and the click slop (2026-12-01), the optional immediate-mode layer (2026-11-03), and the layout traps that bite when text metrics change.
- [wiki/portal.md](wiki/portal.md) — The games portal at /games (built 2026-11-03): a card per engine game played in a same-origin frame, the phone warning page, EDG32 pixel style, the per-game frame check, card art, deploy stacks, the owner's checks.
- [wiki/ai-tells.md](wiki/ai-tells.md) — What the unslop pass changed in the games' and portal's text and look (researched in brief 36, built in briefs 47, 48 and 49): counts by verdict, before and after, seven owner calls answered.
- [wiki/shader-ideas.md](wiki/shader-ideas.md) — Book-of-Shaders techniques filtered against the WebGL2 renderer. Ideas, not committed work.

### Farm Valley

- [wiki/overview.md](wiki/overview.md) — What Farm Valley is (a watch-it-play sim of 21 farmers over 100 days), its SPADE-prototype lineage, and the four personality archetypes.
- [wiki/system-ordering.md](wiki/system-ordering.md) — Why every system in bootstrapSim sits where it does — the ten bands, the inbox lifecycle, cross-cutting invariants, and the system-to-brief provenance map.
- [wiki/economy.md](wiki/economy.md) — The single prices ↔ AP ↔ initial-gold model the economy constants derive from, the crop g/AP formula, the scoring table, and the re-tune procedure.
- [wiki/player-and-interaction.md](wiki/player-and-interaction.md) — The playable farmer Pip, the in-canvas `@engine/ui` GUI, hotbar, inventory, fishing, forageables, hover tooltips, and feature collision.
- [wiki/farm-world-dressing.md](wiki/farm-world-dressing.md) — World dressing and scenery: workshop buildings, island edge bands, coral zones, bridges, plot layout, and the 240×240 radial archipelago layout (**source of truth for tile geometry**).
- [wiki/world-generation.md](wiki/world-generation.md) — The rect-based radial archipelago model, its deterministic generation pipeline, the per-world region grid behind `regionAt`/`isWalkable`, and the ranked menu of more-organic techniques.
- [wiki/animation.md](wiki/animation.md) — How farmers, Pip, NPCs and scenery animate — the scattered ad-hoc state, the deleted brief-04 `Animator` ghost, and the render-side animation-engine direction.

### Citadel

- [wiki/citadel-overview.md](wiki/citadel-overview.md) — What Citadel is (settlement sim on the shared engine), the 2026-06-28 **cozy pivot** design-of-record, its packages, sim systems, and shared invariants.
- [wiki/citadel-decisions.md](wiki/citadel-decisions.md) — Citadel's game-design decisions of record. #21-#26 (2026-07-10, second session) deprecate multiplayer, grow the solo world to 192x192, and reverse #15's PvP relocation — they supersede much of #11-#20 from the same day.
- [wiki/citadel-mp-deprecated.md](wiki/citadel-mp-deprecated.md) — Citadel multiplayer is deprecated (decision #21) — what still exists in the tree, the three known-broken things nobody fixed, and the exact preconditions for reviving it. Read this before touching @citadel/server.
- [wiki/citadel-hud-and-overlays.md](wiki/citadel-hud-and-overlays.md) — HUD, overlays, and diegetic feedback surfaces: top bar, goods strip, build bar, inspect panel, minimap, notifications.
- [wiki/citadel-rendering.md](wiki/citadel-rendering.md) — Citadel's WebGL2 render path: sprite-batch quads, **the tint-alpha trap** that rendered every translucent ground quad opaque, baked terrain, iso projection, road/bridge networks, the 3D-mesh building pipeline, and the atlas/asset wiring.
- [wiki/citadel-art-style.md](wiki/citadel-art-style.md) — The cozy-medieval-storybook iso pixel-art style bible — palette roles, shading/form/light rules, the layered-composite authoring path. **Caveat:** that path was applied to the char-recipe buildings, which 3D meshes replaced on 2026-07-14.
- [wiki/citadel-asset-critique.md](wiki/citadel-asset-critique.md) — The whole-set visual acceptance bar: a seven-section critique checklist plus the PASS/CONDITIONAL/FAIL verdict rule.
- [wiki/citadel-asset-verdicts.md](wiki/citadel-asset-verdicts.md) — Historical grading record for the art-04..07 wave (baseline, re-grade, final verdicts).
- [wiki/citadel-controls.md](wiki/citadel-controls.md) — Mouse and keyboard bindings and their precedence: the three ways out of a build tool (Cancel, Escape, a still right-click), what one Escape closes, right-click vs right-drag, and why Space pauses even with a widget focused.
- [wiki/citadel-road-builder-ux.md](wiki/citadel-road-builder-ux.md) — Road/wall drawing UX: what OpenTTD, Skylines, Factorio and Anno do, mapped onto Citadel's drag-build, with the connectivity-feedback gap.

### Hollow

- [wiki/hollow-overview.md](wiki/hollow-overview.md) — What Hollow is (generational social-emergence sim / research instrument on the shared engine): **M1** headless sim (exit-bar PASSED), **M2** 3D layer (engine **WebGL2** renderer in `@engine/core/render3d` + gene-driven cozy town in `@hollow/client`), **M3** research surfaces (shared `@hollow/sim-core/observe`, live chronicle/dashboard, persona authoring + deterministic shocks/replay), **M4/hollow-12** governance (emergent leaders/votable norms/sanctions) + antagonism arcs (persistent grudge escalation/reconciliation), **M5/hollow-14** Daily Life (leader-assigned jobs + diurnal routine + one central hearth all gather at + rare/private interaction). Plus the density-brake population stabilizer and known traits (community-merge into one village; steal/trade dormancy; live 3D no longer Chrome-gated (WebGL2, 2026-08-18)).

### MateQuest

- [wiki/mathquest-overview.md](wiki/mathquest-overview.md) — What MateQuest is (the **fourth** game — a Romanian-curriculum, **grades I–IV**, math roguelike where **solving a problem IS the combat action**): **built and playable** (design settled 2026-07-21, M0–M5 complete 2026-07-23). Pokémon-style Attack/Heal/Shield + Slay-the-Spire turn stakes; branching runs; two-layer progression (in-run XP + persistent per-topic mastery); soft-roguelike death; loot grants math lifelines; bilingual RO/EN; Romanian-folklore theme; Resurrect-64 palette; Web-Worker solo build like Citadel. Build plan + milestones: [todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md).
- [wiki/mathquest-balance.md](wiki/mathquest-balance.md) — MateQuest's balance yardstick: a simulated player (seeded runs, a chance of a right answer per class, a fixed way of choosing) reporting win rate and where runs end, how to run it, brief 42's table and the after-tables of briefs 43-45.
- [wiki/mathquest-ui.md](wiki/mathquest-ui.md) — Retained vs immediate-mode (IMGUI) UI for MateQuest: what the retained sync costs, what an IMGUI must keep, where it could live, and the measured `?imgui` combat prototype. Verdict: keep retained; the layer moved into `@engine/ui` as an option (2026-11-03).
- [wiki/research-dead-cells-and-slay-the-spire.md](wiki/research-dead-cells-and-slay-the-spire.md) — What MateQuest can borrow from Dead Cells and Slay the Spire (brief 37, research only): what it already has, eight judged patterns, the misfits; the eight became briefs 38-45.

## Build programs

**Open in the queue** (list [briefs/todo/](briefs/todo/) for the current set), as of 2026-11-28:
none. [14](briefs/done/14-mathquest-combat-sprites-as-pixel-art.md), MateQuest's combat sprites as pixel art, was
built on 2026-11-28 and waits on the owner's look at its shots.
Briefs 15-32 are done, the last two on 2026-11-26: [31](briefs/done/31-hollow-merges-its-static-geometry.md)
(Hollow merges its static geometry) and [32](briefs/done/32-farms-other-clips-declared-with-the-recipes.md) (Farm's
other clips declared with the recipes); the 60 fps program is on [frame-budget.md](wiki/frame-budget.md). Done 2026-11-07: brief 01,
[the README's Farm and Citadel images retaken](briefs/done/01-retake-readme-images-after-the-flip-fix.md)
after the upside-down static-layer fix. Done 2026-11-04: brief 02,
[the Farm Valley server runs built JavaScript](briefs/done/02-the-farm-server-runs-built-javascript.md)
(a Vite bundle started by `node`). Done 2026-11-03, all approved at that day's grill:
[the engine patched static layer](todos/closed/2026-10-28-engine-patched-static-layer.md),
[Citadel's terrain onto patches](todos/closed/2026-10-28-citadel-window-onto-patches.md) (which closed
[Citadel's boot bake over 4096](todos/closed/2026-10-28-citadel-boot-bake-over-4096.md)),
[the immediate layer into `@engine/ui`](todos/closed/2026-10-28-mathquest-retire-imgui-prototype.md), and
[the games portal](todos/closed/2026-11-03-games-portal.md) (the
[portal research](todos/closed/2026-10-27-game-portal-research.md) closed into it). The
[immediate-mode](todos/closed/2026-10-27-mathquest-immediate-mode-research.md) and
[tiled-textures](todos/closed/2026-10-27-tiled-textures-for-large-assets-research.md) research closed 2026-10-28. The three specs from 2026-10-09
and the docs-site spec (2026-10-18, now on Docusaurus) closed on 2026-10-28. Everything else is closed. The Hollow
BUILD-STATE tracker was deleted on 2026-10-07 (git has it); Hollow's record is in log.md and the
closed `2026-07-17-hollow-*` specs.

- Closed 2026-10-07: **[Hollow as an ImbatranimOS marketplace app](todos/closed/2026-10-06-hollow-os-mount-build.md)**,
  installed from ImbatranimOS's catalog and walked there. Closed 2026-10-06:
  **[Hollow's leadership churn](todos/closed/2026-10-06-hollow-leadership-churn.md)**, kept as
  designed.

**Closed programs** (kept because the *why* is still load-bearing):

- **Sweep 2026-09-19 (structure / performance / compatibility) — all 9 built and closed.**
  `sweep-01`..`sweep-09` from two read-only sweeps the same day, all nine built. The three
  with the longest reach: [sweep-01](todos/closed/2026-09-19-sweep-01-determinism-has-no-guard.md)
  gave the repo's most load-bearing invariant a guard that can actually fail (it was enforced by two
  tests in Citadel's *client render* layer and none over any `sim-core`);
  [sweep-07](todos/closed/2026-09-19-sweep-07-build-target-esnext-unrecorded.md) pinned the client
  bundler target to `es2022`, proving `esnext` bought nothing by rebuilding Farm under each and
  getting **byte-identical output**; and
  [sweep-06](todos/closed/2026-09-19-sweep-06-dpr-cap-duplicated-and-hollow-uncapped.md) collapsed
  seven copies of the DPR cap into one and found Hollow's **3D layer never applied it**.
  [sweep-05](todos/closed/2026-09-19-sweep-05-draw-groups-fragment-and-nothing-counts-them.md) is the
  one whose measurement corrected its own spec — see
  [performance-measurements.md](wiki/performance-measurements.md) (2026-09-19).

- **Audit sweep 2026-09-18 — all 26 built and closed** (`audit-38`..`audit-63`, from a six-lens
  read-only sweep that vetted 46 raw findings down to 26). Ranked and summarised in the
  [log.md](log.md) entry for 2026-09-18. The three highest-leverage:
  [audit-38](todos/closed/2026-09-18-audit-38-vickrey-self-second-price.md) (Vickrey charged the winner
  their own duplicate bid), [audit-39](todos/closed/2026-09-18-audit-39-premultiply-alpha-never-restored.md)
  (a context-global GL flag never restored) and
  [audit-40](todos/closed/2026-09-18-audit-40-dockerignore-strips-wasm.md) (`.dockerignore` stripped the
  wasm the sim server reads). Three — 44, 45, 51 — were **guards that could not fail** and are now
  guards that can. The last four were decisions rather than code:
  [53](todos/closed/2026-09-18-audit-53-corpus-drift-sweep.md) (three pages described deleted code),
  [54](todos/closed/2026-09-18-audit-54-mathquest-grades-v-viii.md) (MateQuest narrowed to **grades
  I–IV**), [58](todos/closed/2026-09-18-audit-58-status-md-retrieval-budget.md) (`status.md`
  119 KB → 11 KB) and
  [59](todos/closed/2026-09-18-audit-59-deploy-not-in-version-control.md) (this repo builds the sim
  server image; the deployment configuration lives outside it).
- **Hollow** — 01–15 shipped, including hollow-13's LLM rationalizer seam, measured and characterised
  by [hollow-16](todos/closed/2026-09-15-hollow-16-rationalizer-adoption-latency.md). Milestone map:
  [todos/closed/2026-07-17-hollow-00-BUILD-ORDER.md](todos/closed/2026-07-17-hollow-00-BUILD-ORDER.md).
- **MateQuest** — M0–M5 complete and playable; scope settled at **grades I–IV**.
  [todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md).
- **@engine/ui incremental improvements** — items 1 and 3 done; item 2 (grid/tabular layout) closed
  **unbuilt by its own rule** — no panel demands it. The trigger condition is recorded in
  [wiki/engine-ui.md](wiki/engine-ui.md) → *Known gap*.
  [todos/closed/2026-07-22-engine-ui-improvements.md](todos/closed/2026-07-22-engine-ui-improvements.md)

- **WebGL2 migration** (2026-08-18, complete) — collapsed to **one render backend**: deleted Canvas2D,
  deleted WebGPU, moved all four games plus Hollow's 3D to **WebGL2**, because WebGPU is still
  unshipped on Firefox/Linux and both 2D clients hard-forced it into a blank canvas. 13 briefs in 5
  waves, all closed. It also fixed a bug it did not set out to find: Farm's night lighting had never
  rendered, because WebGPU accepted `endFrame`'s `OverlayFn` and silently dropped it. Design of record:
  [todos/closed/2026-08-18-webgl2-00-BUILD-ORDER.md](todos/closed/2026-08-18-webgl2-00-BUILD-ORDER.md) ·
  final state: [todos/closed/2026-08-18-webgl2-BUILD-STATE.md](todos/closed/2026-08-18-webgl2-BUILD-STATE.md) ·
  decision: [wiki/decisions.md](wiki/decisions.md) (Renderer).
- **MateQuest M0–M5** (2026-07-23, complete) —
  [todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md)

## Past specs — one archive (immutable)

**Everything that ever directed work lives in [todos/closed/](todos/closed/).** Until 2026-09-19
there were two archives — `briefs/` (the original scheme, numbered `NN-slug.md`) and `todos/closed/`
(dated `YYYY-MM-DD-slug.md`) — split by nothing but the era they were written in. The 96 files under
`briefs/` were folded in; **`briefs/` no longer exists**. Old numbered names were kept, so
`117-collapsible-hud-panels.md` and `2026-09-18-audit-52-….md` now sit side by side, which is the
convention: *names are stable for the life of the file.*

- **Ready or in progress** → [briefs/todo/](briefs/todo/) since 2026-11-03 (captured ideas in [todos/](todos/)).
  **Everything finished** → [briefs/done/](briefs/done/), and before 2026-11-03 [todos/closed/](todos/closed/).
- **A spec's state is the directory it is in**, not its `status:` line — that is frozen at authoring
  time and routinely still reads `todo`.
- **Supersession is a note in the file**, not a directory. The old scheme had a `superseded/`
  folder; the current one puts a one-line banner at the top saying what replaced it and what
  survived. All twelve previously-superseded briefs already carried such a note, which is why the
  folder could be dropped without losing anything.
- Roughly: engine briefs 02–12 and 17–21, game briefs 01–118, `citadel-apr.md` (Citadel's original
  design-of-record, superseded by the cozy pivot), and every dated spec since 2026-06.

For era-level context read [log.md](log.md).
