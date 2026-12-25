# Corpus Log

Append-only chronological record. Each entry starts with `## [YYYY-MM-DD] <kind> | <title>` so `grep '^## \[' log.md` produces a readable timeline.

**Compaction note (updated 2026-07-02):** older entries are collapsed into dated **era summaries** (2026-06-11/06-12, and now the 2026-06-19 → 2026-06-30 Citadel wave). Only 2026-07-01 onward is kept as full prose. Full text for every trimmed entry is in git history (`git log -p -- corpus/log.md`); each brief's detail lives in [todos/closed/](todos/closed/), closed todos in [todos/closed/](todos/closed/), and durable synthesis in [wiki/](wiki/). Treat the trimmed git prose as **obsolete** — if an old decision resurfaces and can't be justified from current code + the wiki + the brief, re-derive it rather than trusting the archived narrative.

## [2026-10-28] research | Large textures: patches in the engine; Citadel's boot bake is a bug

[Spec](todos/closed/2026-10-27-tiled-textures-for-large-assets-research.md), findings on
[asset-pipeline.md](wiki/asset-pipeline.md), numbers on
[performance-measurements.md](wiki/performance-measurements.md). Farm's static layer is 3840² (56 MB)
and fails under a 2048 limit; Citadel's 192×192 boot bake is 6144×3072 (72 MB) because the window
follows a camera that frames the whole map, so it fails under 4096; Hollow uploads no textures. The
prototype (`90434df`, `staticPatchSize` / Farm `?patches=`) runs Farm under a forced 2048 on four
patches. Recommended: engine patches sized from the device, baked per region and lazily. Tiled maps:
no spec. Three follow-ups proposed: Citadel's boot bake, the engine patched static layer, Citadel's
window onto patches. Full gates skipped on the owner's rule; typecheck and targeted tests passed.

## [2026-10-28] pause | Tiled-textures and portal research stopped part-way

The run was cut to three agents. Both specs stay in `todos/` with a "Paused" section saying what
is done. Tiled textures: the patch prototype is in (`90434df`, behind `staticPatchSize` / Farm's
`?patches=`), the boot inventory and breaking points are measured (Citadel's 192×192 bake is
6144×3072 at boot and fails under a 4096 limit; Farm fails under 2048 and runs on patches), the
write-up, steps 5-6 and the full gates are not done. Portal: only the pattern survey is done
(screenshots in `verify/2026-10-28-portal-research/`).

## [2026-10-28] research | MateQuest stays retained; the IMGUI prototype is behind ?imgui

[Spec](todos/closed/2026-10-27-mathquest-immediate-mode-research.md), findings on
[mathquest-ui.md](wiki/mathquest-ui.md). Retained sync costs ~100 code lines on the combat screen
and 20-25 per card screen, and no shipped bug came from it (both UI defects on record are in the
already-immediate map). A keyed immediate layer over `@engine/ui`'s nodes (133 lines, no engine
change; nodes must persist per key because the dispatcher matches by object identity) rebuilt the
combat screen in 155 tree lines vs 236, with an identical tree, mirror, keyboard play and pixels,
at 6-18× the per-frame refresh and a one-frame click delay. Recommendation: keep retained. The
prototype stays behind `?imgui`; MateQuest gained `?profile`. Proposed follow-up:
[retire the prototype](todos/closed/2026-10-28-mathquest-retire-imgui-prototype.md) (or promote it).

## [2026-10-28] close | The docs site is on Docusaurus

[Spec](todos/closed/2026-10-18-docs-site-on-docusaurus.md), code `b43d881`. Ported with the
`corpus-docs-site` recipe (v0.31.1): Docusaurus 3.10.2, local search, light only, the farm-green
Infima ramp, every dependency pinned. Route parity holds (the 27 Starlight routes plus
`/search/`, [before/after](verify/2026-10-18-docs-site-routes/)); no broken link or anchor; no
`_astro` left. Checked in Chromium under `/game-engine/docs/`: hero, tiles and cards, LayerStack
and the diagram, numbered steps, the ten badges, no toggle, search results. The stale
`citadel-decisions.md` anchor (`…-21-26` → `…-2126`) is fixed; it was broken on GitHub too.
All 8 gates green. **Owner step:** `generator: "docusaurus"` on the `game-engine` `DocsStack` in
`vps-deploy/app.ts` (and `DEFAULT_GENERATOR` can flip, this was the last Starlight site),
then deploy.

## [2026-10-28] close | The lockfile drift was already fixed; npm versions disagree

[Spec](todos/closed/2026-10-09-package-lock-drift-engines-node.md). The missing `engines` blocks
went in with `48cb415` (2026-10-23). With the machine's npm 11.19.1, `npm install` twice on a fresh
clone leaves the tree clean, so there is nothing to commit. npm 11.4.2, which `packageManager`
names, now rewrites the lockfile the other way (38 `libc` arrays dropped, 26 `"peer": true` added);
which version is canonical is an owner question on [open-questions.md](wiki/open-questions.md), along
with the two Hollow sim-core tests that timed out under load on today's gate runs.

## [2026-10-28] close | Citadel: speed keys and Space work whichever root holds focus

[Spec](todos/closed/2026-10-09-citadel-speed-keys-ignored-with-build-bar-focus.md), code `93b00f4`.
Reproduced in Chromium: a click on the build bar never broke the keys; a single Tab did. One Tab
focuses a node in every root's dispatcher, and the Status mirror has no `onFocusNode` bridge, so
the Status toggle stayed focused all session and the sim-key handler, which stood down on HUD or
Status focus, ignored 1/2/4 and Space. The handler no longer reads dispatcher focus, and the capture
handler no longer offers the sim keys to the dispatchers outside the settings modal. Decided:
Space pauses even with a widget focused; Enter activates it (recorded on
[citadel-controls.md](wiki/citadel-controls.md) and in the code). 7 new tests, 3 of them fail on the
old code. Left for later: the missing Status focus bridge in `hud-panels.ts` (Enter can still hit
the stale toggle) and the every-root-at-once Tab. Gates as on the run below.

## [2026-10-28] close | Citadel: Escape and a still right-click leave the build tool

[Spec](todos/closed/2026-10-09-citadel-no-way-back-to-no-mode.md), code `4833917`. Reproduced in
Chromium first: only the build bar's Cancel reached `Mode: None`. Escape is now one handler with a
written precedence (settings modal, build tool, inspect panel, follow-cam; the picker stays
undismissable). The old pair of listeners also closed the inspect panel behind an open settings
modal; that is fixed. A right press that never moves past 4 CSS px leaves the tool; a right-drag
still pans. Leaving mid-drag drops the run, and a right release no longer commits a left drag.
16 new tests in `input.test.ts` (14 fail on the old code). New page
[citadel-controls.md](wiki/citadel-controls.md) holds the bindings and the precedence. Gates: all
green except two Hollow sim-core tests that timed out at load 31 and pass alone.

## [2026-10-09] todos | Three bug specs filed

Found during the README refresh; nothing fixed. [Citadel has no Escape or right-click way back to "no mode"](todos/closed/2026-10-09-citadel-no-way-back-to-no-mode.md); [Citadel speed keys are ignored while the build bar has focus](todos/closed/2026-10-09-citadel-speed-keys-ignored-with-build-bar-focus.md) (cause unconfirmed, reproduce first); [package-lock.json drifts on `npm install`](todos/closed/2026-10-09-package-lock-drift-engines-node.md) (missing `engines` on three workspaces).

## [2026-10-07] cleanup | Farm's June world-design backlog deleted

`games/farm/client/WORLD_DESIGN_TODO.md` (the 2026-06-04 world-design and UX audit, 16 unticked items) is gone; the owner judged it outdated. Nothing in the repo linked to it, and it predates the seed-generated world (briefs 92 and 93) that its map-placement items assumed. Farm stays shipped, in maintenance.

## [2026-10-07] build | Hollow's built ImbatranimOS app is in main, at games/hollow/os-app

ImbatranimOS now installs apps from a GitHub URL into a sandbox (its brief 158), and builds nothing it
installs that way, so the app ships prebuilt: `imbatranim.json` beside `dist/hollow.mjs` and the sim
worker. It started on an orphan branch, `imbatranim-app`. The owner wanted it tested from a stable
main, so the branch is merged as a subtree under `games/hollow/os-app/` (merge `8db15ad`; at the root
its README would have clashed with main's). The branch is deleted locally and was never pushed.
`.gitignore` keeps every `dist/` out except that one. `npm run build:os-app -w @hollow/client` rebuilds
and copies it there without source maps (`scripts/sync-os-app.mjs`); against `8db15ad` it reproduces
the committed files byte for byte. Checked through ImbatranimOS's real installer (local `file:` repo,
ref `main`, subdir `games/hollow/os-app`): it resolves to `8db15ad`, installs, serves all four files
under its token, and uninstalls. Install URL once pushed:
`https://github.com/<owner>/game-engine/tree/main/games/hollow/os-app`. The catalog install
(`marketplace/hollow.json`, built from source at `0d83f70`) is unchanged.

## [2026-10-07] maintenance | Hollow BUILD-STATE tracker deleted

The owner asked for the live tracker `todos/2026-07-17-hollow-BUILD-STATE.md` to go: every Hollow
milestone is built, hollow-17 closed on 2026-10-06, and no Hollow spec is queued. The file is deleted
(git has it). Live pages no longer point at it: index.md (the queue is now empty), routing.md,
wiki/status.md and wiki/hollow-overview.md, which now sends the per-brief record to this log and the
closed `2026-07-17-hollow-*` specs. Links to it in four closed specs and two older log entries are
plain text, the sanctioned link-repair edit to the archive. Lint OK.

## [2026-10-07] close | Hollow installs and runs from ImbatranimOS's marketplace

The owner pushed `main` (`0d83f70`, containing the mount build). ImbatranimOS's
`marketplace/hollow.json` pins it with the spec's descriptor, unchanged. In its dev container the
install took under a minute (`npm ci` 18 s, `build:os` under a second, 1.5 MB served); the 3D town
ran in a window at 45 to 58 fps, and closing then reopening the window released the old WebGL2
context and started a fresh one. That was ImbatranimOS's brief 120 gate. Two cosmetic findings left
on the game side: the label layer draws over the Chronicle and Metrics panels, and the setup
screen's Start button overlaps the founders list in a short window. The spec moved to
`todos/closed/` with an outcome note.

## [2026-10-06] decide | Hollow's leader churn is kept as designed

The owner answered the open question from hollow-17: leaders that turn over every pass or two are the
intended "contestable" leadership. No hysteresis, tenure or smoothing. Recorded in
[decisions.md](wiki/decisions.md); the finding moved to `todos/closed/`.

## [2026-10-06] build | hollow-17: the rationalizer's second site, and the premise it disproved

The owner chose governance with the leader deciding. Before any code, the decision went into
[decisions.md](wiki/decisions.md) → *Hollow — the LLM-rationalizer seam*. Sanctions were measured
out first: all 545 in the four reference seeds were fines, and most violators are sanctioned once.
So the site is the leader's own vote on `shareRate`. The candidates are `low`, `own` (the default)
and `high`, with identity `{communityId, leaderId, stance}`, and only the leader's term in the
weighted sum changes. The seam's maps are now keyed by site, and governance answers by community,
so a new leader claims (and rejects) the old leader's answer. An unclaimed governance answer is
recorded as `rejected: expired`, and the run summary prints a line per site.

**The premise did not survive measurement.** Contrarian, seeds 7/11/23/42 at 1500 ticks: 23 of 139
votes adopted (16.5%) against the social site's 6 of 52 (11.5%). Every stale rejection was a
leadership change; every expiry was a community merged or dissolved in the same tick. A leader
survives only 40–60% of passes. Dropping the live gate gave 16.7%. Seam off and the agreeing stub are
byte-identical to the pre-change output on all four seeds; seeds 11 and 42 diverge under
contrarian. Six new tests, two mutation checks (shared key space; leader dropped from identity),
both caught. The owner chose to ship it; the churn is
[filed as a finding](todos/closed/2026-10-06-hollow-leadership-churn.md).

## [2026-10-06] build | Hollow mounts into a container, and builds as a marketplace module

[The spec](todos/closed/2026-10-06-hollow-os-mount-build.md) is built on the game side, in the commit that adds this entry.
`main.ts`'s body is now `mountHollow(container)` in `mount.ts`, with a teardown that stops the
worker, both frame loops, the key listener and the research store; `os-entry.ts` exports
`mount` / `unmount` and `npm run build:os` emits `dist/os/hollow.mjs` with the worker beside it.
Two things the spec did not foresee:

- **`HollowApp.dispose` never released the GL context.** Fine for a page load, a leak for a window
  reopened in the same page. It does now, and a mutation check in Chrome shows the difference (20
  cycles: every old context lost; without the line, none).
- **`dist-os/` is scanned by five engine guard tests**, which skip `dist` by name; the palette guard
  failed on the bundled EDG32 swatches. The output moved to `dist/os/`.

Inside the desktop the hash is the desktop's, so the OS build reads no run from it and hides Share.
A fresh clone with a private `HOME`/npm cache installs and builds in 33 s; the served directory is
1.6 MB. What is left is the owner's: push, pin the commit in imbatranimOS's `marketplace/hollow.json`
(the descriptor is in the spec) and walk the install. Typecheck and every workspace's tests pass.

## [2026-10-06] spec | Hollow as an ImbatranimOS marketplace app

ImbatranimOS can now install a game from this repo into a desktop window (its brief 120): it clones
a pinned commit, runs the repo's build, and imports one ES module exporting `mount` / `unmount`. No
game here exports that yet. [The new spec](todos/closed/2026-10-06-hollow-os-mount-build.md) is Hollow's
side: move `main.ts` into `mount(container)`, stop writing to `document.body` and reading
`location.hash`, tear everything down in `unmount` (frame loops, the sim worker, the WebGL2
context), and add a `build:os` library build. The standalone page stays as it is. Farm Valley and
Citadel, which also need their sim server run by the desktop, wait for a later spec.

## [2026-09-20] playtest | A second pass, looking at the screen this time — and one of my own findings was wrong

A visual pass over the six built fixes, at 1280×577. Three more specs came out of it
([playtest-07](todos/closed/2026-09-20-playtest-07-locale-toggle-silently-discards-the-run.md),
[playtest-08](todos/closed/2026-09-20-playtest-08-the-font-had-no-glyph-and-said-nothing.md)), and
the most useful thing it produced was a correction to this log.

### The font had no glyph, and said nothing about it

playtest-05 claimed MateQuest's map gave no sign that it pans. **It did.** `drawScrollHints()` has
always drawn a conditional edge arrow. It had just never been *visible*: the hints used `‹`/`›`
(U+2039/U+203A), which the vendored UNSCII does not carry at all, so `glyphRows` substituted the
fallback and they rendered as nothing. Cropping the original playtest screenshot at the exact draw
coordinates settled it — bare terrain, no glyph, for the whole life of the feature.

Scanning for other non-ASCII in drawn strings found two more, in Citadel's road-drag readout: `—`
and `·`, both of which UNSCII *has* and the font had simply not baked, so the live Status line read
`Mode: Road (drag) ? 10 tiles`. And **Farm already knew** — `right-column.ts` carries a comment
warning that non-ASCII "would render as `?`", which is the constraint understood by one author,
written down nowhere, and broken twice since.

Fixed three ways, because the three are different problems: bake the glyphs UNSCII has (`·`, `—`,
`…`); *replace* the ones it doesn't (scroll hints now use `←`/`→`); and make the failure audible —
`glyphRows` now reports an uncovered code point once per glyph, naming it and the fix. That last one
is the durable part, and it belongs at the choke point rather than in a source scan: the same
literals appear in comments, DOM text and test names where any code point is fine, so a scanner
would be all false positives, while the choke point fires exactly when a glyph is really drawn. A
companion test walks `allChars()` through both fonts, catching the `‹` mistake from the other side —
a code point the covered set claims but the tables lack.

### The language toggle throws the run away, and that part is locked

Pressing `L` mid-run resets everything: the a11y mirror went from a cleared node, 17/30 HP and 3 XP
to *"Places cleared: 0"*. That reset is **deliberate** — `i18n.ts` records it as the M5 slice-2
architecture, and the reasoning holds (generators draw operands then format, so `locale` is an input
like `seed`; a live run already holds old-locale text). It was recorded only in a module doc and a
closed brief, so it is now in [decisions.md](wiki/decisions.md) where the next reader will find the
reason instead of filing a bug.

What was genuinely missing is that **the player was never told**. A one-keystroke affordance
destroyed progress silently, in a game for 6–10 year olds. The toggle now reads
`RO | EN (repornește rulajul)` while a run is in progress, and stays plain when there is nothing to
lose — a warning with no stakes is noise that teaches players to ignore the one that matters.

### The regression the tests could not see

Wiring that warning needed the legend to reserve space for it, and the first attempt did that by
*drawing* the toggle before the legend. The legend paints an opaque strip across the bottom, so it
covered the toggle and the indicator vanished outright. **The 14 map-screen tests passed before and
after** — they assert the predicate and that `render()` does not throw, never what lands on screen.
Only the screenshot showed it. Split into a pure `localeToggleLeftEdge()` measurement and a draw
that happens after the background.

Worth keeping as the lesson of this pass: the unit tests I added earlier in the day are good at
*geometry* (`assertFitsViewport` has teeth, proved by reverting a layout) and blind to *paint order*
and *glyph coverage*. Those two need eyes, or a reporter at the choke point.

### Also checked, and fine

MateQuest's **choice** problems in the new two-column layout — the variant I had changed but never
actually looked at — read well, and the tile rings are now visibly distinct (pink / gold / green
where slot 0 used to be invisible). EN locale renders throughout, including the new strings. Citadel's
two-row HUD holds with `Pause`/`1x`/`2x`/`4x` visible and clear of the minimap; a road drag placed a
14-tile route around the river.

## [2026-09-20] build | The six playtest specs built out — and the two that mattered were one bug wearing two hats

All of [playtest-01..06](todos/closed/) built, verified in a browser, and closed. `npm run gates`
passes **8/8**. The interesting part is not the six landings; it is what the work said that the specs
did not.

### One cause, two games, and the assertion nobody had written

playtest-01 (MateQuest's submit + lifelines below the canvas) and playtest-02 (Citadel's `Pause`/speed
past the right edge) were filed as separate bugs in separate games on separate axes. They are the
same mistake: **an in-canvas root laid out with no viewport bound**, overflowing, stranding whatever
sits at the far end. `computeLayout`'s `opts` say what box to *arrange into*; they do not clamp a
subtree that measures bigger, and the surplus is drawn off-canvas where no pointer can reach it.

Every HUD test in the repo was green through both, because they all assert the retained **tree** —
which buttons exist, their labels, their states — and **none asked where the tree landed**. So the
fix is one shared assertion:
[`assertFitsViewport`](../engine/ui/src/layout/fits-viewport.ts) in `@engine/ui`, called by each
game's own tests at a **written-down floor**: `MIN_VIEWPORT = 1280×640`, decided here and recorded in
[decisions.md](wiki/decisions.md) → *Minimum supported viewport*. That number did not exist before
today, which is the reason there was nothing to test against.

**The guard was checked for teeth, not just for green:** restoring MateQuest's old column layout made
3 tests fail and named every off-screen button with its rect. Worth noting one thing the check taught
us — `assertFitsViewport` defaults to *interactive* nodes, and with Citadel's single-row HUD it still
passed, because the goods chips that spilled are labels and icons. Hence `includeContent`, which
Citadel's and Farm's tests now use. A viewport guard that only watches buttons would have missed half
of what the playtest saw.

### What the work contradicted

- **MateQuest needed no keypad redesign.** playtest-01 proposed shortening the keypad (a row saves
  ~52px against a 124px gap, so it was never going to be enough on its own). Turning the problem
  panel from a tall column into a **two-column row** — question left, input right — took the command
  box 548px → 396px and left headroom, with the keypad untouched. The stack was the bug, not the
  keypad.
- **Citadel needed no new UI root.** playtest-02 proposed a separate bottom-right controls root, for
  Farm parity. Two rows inside the existing panel (`[readout, controls]` over `[goods]`) gets the
  same outcome with one root, one a11y mirror, and no new plumbing. The simpler shape won.
- **playtest-03's fallback was worse than "unhelpful": it was unreachable-by-design.** The
  single-digit branch now names the gap, but adding the bounds pre-filter for playtest-06 proved the
  related thing about world-gen — see below.
- **playtest-06 was three tests, then four.** Hollow's 2-seed family sim surfaced on the next full
  run. All were **timeouts against vitest's 5s default**, not failures; no workspace sets
  `testTimeout`. The adjacency test got an exact bounds pre-filter (**5207ms → ~1100ms**) and the
  other three got *declared* 20s budgets with a comment naming what makes them slow — per that
  spec's own rule against raising a global default, which would hide a test that is slow *because
  something regressed*.

### The measurement that overturned a test's premise

Adding the bounds pre-filter to `walkable-grid.test.ts` immediately tripped a vacuity guard: **the
filter skipped every pair.** No two regions in the default world are even bounds-adjacent — the
generator places each island ≥`GAP`(2) from its BSP leaf walls — so the tile×tile scan it had been
running, 2 628 pair scans costing ~5 seconds, **could never have failed**. And the bounds-level
invariant it implies is already asserted across 30 seeds in
`generate-world.property.test.ts`. The test now asserts the cheap exact invariant on every pair and
keeps the tile scan as a live net for the day placement tightens; it was proved still able to fail by
perturbing a region's bounds.

### A gap in the shared toolkit, found by a one-line polish item

The map pan hint ("← → mută harta") rendered **half-blank**: `@engine/ui`'s bitmap font baked `←`
(U+2190) and not `→` (U+2192) — an asymmetry that reads as an oversight, since a right arrow is the
next most obviously useful UI glyph. U+2192 was in the vendored UNSCII all along
(`02192:00080CFEFE0C0800`); it is now in `EXTRA_CODEPOINTS` and baked. The generator is deterministic
and sorted, so the regeneration is **one added line per glyph table**. Farm and Citadel get the glyph
too.

### Corrected: Farm IS drivable in this sandbox

The 2026-09-19 sweep entry below says Farm's client "cannot complete startup here — its Vite→`:8787`
WebSocket proxy resets". **That is wrong, and the proxy was never the problem.** What fails is
synthetic `MouseEvent`s on *in-canvas widgets*; the canvas `Start` button is one, which made a
working client look broken. Farm's seed field is a real DOM `<input>` with its own `keydown`
handler, so focus + `Enter` starts a run — it ran to tick 1760 / 1082 entities. The full route table
(and the fact that **the a11y mirror is the headless driver** for in-canvas UI, and that it carries
prompts in `aria-label` so `textContent` alone makes a sound mirror look broken) is now in
[architecture.md](wiki/architecture.md) → *Driving the clients headlessly*, where the next person
will find it before re-deriving it.

### Verified by playing, not only by testing

Each fix was confirmed in a real browser at 1280×577 — the window the bugs were found in: MateQuest's
full problem UI on screen with `H` spending a hint charge and the teach card printing "Ratat!" once;
Citadel's `Space` flipping the label to `Resume` from the authoritative snapshot and `4` resuming at
4x; Farm's home screen reading "20 BDI rivals" with an intact controls line; Hollow's `Start` staying
visible when a gene panel expands. `npm run test` also passed **three consecutive uncached full
runs**, which is the state playtest-06 existed to restore.

## [2026-09-20] playtest | All four games played in a browser — four defects, and two premises the play corrected

First end-to-end **browser playtest** of all four games (not a smoke, not a unit test: play the game
and watch it). Viewport **1280×577**, Chrome, software rendering. Five specs filed:
[playtest-01](todos/closed/2026-09-20-playtest-01-mathquest-keypad-below-the-fold.md) ..
[playtest-05](todos/closed/2026-09-20-playtest-05-ui-polish-notes.md).

### The defects

- **MateQuest's typed-answer panel overflows the viewport.** `Trimite` bottoms at y=**622** and the
  lifeline bar at y=**712**, and those positions **do not move until the viewport exceeds ~768px** —
  the subtree is taller than the box and simply spills below the canvas. At 577px the player cannot
  submit, type `0`, backspace, or use any lifeline with the mouse. Keyboard digits+`Enter` still work,
  but **no lifeline has a keyboard binding at all**, so they are reachable only by tabbing to an
  invisible button. `choice` problems fit fine — it is specifically the 4-row keypad.
- **Citadel's resource HUD is 1500px wide.** `Pause`/`1x`/`2x`/`4x` sit at x=1335–1496, entirely
  off a 1280px screen, with no pause/speed keybinding as a fallback. The goods strip also spills
  outside its own panel background and overruns the top-right minimap — the one panel that breaks the
  non-overlap rule `render-loop.ts` states in a comment.
- **Same root cause, two games, two axes:** an in-canvas root laid out with **no viewport bounds**
  (`computeLayout(root, 8, 8)` / `computeLayout(root, 24, 24, …)`), overflowing, stranding whatever
  sits at the far end. **No test in the repo asserts that a laid-out in-canvas root fits the screen
  it is drawn on** — the HUD tests assert the retained tree and never ask where it lands, which is
  exactly why both survived. playtest-02 proposes one shared `assertFitsViewport` helper plus a
  written-down minimum supported viewport, which does not exist as a number anywhere yet.
- **MateQuest teaches a first-grader nothing about 9 vs 6.** `comparisonTeach` falls through to
  *"compară cifrele de la stânga la dreapta"* whenever both operands have the same digit count. At
  grade 1 (operands 1–10) that is **~72% of comparison problems**, all single-digit, where a
  multi-digit place-value rule is vacuous. The rung with the youngest children gets the worst
  explanation. The other three teach helpers (bridge-to-ten, borrow-to-ten, partial products) are
  genuinely good — comparison is the outlier.
- **Farm's home screen still says "four BDI rivals"** — the field is 21 (20 AI + Pip). The 2026-09-19
  docs pass fixed exactly this drift in `README.md` and `docs/`, and never looked at strings compiled
  into the client. **Player-facing copy is a documentation surface too, and nothing routes to it.**
  The same label is also clipped mid-word at 1280px (`@engine/ui` labels do not wrap).

### Two premises the play corrected

**Farm's client DOES start in this sandbox.** The 2026-09-19 sweep entry says it "cannot complete
startup — its Vite→`:8787` WebSocket proxy resets". It connected first try and ran to tick 1760 /
1082 entities, with day/night wash, hotbar and playback controls live. The proxy was never the
problem: **the canvas `Start` button was.** Synthetic pointer events do not drive in-canvas widgets
here, but the seed field is a real DOM `<input>` with its own `keydown` handler, so
`input.focus()` + `Enter` starts the run. That makes Farm drivable headlessly here — the technique
that was missing when sweep-05 had to measure draw groups without a browser.

**Four things that looked like bugs were not**, and are recorded in playtest-05 so they are not
re-filed: a "stray artifact" by MateQuest's HP panel (a cloud correctly occluded by the panel); the
combat a11y mirror "missing" the problem text (it is in `aria-label`s, which `textContent` does not
show — the mirror is sound and its buttons drive the game); Citadel's grey Stone/Tools chips
(deliberate per-material colours); and Hollow's chronicle repeating one line five times (a transient
Y1 cluster — varied by Y5).

### What played well, stated plainly

MateQuest's loop is genuinely good: a wrong answer fizzled, cost 5 HP, produced a teach card, and
**the same problem re-queued two turns later** — the spaced repetition works as designed. Hollow's
famine shock was the standout: population 40→37, 5 starvation deaths, the dashboard charts showed the
spike, and the chronicle turned to *"shares food with community #1"* — the cooperative response the
instrument exists to observe. Citadel placement is solid (house → 4 wood → popCap 6→12 → an immigrant
within a day). **Hollow produced no defects at all.**

## [2026-09-19] maintenance | The reader-facing docs were a year behind the corpus — README and the Starlight site refreshed

The corpus has been kept current through the audit and sweep waves. **The two surfaces a human
actually arrives at had not been**, and the gap had grown to the point where the repo's front door
described a different project.

### What the README claimed

It was written as a **single-game Farm Valley README** (last substantive edit 2026-08-18) and still
said so: Citadel appeared as "a second game", Hollow and MateQuest did not appear at all. Also wrong,
each traceable to a decision the corpus already records:

- **"Node 20+"** — `engines` pins `>=24`, and [status.md](wiki/status.md) had already named this line
  as the drift when the pin was settled. The README was the last copy still saying it.
- **"fails CI on any off-palette color literal"** — there is no hosted CI since 2026-09-19. The guard
  is real; the enforcement mechanism named was not. Now points at `npm run gates`.
- **one palette** — the guard has been per-scope by path since 2026-07-13 (EDG32 / Apollo-46 /
  Resurrect-64).
- **`worker/sim-client/`** — that path is `net/sim-client/` since the client/server split.
- **four farmers in a four-row table** — the field has been 21 (5 named + 16 procedural) since the
  radial reorg.

Rewritten as a four-game monorepo README: the game table with its transport and port per game, the
enforced layering rule, the per-game palettes, the gates, and pointers into `corpus/` and `docs/`.

### What the docs site claimed

`docs/` had never been told about the fourth game. `index.mdx` said "Two-and-a-bit games" and
"**3** games, one engine"; the sidebar had no MateQuest entry; `LayerStack.astro` listed three
`sim-core`s and closed with "the two games never import each other".

The **WebGPU** references were the worse half, because they survived the backend's deletion:
Citadel's page carried a `WebGPU-only` badge, and Hollow's build state listed "M2–M4 ⬜ — true-3D
WebGPU rendering" as *unbuilt* — describing work that shipped, on a backend that no longer exists.

Fixed: a new `games/mathquest.mdx`; Hollow's page rewritten to M1–M5 shipped with the WebGL2 port and
hollow-16's measured **~12% adoption** in place of "0 LLM calls in v1"; Citadel's rendering section
corrected (the mesh rasterizer is an **asset pipeline** — meshes rasterize into the boot-built atlas,
so the GPU still only draws quads); architecture's "dual-backend renderer" → WebGL2, three games →
four, and the transport card now names all three Worker games. Verified by building the site:
27 pages, clean.

### One corpus page was stale too

[hollow-overview.md](wiki/hollow-overview.md) still opened with "Built on branch **`hollow`** (local,
unpushed)… Milestone **M1 is complete**". Hollow has been on `main` since the WebGL2 port and is
M1–M5. Corrected in place.

**The pattern worth keeping:** a doc refresh should start by diffing the *reader-facing* surfaces
against the corpus, not the corpus against the code. The corpus is maintained per-brief and stays
honest; README and the site are maintained by whoever remembers, and nothing routes to them — so the
drift accumulates exactly there, and it accumulates as claims about deleted technology.

## [2026-09-19] build | The sweep queue built out — nine specs, and three of them corrected their own premise

`sweep-01`..`sweep-09` all built and closed, from the two read-only sweeps earlier the same day.
Dispatched in three waves grouped by file overlap, each spec verified by the controller rather than
on its executor's word. The interesting part is not the nine landings; it is the three places where
doing the work contradicted the spec that ordered it.

### What the measurements overturned

**sweep-05 blamed the wrong layer.** Its spec proved the mechanism statically — `compareSprite` is
`(layer, sortY)` and ignores `atlasId`, `LAYER.ACTOR === LAYER.BUILDING === 50`, four atlas sheets
draw there — and filed itself as *unmeasured* with the fix gated on a number. Measured: 419 sprites,
4 atlases, **49 draw groups, 12.3× the floor**. But **seven of eight layers coalesce perfectly into
one group each**, and layer **40** — scattered world dressing mixing the `props` and `buildings`
sheets and sorting by Y — produces **40 of the 49**. Layer 50 contributes 6. The mechanism was right
and the layer was wrong, which re-ranks the fix: texture arrays across the whole sprite path is a
large change aimed at a problem living in one layer with two sheets. Numbers in
[performance-measurements.md](wiki/performance-measurements.md).

**The measurement method had to change too.** The plan was a browser reading. Farm's client cannot
complete startup in this sandbox — its Vite→`:8787` WebSocket proxy resets — so `draw.groups` was
measured **headlessly** instead, which turned out to be the better instrument for that number: a
group count is a pure CPU function of the sprite queue, so a software-rendering sandbox cannot
distort it, and it is seed-pinned and reproducible.
[`probe-draw-groups.ts`](../tools/run-sim/src/probes/probe-draw-groups.ts).

**sweep-07's central claim was provable rather than arguable.** `esnext` vs `es2022`: rebuilding Farm
under each produced **byte-identical output, down to matching content-hash filenames**. Nothing in
the tree needs newer-than-ES2022 syntax.

### Verified in a real browser, after the first route failed

Farm could not be driven, but **Citadel runs its sim in a Worker with no WebSocket**, so it boots.
That gave two results the unit tests could not:

- **sweep-04's whole risk, visually closed.** Citadel's complete HUD — top bar, Status panel, ruleset
  modal, 20+ build-bar icon buttons, minimap, debug overlay — renders correctly through the **new GPU
  UI path**, with crisp pixel-art glyphs and on-palette colour.
- **sweep-03's three acceptance gestures, using a state signal rather than pixels.** Pixel-diffing the
  button row was the planned method and was the wrong one here (the build bar is translucent over an
  animating world). The status line's `Mode:` field is the better signal: press+release **inside** →
  `None` → `Place house` (activates); press + window **blur** → stayed `None`; press + release
  **outside the canvas** → stayed `Place house`, not `Place farm` (no activation). Nothing left
  rendering as pressed.

**What is still not verified, stated plainly:** synthetic `MouseEvent`s do not drive the in-canvas UI
reliably here — the same reason Farm's Start button never fired — so this is behaviour-level evidence,
not the pixel-identity A/B sweep-04's acceptance asks for. And no before/after `?profile` ms pair
exists: Farm is the only client wired for it and it will not start in this sandbox. `lastUiFlush`
keeps its shape so that comparison stays valid whenever it is run on real hardware. sweep-04's
residual risk is narrow and named in its commit: a display ratio strictly between 1 and 2, where
Canvas2D's antialiased outer boundary on a fractional destination rect could differ from GL resolving
coverage at pixel centres.

### Corrections made to delivered work, not just accepted

- **sweep-07's guard regex read the wrong field.** It matched the first quoted `target:` in each Vite
  config, which in Farm's and Citadel's is the dev proxy's upstream URL — harmless only because both
  write it as an env expression. Scoped to the `build: { … }` block and proven to ignore a decoy proxy
  `target: "esnext"` while still failing on real drift.
- **sweep-09 proved its key round-trip with a throwaway script.** The spec's acceptance asked for it,
  and a one-off proves it once. Rebuilt as two committed guards, split across packages because
  `@engine/ui` is browser-scoped and carries no Node types: the behavioural half there, the key-drift
  pin in `@engine/core`. Both demonstrated red.
- **sweep-06's new pointer test restated `Math.min(dpr, 2)`** — one more copy of the literal that spec
  exists to remove. Repointed at `effectiveDpr()`, safe because `dpr.test.ts` pins the clamp
  independently against both the constant and the literal.

### One process failure, which was mine

sweep-07 was given the `engines` field of `engine/ui/package.json` and sweep-09 the `exports` map of
**the same file**. Staging by path took both, so sweep-09's exports entry is committed under
sweep-07's message, and commit `91969cf` is not independently checkout-able — it references
`./src/state/` before that directory exists. History was left alone (another agent was mid-edit;
rewriting a shared tree to fix an attribution is not worth the risk) and the split is recorded in
sweep-09's commit. **With several agents on one working tree, ownership has to be per-file, not
per-path.**

### Lenses that stayed clean

The four hypotheses that died during the sweeps (unbounded relationship graph, `localStorage` in a
sim-core, per-sprite allocation in the render hot path, missing focus-loss key reset in three games)
were not revisited and none resurfaced. Two of those had died because the "evidence" was a comment —
which is now a third data point for the same rule: on this repo a symbol grep has a high
false-positive rate **by design**, because the conventions are documented at the sites they constrain.

## [2026-09-19] audit | A fourth sweep — structure, performance, compatibility: six specs, and four hypotheses that died

Run after the third sweep (below) closed, deliberately on **three lenses it had not used**: code
structure, performance, and compatibility. Read-only; nothing was implemented. Six specs filed as
[sweep-04](todos/closed/2026-09-19-sweep-04-ui-quads-still-cpu-rasterized.md) …
[sweep-09](todos/closed/2026-09-19-sweep-09-layering-rule-read-as-licence-to-duplicate.md).

### The two that matter most are both in the render path

**[sweep-04] The UI never left the CPU.** Every glyph, icon mask and panel quad is rasterized by
`drawUIQuad` — one Canvas2D `drawImage` per quad — onto the stacked `Overlay2D` canvas, at a measured
mean of **7,272 quads/frame** for **3.49 ms**, ~29% of a `frame` whose **p95 is 17.10 ms against a
16.6 ms budget**. Four files away sits `SpriteBatch`: instanced, one `drawArraysInstanced` for
thousands of quads, **with a per-instance tint attribute** — the exact thing brief 118's CPU tint cache
was built to emulate. Checked before filing: the WebGL2 migration ported `Overlay2D` forward as a
like-for-like port (webgl2-05) and there is **no `decisions.md` entry** putting the UI on Canvas2D, and
brief 118's non-goal is the per-glyph *emission API*, which this does not touch. Both checks are written
into the spec so the next reader does not redo them.

**[sweep-05] Draw groups fragment by construction, and nothing counts them.** `compareSprite` is
`(layer, sortY)` — `atlasId` is not a key. `LAYER.ACTOR` and `LAYER.BUILDING` are **the same number
(50)**, and `FRAME_PREFIX_TO_ATLAS` sends `characters`/`buildings`/`crops`/`props` all onto that layer,
so the atlas alternates down the Y axis and the coalescing loop — which only merges *consecutive* runs —
splits accordingly. Each group then costs **43 GL calls**, 27 of them from `_setupInstanceAttribs`,
which exists only because WebGL2 has no `firstInstance`. Only **2 of the 43** differ between groups.

**Filed as unmeasured, on purpose.** There is no draw-group counter — the profiler has `ui.quads` and
nothing for `_groupLen` — so the mechanism is provable statically and the magnitude is not knowable
today. Chunk 1 of that spec is the instrument; the fix is gated on the number, and
`groups/sprites ≈ 1/6` closes it as *measured, not a problem*. The real fix if it is bad is a
`TEXTURE_2D_ARRAY` (one group, no attribute re-point), **not** sorting by atlas — `(layer, sortY)` *is*
the painter's algorithm.

### The compatibility lens was the most productive, because nobody had used it

- **[sweep-07] `build.target: "esnext"` in all four clients, `tsconfig` says ES2022.** Zero prior
  mentions of `esnext` / `build.target` / `browserslist` anywhere in the corpus — wiki or any of the 345
  closed specs. Audited what could justify it: **no top-level await, no decorators, no `using`
  declarations**; the newest syntax in the tree is `.at()` and `??=`, both ES2022 or older. So it buys
  nothing, it *drifts* with every esbuild upgrade, and a parse failure is a blank page — the precise
  failure mode `decisions.md` → Renderer chose WebGL2 to avoid, citing its ~98% reach. The renderer was
  picked for reach and the bundle hands it back. Rides along: `engines` is on the **root** manifest only,
  absent from all three *published* packages.
- **[sweep-08] `crypto.randomUUID()` on Farm's boot path.** Secure-context-only, called inside
  `client.init(…)`, so over plain HTTP to a LAN IP the client throws before its first frame. What makes
  it a *missed site* rather than a missing habit: the `navigator.clipboard` call **44 lines above it in
  the same file** is properly guarded, and Hollow's equivalent is in a try/catch. Same API class, two
  handled, one not — and the unhandled one is the only one on a critical path.
- **[sweep-06] The DPR cap.** `MAX_DPR = 2` is private to `gl-context.ts`, and the same clamp is
  re-derived in **seven** production sites (six as a bare literal `2`) plus four prose restatements.
  **Hollow's three 3D sites omit the clamp**, so the one game with depth-tested per-fragment shading
  renders 2.25× the fragments the 2D path caps at on a DPR-3 display. And `GlContext.resize` takes CSS
  pixels *and clamps*, while `SceneRenderer3D.resize` takes device pixels *and does not* — two
  same-signature methods in one engine with opposite contracts.

### Four hypotheses that died on contact with the code

Recorded so the next sweep does not re-run them.

1. **"The relationship graph grows unbounded while population is bounded."** Plausible: Hollow bounds
   live population but `accrueGroup` pairs everyone on the hearth tile every gather tick. **Refuted
   twice.** `TRUST_CLEANUP_EPSILON` prunes near-neutral entries, so a dead peer's edge decays and is
   deleted; and a measured 1500-tick run (seed `0x1a1100`, 1.7 s wall) holds population at **24 → 37**
   with 238 births, so the O(k²) pairing peaks around 666 pairs. Not worth promoting.
2. **"`localStorage` is reached from inside a sim-core."** MateQuest's `sim-core` has 31 `localStorage`
   matches and its sim runs in a Worker, where the API does not exist. **All 31 are comments** — several
   of them `mastery.ts`'s and `main.ts`'s explanations of why the main thread owns persistence and the
   worker must never touch it. Zero real calls in any of the four sim-cores. Good architecture, caught
   by reading it instead of grepping for a symbol.
3. **"The render hot path allocates per sprite."** `SpriteBatch.add` takes a 16-field object, so 7,000
   quads/frame looked like 7,000 short-lived objects. **Refuted:** `_packSprite` writes into a single
   reused `this._inst`, and `_groups` records are pooled too. The renderer is already careful here; the
   cost is GL calls, not GC.
4. **"Three games hand-roll keyboard input without the engine's focus-loss reset."** True that
   `@engine/core`'s `Keyboard` (layout-independent `event.code`, plus `blur`/`pagehide`/
   `visibilitychange` held-key release — added because *"Farm drove Pip into the map edge this way"*) is
   **Farm-only**. But **no game outside Farm drives continuous input from a held key** — Citadel,
   Hollow and MateQuest use discrete `keydown` handlers only — so the bug class cannot bite them. The
   residual is `e.key` being layout-dependent, and MateQuest's digit answer-select is unaffected because
   Romanian layouts are QWERTY-based with diacritics on the punctuation keys. Not filed.

### Lenses that came back clean

- **Cross-game duplication at the export level:** **no** exported name is shared by three or more of the
  four games; 18 are shared by exactly two. The Apollo trio belongs to sweep-02, `screenToWorld` is
  already recorded there as not worth promoting, and the rest (`bootstrapSim`, `WORLD_WIDTH`,
  `getSnapshot`, `isWalkable`, `personalityRegistry`) are same-name-different-thing — the collision
  hazard `code-graph.md` documents. Only `createPanelPrefs` and `createInspectPanel` were real;
  **[sweep-09]** takes the first.
- **WebGL2 context loss:** handled properly in `gl-context.ts` (cancelable event, `preventDefault`,
  restore rebuild) and **inherited** by the 3D path, which reuses `createGlContext` rather than rolling a
  second one.
- **Browser-storage hardening:** every one of the ~10 access sites across four games is try/catch-wrapped
  and degrades. The finding is four *copies* of the idiom, not an unguarded one.
- **Secure-context API surface beyond sweep-08:** no `crypto.subtle`, `navigator.storage`,
  `navigator.locks`, file-system pickers, or real `SharedArrayBuffer` use.
- **`wealthSeries` growing unbounded** — a live claim in `performance-measurements.md` — is **fixed
  since**: capped by `MAX_WEALTH_ROWS` and rebuilt only when the row count changes. The page's prose is
  stale, not the code.
- **The tick pump** is already converged on `createTickPump` (audit-26), which is the precedent
  sweep-09's proposed rule cites.

### The method note worth keeping

**Two of the four dead hypotheses died because the "evidence" was a comment.** Grepping `localStorage`
in a sim-core and `Math.random` in sim code both return hits that are the codebase *asserting the rule*,
which is exactly what the third sweep found for determinism. On this repo a symbol grep has a high
false-positive rate by design, because the conventions are documented at the sites they constrain. Read
the hit before counting it.

## [2026-09-19] audit | A third sweep — one real bug, three specs, and a lot of clean lenses

Run inline after the `audit-38..63` queue closed, so the easy findings were already gone. **What came
back clean is most of the result**, and worth recording so the next sweep does not re-run it:

- **Determinism in sim code** — every `Math.random` / `Date.now` / `performance.now` / `new Date(` hit
  across all four `sim-core` packages and `engine/core/src/{sim,ecs,runtime}` is a **comment asserting
  the rule**, not a violation. Zero real hits.
- **Debt markers** — zero `TODO`/`FIXME`/`HACK`/`XXX` in any source file.
- **Swallowed errors** — zero empty `catch` blocks.
- **Type escapes** — no `@ts-ignore`; every `eslint-disable` carries a justifying `--` comment.
- **Locked conventions** — no `.js` import suffixes anywhere, no `^`/`~` version ranges in any
  `package.json`. Both rules are currently *obeyed*.
- **Test coverage** — every workspace declares `test` except `@tool/world-preview`, which CLAUDE.md
  already records as a deliberate choice.

### The one real bug: MateQuest's buttons stayed stuck pressed

[audit-48](todos/closed/2026-09-18-audit-48-ui-press-wedge.md) fixed the
released-off-canvas gesture in Farm and Citadel. **MateQuest never got it** — and the reason it kept
recurring is that `@engine/ui` had no primitive for it: `pointerUp` was the *only* thing that cleared
the dispatcher's `active` node, so a press released outside the canvas left the widget rendering as
pressed for the rest of the session.

Fixed by adding `dispatcher.cancelPointer()` and wiring MateQuest to it. **Demonstrated red at two
levels before writing the fix**, and the browser half is the part worth copying: a three-frame pixel
A/B on the live game, cropped to the button row, after first proving the scene is static at rest so
byte-comparison means something.

| | button row |
|---|---|
| press | **1254 px** differ from rest |
| **without** the fix, after an outside release | pixel-identical to the **pressed** frame — stuck |
| **with** the fix, after an outside release | pixel-identical to the **rest** frame |

The "without" row was produced by disabling *only* the two new listeners and letting HMR reload. That
makes it a **counterfactual rather than a correlation** — it proves the wiring is what changed the
behaviour, which a green-only screenshot never does.

**The finding underneath the finding: four games, four different answers to one problem.** Hollow was
never vulnerable because [`camera-input.ts`](../games/hollow/client/src/render3d/camera-input.ts) uses
`setPointerCapture` — the browser routes the release back to the canvas wherever it lands. That is the
correct and cheapest fix, and the other three each reinvented something worse. Written up in
[wiki/engine-ui.md](wiki/engine-ui.md) with the guidance to prefer pointer capture for new paths.

### Three specs filed rather than fixed

- **[sweep-01](todos/closed/2026-09-19-sweep-01-determinism-has-no-guard.md)** — *"Determinism is
  load-bearing"* is the repo's most important invariant, and the **only** tests that enforce it read
  two files in Citadel's *client render* layer. No guard covers any `sim-core`. The rule is currently
  held up by comments and reviewer memory. Zero violations today — which is exactly why the guard has
  to go in now, while it passes. Two smaller siblings ride along: the `.js`-suffix and version-pinning
  rules also have no enforcement, and `npm install` writes a caret by default.
- **[sweep-02](todos/closed/2026-09-19-sweep-02-apollo-palette-five-copies.md)** — Apollo-46 is
  hand-maintained in **five** copies, and `nearestApollo` is **character-for-character identical**
  between Citadel and Hollow. Each pair is self-pinned, so nothing would catch the two games drifting
  apart. Filed honestly as **debt, not a live bug**.
- **[sweep-03](todos/closed/2026-09-19-sweep-03-converge-pointer-gesture-handling.md)** — converge Farm and
  Citadel onto `cancelPointer()`. **Deliberately not done during the sweep that found it**: both
  work today, and live gesture code whose bugs are subtle and intermittent is the exact profile of
  change that should not ride along at the end of an unrelated pass.

### Two things I got wrong, and how the method caught them

**A hypothesis died on contact with data.** I predicted the palette duplication would show up as
`candidateOptionKey`-style over-strict identity — that `steal`'s `{targetId, good, amount}` payload
would make options go stale on quantity drift. Instrumenting every rejection showed the *target* was
gone in 43 of 43 cases; the amount never mattered. The proposed fix would have fixed **zero** cases.
*(That instrumentation belongs to hollow-16 above, but the lesson is the same one this sweep kept
re-learning: measure the mechanism, do not reason about it.)*

**A "duplication" that isn't.** `screenToWorld` appears in Farm and Citadel and *is* the same
inverse-camera formula — but the signatures genuinely differ (canvas element + CSS px vs explicit
dimensions + device px), Citadel's continues into iso-specific `isoToTile`, and it is eight lines of
arithmetic that rarely changes. Recorded inside sweep-02 as **explicitly not worth promoting**, with
the reasoning, so the next sweep does not re-derive it and reach a different conclusion.

## [2026-09-19] change | Two spec archives became one — `briefs/` folded into `todos/closed/`

**Why there were two:** `briefs/{engine,game}/{done,superseded}/` was the original scheme (numbered
`NN-slug.md`); `todos/` + `todos/closed/` replaced it in 2026-07 (dated `YYYY-MM-DD-slug.md`).
`briefs/` was frozen rather than migrated, and `corpus/CLAUDE.md` documented the split honestly as
*"two archives, one reason"*. But the reason was **era, not kind** — both directories held exactly
the same thing: an immutable spec that directed past work. The glossary had already collapsed the
vocabulary (new work is a *spec*, not a *brief*); only the directories hadn't.

**96 files moved; `briefs/` is gone.** `todos/closed/` now holds 345 specs — engine 02–12 and 17–21,
game 01–118, `citadel-apr.md`, and every dated spec since 2026-06. Names were **not** changed, per the
standing rule that names are stable for the life of the file, so `117-collapsible-hud-panels.md` sits
beside `2026-09-18-audit-52-….md`. One deliberate exception: `briefs/engine/superseded/webgpu/TOMBSTONE.md`
→ `2026-06-13-webgpu-wave-plan-TOMBSTONE.md`, because its old name only meant anything *because of the
directory it was in*, and flattened it would have been context-free.

**The thing that had to be checked first: `superseded/` was a directory carrying state.** The current
scheme has no such folder — supersession is a note at the top of the file. So folding the tree in would
have destroyed information if those files did not already say why they were superseded. **Eleven of the
twelve already did**, each with an explicit banner (*"⛔ SUPERSEDED 2026-07-10 … decision #21 deprecated
multiplayer"*). The twelfth, `01-tilemap.md`, did not — and the reason had been recorded only in a
`status.md` table that [audit-58](todos/closed/2026-09-18-audit-58-status-md-retrieval-budget.md)
removed four commits earlier. Recovered it from git (`git show ec16f62^`) rather than writing a
plausible-sounding one, and wrote it into the file. All twelve now self-declare.

**Links: 136 occurrences, rewritten mechanically, verified by lint.** Two passes, because two different
things break. Inbound links from `wiki/`, `log.md` and `index.md` needed the path swapped. Links
*inside* the moved files needed their **depth** changed, and in three different directions at once —
`briefs/game/done/` was three levels under `corpus/` and `todos/closed/` is two (one fewer `../`),
`briefs/engine/superseded/webgpu/` was four (two fewer), and `briefs/citadel-apr.md` was one (one
*more*). Rather than pattern-match, the fixer resolved every link against the file's **original**
directory, followed it through the move map if it pointed at another moved file, and re-derived it with
`os.path.relpath` from the new location. 0 broken live links, 0 broken archive links.

**Nine directory links** — ones pointing at `briefs/` or `briefs/game/` themselves rather than at a file — could not be swapped mechanically — they
were prose making a claim about structure, so each was rewritten: `index.md`'s archive section,
`CLAUDE.md`'s tree and three-layers model, `routing.md`'s skill-contract deviation table,
`glossary.md`'s *Brief* entry (now "an era, not a location"), `status.md`, `system-ordering.md`,
`citadel-overview.md` and `citadel-decisions.md`.

**What this buys.** One directory to list, one convention to remember, and `CLAUDE.md`'s instruction
stops being *"never read `briefs/` or `todos/` wholesale — list the directory"* (which required knowing
there were two) and becomes one directory whose name says what it is. It also removes a standing trap:
the skills' contract points at `corpus/briefs/todo/`, and `routing.md` now says plainly that the path
does not exist rather than that it is a closed archive.

**What it costs, stated honestly.** `done/` vs `superseded/` used to be visible in a directory listing;
now it takes opening the file, or grepping the first lines. That is the trade the current scheme had
already made for dated specs, and the mitigation is the same one it relies on — the note is in the file.
Twelve files were checked one by one rather than assumed.

## [2026-09-19] change | The queue is down to two entries, and three of the four closures were "not built, on purpose"

`todos/` held five files. Four were not work:

- **[engine-ui improvements](todos/closed/2026-07-22-engine-ui-improvements.md)** — items 1 and 3
  shipped in 2026-07; item 2 (grid/tabular layout) sat as "deferred". Its own rule was *"add a grid
  layout prop **when** a panel needs it, not before"*, so the question is simply whether one does.
  Checked: the nearest thing to a table is Farm's relationship matrix, which builds a 21×21 grid from
  plain `column`/`row`/`label` boxes with **no by-hand pixel math**, and its columns align because
  every cell is a single initial in a fixed-width bitmap font. Precondition not met → **closed
  unbuilt**, which is a different state from "deferred again". The **trigger condition** moved to
  [wiki/engine-ui.md](wiki/engine-ui.md) → *Known gap*, where someone building a table will look:
  build it when a panel needs columns to align across rows whose cells have **different intrinsic
  widths**. A conditional does not belong in the live queue pretending to be work.
- **[MateQuest BUILD-STATE](todos/closed/2026-07-21-mathquest-BUILD-STATE.md)** — M0–M5 complete, and
  its two genuinely-pending items (grades V–VIII and the mastery-unlock that depended on them) were
  closed by audit-54. What was left under "Still outstanding" is an **ideas list** — companions, art
  fidelity, sound, menus, balance — explicitly marked *NOT part of M0–M5*. Closed.
- **[Hollow BUILD-ORDER](todos/closed/2026-07-17-hollow-00-BUILD-ORDER.md)** — the milestone *map*,
  every milestone shipped. Closed; its decisions are still worth reading, and decision #7's WebGPU
  correction rides along.
- **Hollow BUILD-STATE** — **kept open**, and this is the
  one that is not a judgement call: it is the tracker that Hollow work records itself in, and
  hollow-17 is queued. Closing it would freeze the file the next piece of work needs to edit
  (`todos/closed/` is immutable by convention).

**So the queue is hollow-17 plus that tracker.** `index.md`'s "Build programs" section was rewritten
to say so — it had been describing the audit sweep as *"26 filed specs, none built"* with all 26 now
closed, and listing the engine-ui backlog under **Open**.

**The pattern worth naming**, because it recurred three times in one pass: a queue accumulates items
whose *precondition* never arrived, and they read as backlog. "Deferred" and "closed because its
trigger has not fired" look identical in a directory listing and mean opposite things to whoever
picks the queue up. Write the trigger into the page that owns the topic and close the item — the
trigger is what is durable, not the queue entry.

One mechanical note: moving a spec into `todos/closed/` shifts its relative-link depth, and the
fix-up script over-applied it to links written *after* the move was planned (a `../../../wiki/` that
should be `../../wiki/`), plus eight sibling files that referenced the moved trackers as `../name.md`
when they are now same-directory. `corpus/lint.sh` caught all ten. Run it after every move; the
depth shift is not optional bookkeeping.

## [2026-09-19] decision | hollow-16: the rationalizer seam is low-rate and genuinely live — and the "inert" reading came from one seed

hollow-13 shipped a seam that is architecturally correct and unit-provably live. hollow-16 was filed
because a CLI measurement said it adopted **1 answer in 27** and left seed 7's world byte-identical to
seam-OFF. Four options were on the table and the spec said, correctly, *do NOT just pick one*. So this
was settled by measuring, and **two of the measurements changed the answer**.

**First: the "it changes nothing" finding was an artifact of seed choice.** Re-measured across four
seeds at 1500 ticks with the `contrarian` provider (which disagrees on *every* decision, so it bounds
what the seam can possibly do): **52 consultations, 6 adopted (11.5%), 43 rejected.** Seed 7 adopts
**zero** — so of course its world is identical; that is the definition, not a defect. Seed 11 adopts 4
and diverges hard: **303 vs 284 births, 19 vs 21 generations of descent, 719 vs 426 cooperative
events, 33 vs 25 communities formed**, with `lineage.json` differing — *different people are born*.
Four adopted choices cascade through a generational sim. The seam is **low-rate, not inert**, and
those are very different verdicts.

**Second: the cause of the 83% rejection rate is not what the brief said.** The brief attributed it to
trust decay re-scoring options out of the set. Instrumenting every rejection with "is this same
`kind`+`targetId` still live?" gave a sharper answer: in **43 of 43** the chosen *peer* was gone. Not
once was the option merely re-scored or re-sized. The subject of the decision turns over faster than
the answer can arrive.

**That measurement is what kills the tempting option.** Loosening choice identity to `kind` alone was
option 1, and the brief already flagged it as the dangerous one. The numbers make it worse than
"dangerous": in **33 of those 43** the same verb *was* available **against a different person**. So
kind-only matching would adopt, in the large majority of cases, an action aimed at someone the model
never reasoned about — while the chronicle faithfully records its rationale about the original target.
For an instrument built to compare **stated** against **revealed** reasoning, that does not improve the
adoption rate; it **falsifies the record**. I went looking for a middle version of this (match
`kind`+`target`, ignore the substrate's own sizing like `amount`/`offerGood`) and the same data killed
it: it would have fixed **zero** of the 43, because the target was always the thing that vanished.

**Decision: accept the rate, state it correctly, and make it self-reporting.** The seam is for
"occasional significant decisions" and that is exactly what it delivers. `tools/hollow-sim` now prints
a `rationalizer —` block in every run summary — consultations, adopted + %, rejection reasons, median
answer-lag — plus an explicit line when zero were adopted, which is precisely the case that once read
as a broken seam. **A figure in a wiki page drifts from the code that produces it; a figure every run
prints cannot.** The computation is a pure function (`rationalizer-summary.ts`) with 10 tests, not
logic buried in a printer.

**What is deliberately NOT done.** The latency is unfixed, and fixing it means moving the attachment
point, not loosening anchoring (falsifies the record) and not preempting on arrival (which redirects an
agent mid-intention — a behavioural change well beyond this seam, and a break of `seam.ts`'s
"superset, never a different shape" guarantee). Filed as
[hollow-17](todos/closed/2026-09-19-hollow-17-rationalizer-attachment-point.md), carrying the measurement as
a constraint so the next person does not re-derive it — including the instruction that **a
zero-adoption run is not a pass**.

**Method note worth keeping:** the instrumentation was a temporary `console.error` inside the seam's
rejection path, run over four seeds, then reverted (verified by `git diff` returning clean). The
question "is the same verb+peer still on the table?" cannot be answered from `events.jsonl`, because
the live candidate set only exists inside the seam. Reach for a throwaway probe before reaching for a
new permanent field.

## [2026-09-19] change | The GitHub Actions workflow is gone; the checks it ran are `npm run gates`

User directive: remove the GitHub CI. `.github/` is deleted.

**What was deliberately NOT lost.** The workflow's value was never GitHub — it was the **startup
smokes**. `npm run typecheck` and `npm run test` both stayed green through a `.glsl` dynamic-import
break that made every Node consumer of the renderer throw at import time
([decisions.md](wiki/decisions.md) → Renderer); only *starting* the real entry points caught it. So
the sequence is preserved verbatim as [`scripts/gates.mjs`](../scripts/gates.mjs), run with
**`npm run gates`**: typecheck → test → build → `sim` → `sim:citadel` → `sim:hollow` → `preview` →
`pack-smoke`. It continues past a failure (one red gate should not hide the other seven) and exits
non-zero with the list. Verified end to end: **8 of 8 green in ~128 s**, of which the test suite is
110 s and every smoke is under 5 s.

**What WAS lost, stated plainly rather than glossed.** Nothing schedules it. The gate is now run when
a human remembers — which is precisely the condition
[audit-06](todos/closed/2026-09-13-audit-06-ci-gate.md) was written to end, two months after it ended
it. The repo is **reproducibly checkable** and **not automatically checked**, and those are different
claims. Every page that said "runs in CI on every push" now says which of the two it means:
`CLAUDE.md`'s command list, `decisions.md` → *Build & verify gates*, `status.md` → *Gates that run*,
and the comment in `dockerignore.test.ts` that cited the workflow by path.

**Scope call.** The instruction said "github related code (github actions or pipeline)", so the
pipeline went and the *links* stayed: `docs/astro.config.mjs`'s repo link and
`docs/scripts/sync-corpus.mjs`'s `GITHUB_BLOB_BASE`, which rewrites links to non-rendered corpus
files so the docs site can point at source. Removing that base would break every such link in the
docs — a different change, with a different consequence, and not one that was asked for.

**A small thing worth keeping:** `sim:hollow` takes `MAX_YEARS`, not `MAX_DAYS`/`TICKS_PER_DAY` like
the other two sims (`tools/hollow-sim/src/env.ts`), and passing `MAX_DAYS` silently no-ops into a
full-length run. That trap was documented in the deleted workflow's comments; it is now in
`gates.mjs` and in `status.md`, because a fact that only lives in a file you are deleting is a fact
you are deleting.

## [2026-09-19] correction | "Citadel has 4 pre-existing failing tests" was my test invocation, not a bug

Recorded during the audit sweep and repeated in the audit-60/62 commit message: *`games/citadel/client`
has 4 pre-existing failing tests — `Math.random` in `weather.ts` and `ambient-crowd.ts`, a gaitOffset
parity check, and a TICKS_PER_DAY baseline — verified identical on the pre-existing commit, out of
scope.* **All four claims are false.** `grep -c 'Math.random'` on both files returns **0**.

The failures were real output, but they came from **how the suite was invoked**:

```
npx vitest run --root games/citadel/client     →  4 failed | 567 passed
npm run test -w @citadel/client                →  0 failed | 571 passed
```

Same `vitest run`, same config. The difference is `process.cwd()`. These four are **source-reading
guards** — the same family as the palette and layering guards — and they resolve their target
relative to the working directory:

```ts
const src = readFileSync(resolve(process.cwd(), "src/render/weather.ts"), "utf8");
```

`--root` changes where vitest *looks for the project*; it does **not** change the process's cwd. Run
from the repo root, `process.cwd()` is the repo root, the guard reads a path that isn't there, and it
fails while reporting something that sounds like a real finding — "weather.ts contains no Math.random
call" reads as a source problem, not a path problem.

**The rule: run a workspace's tests with `npm run test -w <pkg>`, not `npx vitest run --root <dir>`.**
The repo's own CLAUDE.md already documents the `-w` form; `--root` is the shortcut that looks
equivalent and is not. Anything that reads source off disk will disagree between them.

**Why this was worth chasing rather than shrugging at.** It failed in the direction that *looks* like
a finding, so it got written down as one and carried for a whole session — a determinism-adjacent
accusation (`Math.random` in render code) against two files that are clean. A guard that fails for
environmental reasons is worse than one that doesn't exist, because it spends someone's attention and
then gets believed.

The inverse was checked too, since a false green is the more dangerous half: the widened palette guard
([audit-44](todos/closed/2026-09-18-audit-44-palette-guard-skips-html-css.md)) asserts non-empty file
counts — *"no .html files scanned — the widened scan is not reaching them"* — so it cannot silently
pass on zero files, and it does not use `cwd`. No guard run this session passed vacuously.

## [2026-09-19] decision | audit-59: the repo builds an image; the deploy lives outside it

`find` over this repo, excluding `node_modules`/`.git`, returned **no** `deploy*`, `Caddyfile*`,
`*pm2*` or `ecosystem*` file — only corpus markdown. Yet [decisions.md](wiki/decisions.md) carried a
detailed *Prod hosting* bullet describing a `deploy.ts` with an rsync + `npm ci` + process-manager
`server` phase, a process-manager entry, and a reverse-proxy snippet, ending *"the deploy automation
is **dry-run-verified only**"* — a claim that could not even be re-checked, because the script it
referred to was not here. `architecture.md` and `status.md` repeated it. Meanwhile `infrastructure/`
held a Dockerfile + compose file describing a **different** deploy. Two stories, neither shipped.

**Settled (user's call): there is one deployment configuration and it is maintained outside this
repository.** This repo's job stops at the image.

So the pm2/`deploy.ts` narrative was **deleted, not rewritten** — in `decisions.md`, `architecture.md`,
`status.md` and `index.md` — and [`infrastructure/README.md`](../infrastructure/README.md) was
written as the boundary document: what this directory builds, what it deliberately does not hold, and
the **image/runtime contract** that nothing downstream can re-derive (`PORT` in three places that must
move together; the transport is a **WebSocket**, so a proxy must *upgrade* rather than forward;
loopback-only publication; Node `>=24`; the self-enforcing wasm check).

**Why "outside the repo" is a decision and not a shrug.** One copy of deploy config exists and it is
the one that runs. A second copy here would drift from it and then read as authoritative — which is
exactly what the deleted bullet did for three months, to the point that it was still being cited as
current. The README says so in as many words, so the next person does not helpfully "restore" it.

**The gate that cannot exist, stated where it bites.** `audit-40`'s `.dockerignore` bug — `**/dist`
stripping the wasm the sim server reads — survived because *the only committed deploy path was one
nobody built*. That is now written into the README under **What is not verified from here**, together
with the honest admission that nothing in `infrastructure/` has been built or run in this dev sandbox
at all (no Docker daemon), and what would actually verify it: build, run, and open the live game
through the real proxy, which exercises the port, the upgrade and the wasm load in one client
connection.

Also committed: `infrastructure/.env.example`. `docker-compose.yml` has `env_file: - .env`
unconditionally, so `docker compose up` failed without a file that was never committed and whose
variable names were written down nowhere. Names and effects only, no values.

**Left alone, and worth knowing:** `docs/astro.config.mjs` and `docs/scripts/build-diagrams.mjs`
contain three pre-existing comments naming the external deploy tooling while explaining *why the docs
base path is baked in here rather than injected at deploy time*. That reasoning is sound and is about
this repo's build, so the comments were not touched as part of this brief.

## [2026-09-19] decision | audit-54: MateQuest is a grades I–IV game, and says so

`CLAUDE.md` told every future agent MateQuest was *"a Romanian-curriculum (grades I–VIII) math
roguelike"*. `combat/types.ts` says `export type Grade = 1 | 2 | 3 | 4`, there are four topics, and
`BOSS_GRADE` is `4`. The gap was recorded honestly inside MateQuest's BUILD-STATE — *"Deferred (not
built): word-problems, fractions, geometry, grades V–VIII"* — but the milestone plan was marked
COMPLETE, so it lived in a bullet nobody routes to while three other documents advertised the full
ladder.

**Decision: narrow the claim, not stretch the code.** Recorded in
[mathquest-overview.md](wiki/mathquest-overview.md) → *Scope decision*, with the per-rung topic table
the spec's acceptance asked for, and propagated to `CLAUDE.md`, `index.md`, `status.md`, the
BUILD-STATE, and the two code comments that called V–VIII "a later milestone".

**Why not build it.** V–VIII is *gimnaziu*, and it is not "the same with bigger numbers" — fractions,
negatives, ratios, powers, equations, geometry. The game's pillar is *solving a problem IS the combat
action*, which constrains what is usable: an answer must be producible in a few seconds, under turn
pressure, on a canvas keypad. Today the input is typed naturals and multiple choice. **Fractions and
negatives need answer-input affordances that do not exist, and that is plausibly the larger half of
the work** — larger than the generators. A multi-step equation may not fit the loop at all, which
would be a finding about the design rather than a failure to execute. The BUILD-STATE's "the ladder +
`TOPICS_FOR_GRADE` are ready to extend" was true of the *types* and misleading about the *work*; that
one sentence is most of why this sat in a backlog for two months looking cheap.

**The thing worth copying: do not round a rung up to full coverage.** Saying "grades I–IV" is honest
about the ladder position and would be dishonest as a coverage claim, so the overview says both. The
four topics are arithmetic and comparison; **division, intro fractions, units of measure and
intuitive geometry are all in the I–IV *programa* and none is implemented.** The same note now sits on
`TOPICS_FOR_GRADE` itself, where someone extending the table will read it.

**And the bar that makes narrowing the safer move, not the lazier one:** in this game a wrong answer
is a wrong thing taught to a child. Every new topic would need an *independent* answer check —
[audit-55](todos/closed/2026-09-18-audit-55-verify-problem-silent-pass.md) landed first precisely so
that this could not ship green tests that assert nothing. Shipping a half-built gimnaziu tier under an
I–VIII banner is worse than shipping a complete primary one.

If V–VIII is revived it is a new spec starting at the design end — topic table per rung against the
*programa*, which topics are viable as a combat action at all, what the input affordances become, and
how the run ladder stretches from 4 rungs to 8 (`BOSS_NODE_GRADE`/`BOSS_GRADE` and the run pacing were
tuned for four). Not "add four grades".

## [2026-09-19] change | audit-58: status.md was 119 KB against a three-page retrieval budget

`corpus/CLAUDE.md` says *"Read `index.md`. Read at most 2–3 wiki pages. The corpus exists to make an
agent cheaper, not just better-informed."* `status.md` was **119 652 bytes (~30k tokens)** — three
times the next largest page, and on its own more than the whole budget. `index.md` named it *"the
single source for brief state"* and `routing.md` sent the verify gate through it, so it was also the
page an agent was most often told to open. `lint.sh` had been printing `OVERSIZED (443 body lines)`
the entire time. This was the corpus failing its own stated rule, not an outside opinion.

**Split by lifetime, as the spec asked — and the measurement decided how.** The page held four things:
current state, a newest-first banner changelog, hand-maintained per-brief tables, and finished-programme
records. Only the first is what its own `summary:` claimed it was.

The banners were the bulk: **58 of them, 93 425 bytes — 77% of the page.** Before moving them anywhere,
the obvious question: are they already in `log.md`? Measured by distinctive-token overlap (tokens ≥6
chars from each banner, checked against the whole of `log.md`), the **median banner is 90% contained in
`log.md` already**, and the *lowest* of all 58 is 60%. 55 of the 58 fall on a day that already has a
`log.md` entry; of the three that do not, two (2026-06-26, 2026-06-28) are inside `log.md`'s own
2026-06-19→06-30 era summary.

So the banners were **deleted, not moved.** Moving 93 KB into `log.md` would have satisfied the line
count and left total corpus bytes flat, which the spec correctly calls a failure. The one genuinely
unique banner — 2026-09-14, CI — was not history at all: *CI exists* is current state. It became the
new **"Gates that run"** section, alongside the pack-smoke and path-scoped-guard facts, which is where
someone asking "what will stop me shipping this" should have been looking all along.

The per-brief tables went for a different reason. `CLAUDE.md` already says a closed spec's own `status:`
line is frozen and lies, and that **the directory it sits in is what tells you its state** — so a
hand-maintained table on a wiki page was a third copy, and it is exactly the copy that drifted. Four
places asserted "status.md is the single source for brief state" (`index.md`, `routing.md`, and
`CLAUDE.md` twice); all four now point at the directories. The WebGL2 section went the same way: its
decision is in `decisions.md`, its build record in two closed todos, and its six found bugs plus the
reusable A/B probe technique are in `log.md`'s 2026-08-18 entries — each checked by grep before
deleting, not assumed.

**Result.** `status.md` **121 129 → 10 916 bytes (−91%)**, 443 → 121 body lines, off the oversized list.
**Total corpus 3 175 077 → 3 069 838 bytes (−105 239, −3.3%)** — down, not sideways, and that figure
is measured *after* adding this log entry, which is the only place bytes were added. `lint.sh`: 0 broken
live links, `--index` clean. Retrieval spot-check from the spec — *"what is the current state of
Hollow?"* — now answers from `index.md` + `status.md`'s four-bullet **Where each game stands** +
`hollow-overview.md`, with no 119 KB file in the path.

**The seven other oversized pages were left alone, deliberately.** The cap is a signal, not a quota,
and the deliverable is a corpus that is cheaper to read — mechanically splitting to satisfy a linter
raises the page count while total tokens stay flat. `decisions.md` (281) is one concept and splitting
locked decisions has its own cost; `performance.md` (259) already has its measurements in a sibling
page; `hollow-overview.md` (298) is one game's design of record. None of them is 3× its neighbours the
way `status.md` was. If one becomes the page nobody can afford to open, that is when it gets split.

**The rule that replaces the banners, written into the page itself:** do not add a banner to
`status.md`. Add a `log.md` entry, and only edit `status.md` if what is *currently true* changed.
A changelog and a snapshot have different lifetimes, and the 119 KB is what happens when one page
tries to be both for three months.

## [2026-09-19] build | audit-53: three pages described code that no longer exists, and one of them was blocking Hollow

Semantic drift, not broken links — `corpus/lint.sh` passed the whole time, because a page that
resolves fine can still say false things. The rule applied throughout: **verify against the code
before rewriting**, and answer the question the page was trying to answer rather than deleting the
stale word.

**1. `wiki/performance.md` profiled a renderer deleted on 2026-08-18.** Five `canvas2d/renderer.ts`
references, and the worst was an **open checkbox** — perf item 4, "dynamic sprites/shadows are still
not viewport-culled". Re-read against WebGL2, **three of its four asks had shipped and nobody knew**:
`push()` and `pushShadow()` cull against a camera box with a 32 px margin (testing sprite half-extents,
not just the origin), `StaticLayerPass.draw` takes a `VisibleRect` and samples only it, and the queue
is reused via `_queueLen` instead of reallocated. One ask survives — the per-frame
`_queue.sort(compareSprite)` — and **it got more load-bearing, not less**: in Canvas2D that sort only
fixed draw order, but the WebGL2 path then walks the sorted queue to coalesce same-`atlasId` runs into
draw groups, so the sort now also sets the frame's draw-call count. Any sort-on-dirty scheme has to
keep atlas runs contiguous, not merely keep z-order correct. Ticked with evidence; the remainder
carried forward as its own narrowed item.

> **The general lesson: a stale open item is worse than a missing one.** For eleven months this page
> told every agent doing perf work that culling was absent. The work was done in the migration and the
> checkbox never moved, so the migration got no credit and the page got believed.

**2. `wiki/citadel-decisions.md` contradicted its own table, two rows apart.** #24 said Challenge mode
was "unblocked; still unbuilt" while the same page's summary table said **DONE 2026-07-13 (`c2caecc`)**
— and the code has it end to end (`sim-worker.ts` derives `challenge` and flips `cozyThreats`,
`seedTown`, `deferThreatsUntilBuildings`; `new-game-modal.ts` and a `?challenge` fast-path select it).
Same for brief 113 "raid gets a body", filed as "not built" with `raid-spawn.ts`, `raider-movement.ts`,
`sharp-raid-path.test.ts` and `raider-departure.test.ts` all on disk. #24 is that page's own "what is
left on Citadel" list, so anyone asking that question got two phantom items and skipped the real ones.
The *decisions* were right; only the status lines had rotted.

**3. Both open Hollow todos parked work behind a blocker that no longer exists — and this one was
load-bearing.** `hollow-00-BUILD-ORDER` decision #7 said "Rendering = true 3D, **raw WebGPU**", and
`hollow-BUILD-STATE` gated the entire visual acceptance on "a human in a WebGPU Chrome (Chrome 113+ or
`chrome://flags` → Unsafe WebGPU)". WebGPU was deleted repo-wide on 2026-08-18. These are the two files
whose headers say *read this first to resume Hollow*, so the effect was that a now-free task looked
permanently blocked on hardware nobody had.

**So the gate was tested instead of just edited.** `npm run hollow`, opened in the **sandbox** browser,
Start clicked: the scene renders. Green ground plane in true perspective, ~20 gabled houses with
per-face flat shading (lit roof against shaded wall — so normals and light direction are right, not a
flat silhouette), clustered humanoids, crop-bush vs rock nodes, a glowing hearth; overlay reading
**fps 60.0, frame 0.82–0.86 ms mean / 1.10 ms p95**, `ents 40`, chronicle filling Y1→Y3, dashboard
charting population. `gl.getParameter(VERSION)` → `WebGL 2.0 (OpenGL ES 3.0 Chromium)`. The
carried-forward blocker list in BUILD-STATE is now empty.

Two things deliberately **not** claimed: lineage-visible skin/hair inheritance and the walk-cycle poses
need frames compared over time, which one screenshot cannot show; and click→inspect did not open under
synthetic mouse events in this pass (the page's own M3 note records that DOM flow as verified headless,
so it is covered, just not re-verified). Recorded as limits in the evidence box rather than rounded up.

One trap worth naming for next time: `gl.readPixels` on the default framebuffer after a frame has been
composited returns all-black regardless of what was drawn, unless the context was made with
`preserveDrawingBuffer`. It read as a blank canvas and it was not. **Screenshot the page; do not
readPixels the swapchain.**

Original text is kept throughout — struck through, or marked *(as written, and true at the time)* —
because the reasoning still reads well and only the verdicts changed. No source code was touched:
verifying perf item 4 turned up no real culling gap, so there was nothing to file.

## [2026-09-18] audit | Second repo-wide sweep — 46 raw findings, 26 filed as audit-38..63

Six scoped finders in parallel (sim correctness+determinism on opus; client/render, undone work,
coverage, debt, ops on sonnet), each given the locked decisions and the 37 closed audit topics to
skip. Every finding re-read against the cited lines before filing. **Read-only: nothing was built.**

**The drops are the point.** 46 raw → 26 filed. Rejected outright: capping Citadel's `commandLog`
(it *is* the save — event-sourced input log, [decisions.md](wiki/decisions.md) → Sim; truncating it
breaks `loadFromSave`), and five sim findings the finder itself dropped as unreachable. Merged:
malformed-input test coverage folded into the two server-hardening specs; `SnapshotInterpBuffer` and
the Citadel speed clamp were each found independently by two lenses.

**Durable lessons worth carrying, independent of whether the briefs get built:**

- **Three guards were weaker than their names.** `palette.test.ts`'s `SOURCE_EXT` is `ts|js|mjs|cjs`,
  so the 4 `index.html` + 3 `style.css` files were never scanned — and `games/farm/client/index.html:8`
  ships `#0c0d12`/`#e7eeff`, neither in EDG32, right now. `layering.test.ts`'s tripwire is named
  "scans every game, tool and engine source file" but iterates a hand-written 10-entry `SCOPES`
  literal, so a fifth game would be silently unscanned. And `rng.test.ts`'s ten tests are all
  self-referential — two live instances of the same code — so changing a mulberry32 constant
  re-baselines four games with nothing going red. `CHECK_DETERMINISM` does not help: it proves
  **reproducibility**, not **stability**. Those are different properties.
- **"A guard exists" and "a guard can fail" are different claims**, and only the second is worth
  anything. Each of the three above passes today and would pass through the regression it exists to
  catch. Every brief filed from them demands the bug be *demonstrated red first* — the audit-37 rule.
- **The corpus drifts semantically while `lint.sh` stays green.** Link and frontmatter checks pass
  with 0 broken live links, while `performance.md` carries an **open checkbox** diagnosing
  `canvas2d/renderer.ts` (deleted 2026-08-18), `citadel-decisions.md` calls Challenge mode "still
  unbuilt" four lines above its own table saying "DONE (`c2caecc`)", and both **open** Hollow todos
  park the 3D visual check behind a WebGPU/Chrome gate that the WebGL2 migration removed a month ago.
  A stale *open* item is worse than a missing one.
- **`status.md` is 119 KB (~30k tokens)** — three times the next largest page, against this corpus's
  own "read index.md then at most 2–3 wiki pages" budget. The page most often read is the one that
  breaks the rule the corpus exists to keep.
- **Two ops defects share one shape: degrade-instead-of-fail.** `.dockerignore`'s `**/dist` strips
  `pathfinding.wasm` while the Dockerfile's own header says it ships; the loader then warns and
  returns `null`, and `bootstrapSim` omits `TravelSystem` — a healthy-looking container serving a sim
  whose farmers cannot move. Nothing catches it because no gate builds the image.
- **The Farm skip-to-highlight drain is a defect at legitimate settings**, not only under attack:
  `SKIP_MAX_DAYS * ticksPerDay` = 36 000 synchronous ticks in one `setInterval` callback at the
  production 1200, which blocks the event loop for every *other* run in the process.

Filed: [audit-38..63](todos/) (26 specs). Highest-leverage three: audit-38 (a Vickrey auction charges
the winner their own duplicate bid, because `sorted[i+1]` never checks `bidderId` while the comment
above it says "the next **competing** bid"), audit-39 (`UNPACK_PREMULTIPLY_ALPHA_WEBGL` set and never
restored — the sibling passes document this exact bug class in a comment), audit-40 (the
`.dockerignore` above).

## [2026-09-15] build | hollow-13: the LLM seam works, and almost never fires

The optional LLM layer Hollow was built to support. BDI produces the grounded,
feasible option set; the model chooses among those options and explains why; it
cannot propose anything else, enforced in code. Off by default and byte-identical
when off. Four chunks (`755313a`, `e7e06ce`): the seam + anchoring, a prompt-keyed
record/replay cache, chronicle rationales carrying `bdiKind` and `chosenKind` in
one row, and a `claude-haiku-4-5` provider in `tools/hollow-sim` — never in
sim-core, because Hollow's sim runs in a browser Worker and an SDK call there
would ship an API key to the client.

**The spec's literal anchoring rule does not work here, and fails silently.**
Remembering the candidate *set* and accepting an index into it rejected **100%**
of answers: `SOCIAL_COOLDOWN_TICKS` is 40, trust decays every tick, and the set is
never the same set when the answer lands. An inert seam behind a green suite —
the third instance of that shape today. Anchoring is now per-choice by identity in
the **live** set, which is stronger: the action taken is provably the one reasoned
about, and presence in the live set is what proves it still feasible.

**Then the more uncomfortable number.** With a `contrarian` provider that
disagrees on every single decision: **1 adoption in 27 decisions** across three
seeds, median answer-lag 40–46 ticks, and on seed 7 the world trajectory
(`metrics.json`, `lineage.json`, `events.jsonl` minus the rationalize rows) is
**byte-identical to seam OFF**. Not provider latency — the stub answers instantly.
An answer can only be applied at the agent's next social deliberation, 40 ticks
later, by which point the chosen option has genuinely left the candidate set and
is correctly rejected as stale. So the seam is architecturally correct,
unit-provably live, and operationally ~4% effective at default settings. All three
are true at once, which is precisely why it had to be measured.

Filed as hollow-16 — a **design decision, not a bug fix**. The obvious remedy,
loosening choice identity to the verb alone, buys adoption by spending the exact
property that stops this reproducing the prior agent-society study's failure.

**Method note, because it is the transferable part.** Two closeout checks were
*vacuous on the first attempt*: record-vs-replay using the stub (which agrees, so
both runs equal seam OFF), and contrarian-vs-OFF comparing whole export
directories (`events.jsonl` differs trivially because it now carries the
rationalize rows). Both initially looked like success. Asking "would this pass if
the feature did nothing?" is what produced the real finding. The
`RATIONALIZER=contrarian` diagnostic was added for exactly this reason — `stub`
agrees by construction and `claude` is billed, so neither could ever have
exercised the adoption path end-to-end.

Also recorded: `turbo run test --force` across all 19 packages produces **false
failures** on this hardware — four heavy sim tests time out at 5000ms under
parallel load, including a Farm test nothing had touched. Both suites pass scoped
(`@farm/sim-core` 888/888, `@hollow/sim-core` 322/322). The mirror image of the
`pack-smoke` false green earlier the same day: a full-repo cold run is not a
trustworthy gate here, scoped runs are.

## [2026-09-15] build | audit-37 closes the audit queue, and a lesson about reproductions

`compile.mjs` wrote each kernel into both tracked locations inside the compile
loop and checked `failed` only afterwards. A build where one kernel failed for a
reason unrelated to its source — an assemblyscript bump, an OOM, a half-edited
sibling — left the already-succeeded kernels modified in `dist/` and
`games/farm/client/public/wasm/`, then skipped `writeManifest()`. audit-29's
guard could not see it: recorded source hashes still matched (the manifest was
never rewritten) and the two locations still agreed (both got the same partial
run). Debt audit-34 introduced by making `dist/` tracked. Fixed by compiling into
a staging dir **outside the repo** and publishing nothing until all four kernels
succeed.

**The reproduction is the part worth recording.** The spec required demonstrating
the bug first, and two natural attempts failed to reproduce it — not because the
bug was absent, but because each tripped a check that already worked:

- breaking a kernel's source → the guard fires on the **source-hash** path
- breaking a source *and* changing compiler flags → same, source-hash fires first

The hole needs a kernel to fail for a reason **external to its source**, so it
was staged by temporarily injecting a failure into the compile loop with every
source pristine and `optimizeLevel` changed so the succeeding kernels' bytes
differed. Result: **8 tracked binaries dirty and `check-drift` exit 0**, cheerily
reporting "4 kernel(s) match their recorded source hash". After the fix the
identical scenario leaves both locations byte-for-byte untouched.

So: a reproduction that goes red for the wrong reason has demonstrated nothing.
Both failed attempts *looked* like confirmation — a red guard on a broken build —
and either would have been accepted as proof by anyone reading only the exit
code. This is the same shape as the `pack-smoke` finding an hour earlier, where a
green gate meant "did not re-read its input" rather than "passed".

Deliberately not done: artifact hashes in the manifest. The all-or-nothing build
closes the defect at its source, and the obvious timestamp version is fragile
(git does not preserve mtimes, so a fresh clone would look stale). If revisited,
record the artifact sha256 beside the source sha256 — that would also catch a
hand-edited binary, which nothing checks today.

**The audit queue is now empty.** Remaining open work is hollow-13 (needs a
design session first) and engine-ui item 2 (deliberately deferred).

## [2026-09-15] build | audit-36, and the discovery that pack-smoke was never a gate

Built audit-36 (the packed `@engine/core` shipping no shaders) and found two
worse things behind it. The headline is not the shader bug.

**`pack-smoke` was green while the artifact it validates was empty.** The
fixture's dependencies are `file:` tarballs with fixed filenames. With the
lockfile deleted (audit-35, correctly), npm has no integrity to compare, treats
an already-installed copy as satisfying the spec, and **never re-extracts**. So
the gate ran its assertions against a *previous good install* in `node_modules`
while the tarball on disk contained three files and no code — and reported "all
smokes passed". It now removes the fixture's `node_modules` before installing.
Proven: with `dist` dropped from `files[]`, `pack-smoke` exits 1; before the
change, exit 0.

**The empty tarball was a regression from audit-35's own review fix**, made
hours earlier in this same session. That fix moved stale-`dist/` cleanup to the
start of `pack-swap --to-dist`. But `prepack` is `npm run build && pack-swap
--to-dist` — `--to-dist` runs *after* the build, so it deleted the artifacts the
build had just produced. Cleanup now lives in a `--clean-dist` mode wired to the
front of `build`, the only point that runs before `tsc` emits, which still
covers the failure path it was written for (`noEmitOnError` is unset, so a
failing build emits then exits 1 and `postpack` never runs).

The chain is worth stating plainly: a review fix introduced a catastrophic
packaging bug, and the gate that exists to catch exactly that stayed green,
because a *different* correct fix in the same session removed the only thing
making the gate re-read its input. Neither defect was visible in any test suite.
What exposed it was unpacking a real tarball — which audit-36's acceptance
demanded ("demonstrate by unpacking one, not by reading the script") purely
because the shader claim seemed too clean to trust.

**The shader fix itself**: `postbuild.mjs` selects `.glsl` (22 copied) instead of
`*.wgsl`, of which zero have existed since WebGPU was deleted. The fixture's
blind spot is closed by asserting presence rather than adding a bundler — `?raw`
is a bundler specifier plain Node cannot resolve, which is *why* `smoke-ui.mjs`
skips `/render`. `smoke-assets.mjs` checks both that `.glsl` files ship and that
every `?raw` specifier in the packed JS resolves inside the tarball.

Gates: cold typecheck 19/19, `@engine/core` 528, `@engine/ui` 173,
`@hollow/client` 327, and all three `pack-smoke` teeth-checks (missing dist,
removed export subpath, reverted shader predicate) go red then green.

## [2026-09-15] build | audit-32/33/34/35 land, and the review gate earns its keep twice

Four follow-ups built on branch `audit-followups-2026-09-15`, one commit each,
after a `grill-me` pass settled every open question in them (entry below). The
interesting part is not the fixes — it is that the two Important findings both
came from **removing** something, and neither was visible in a green test run.

**The wasm promise is now true.** `engine/wasm-modules/dist/` is tracked
(`*.wasm` + `manifest.json`; `*.wat` ignored), CI's `build-wasm` step is gone,
and audit-29's drift guard can finally fail there — it was blind in CI because
the step it needed regenerated the very manifest it compares against. Chose to
track `dist/` rather than repoint the seven Node consumers at `public/wasm/`,
because the package's `exports` map resolves `./dist/*.wasm`: consuming a
different path would let a broken `exports` map pass every local test. Both
locations stay; `public/wasm/` is a Vite public-dir URL contract and cannot move.

**Removing a stale comment removed the only record of a live hazard.** The
deleted `build-wasm` comment block was also the sole place documenting that
rebuilding wasm in CI blinds the drift guard. That hazard survived the fix:
`pack-smoke` packs `@engine/wasm-modules`, whose `prepack` rewrites the tracked
artifacts, so the guard is honest **only because `npm run test` runs before
`pack-smoke`**. Nothing said so until the review gate asked. Restored as an
explicit ordering invariant at the step itself.

**Cleanup in the wrong lifecycle hook cannot cover the failure path.** audit-35
moved generated-`dist/` removal into `postpack`. But `noEmitOnError` is unset,
so a type error makes `tsc` emit into `dist/` and exit 1 — aborting the pack
*before* `postpack` runs. The stale directory the fix existed to prevent was
exactly the case it could not reach. Cleanup now also runs at the start of
`--to-dist`.

**A green test suite proved nothing about the feature.** audit-32's whole fix is
one line forwarding `chronicle.droppedCount()` into the summary. Stub it to `0`
and every test still passed: one asserted `=== 0` on a short run, the other
hand-built its `RunSummary` and never called `runResearch`. `RunOptions` now
takes an optional `chronicleCap` so a short real run overflows a tiny cap;
verified from the controller that stubbing the line fails exactly that test.
Third time this project has been bitten by this shape — the lesson is holding.

**Two findings were filed, not fixed.** The packed `@engine/core` tarball ships
**no shaders**: `postbuild.mjs` still copies `*.wgsl`, of which zero have existed
since WebGPU was deleted, while 22 `.glsl` files and 25 `?raw` imports go
unpacked — and `smoke-ui.mjs` skips `/render`, so the fixture built to test the
publish contract has a hole precisely where the break is (`audit-36`). And a
partially-failed `compile.mjs` run rewrites tracked binaries while skipping
`writeManifest()`, which the drift guard cannot see — debt audit-34 introduced by
making `dist/` tracked (`audit-37`).

**audit-31 stays closed as not-worth-doing** (see the decision entry below).
Nothing was verified in a browser this session; none of this work is
browser-visible.

## [2026-09-15] decision | The audit-follow-up queue got interrogated before it got built

Five audit follow-ups (31–35) plus two feature items sat in `corpus/todos/` with their
open questions unanswered. A grill-me pass settled all of them without writing any code —
and **three of the five specs turned out to be wrong about their own premise**, which is the
argument for doing this before dispatch rather than during it.

**audit-34 recommended the wrong option.** It leaned toward pointing the seven Node consumers at
the tracked `games/farm/client/public/wasm/` copy. But `@engine/wasm-modules`'s `exports` map
resolves `./dist/*.wasm` — `dist/` *is* the published package's export surface, so consuming
anything else would let a broken `exports` map pass every local test. Ruling: track `dist/`
(`*.wasm` + `manifest.json`; `*.wat` stays ignored). The cost objection that made the spec hesitate
evaporates on measurement — **the four binaries total 3.8 KB**. CI drops its `build-wasm` step, and
audit-29's drift guard stops being CI-blind, which was the whole point of building it. Drift becomes
a hard CI failure.

**audit-33's "do not skip this question" was answerable from git.** The spec insisted on deciding
what the committed `hollow-out/` exports are FOR. Nothing reads them: the only reference in the repo
is the tool's own `EXPORT_DIR` default, and `git log --diff-filter=A` shows all three files were
first added in `df9919f` — *"engine: delete both WebGPU backends"*. They were swept in by a
`git add -A`, which is precisely the trap the spec was filed about. Untrack and gitignore; the
default output path stays put, matching `world-preview.png`'s existing precedent.

**audit-31 is closed as not worth doing** — the outcome its own first section said was acceptable.
audit-02 already took the Citadel minimap from 36,864 `fillRect`s per frame to 422; the remaining
single-blit step needs a real-hardware frame profile to justify, and this sandbox renders WebGL2
through SwiftShader — the exact artifact behind brief 84's phantom FPS regression. Acting on that
number would repeat the mistake. Recorded in `performance.md` with the quad count. The spec's claim
that the fix needs a cross-module contract change is also wrong and is corrected in the closed file:
`renderer` is already exported from the same module the minimap wiring imports `iso` and `camera`
from. **Reopen on a number, not on principle.**

**The two genuinely open trade-offs** went the conservative way. Hollow's headless chronicle gets its
own larger explicit cap — not an unbounded one, because trading a truncated export for an OOM-killed
run is the worse failure on constrained hardware — and it always reports its dropped count while
still exiting 0. The publish fixture's lockfile is deleted rather than regenerated: its integrity
hashes are invalidated by any engine source change, so it is wrong by construction.

**Deliberately not started:** hollow-13 (the LLM rationalizer seam) waits until the audit debt is
clear, and its own design — provider, significance gate, cache format — needs a separate grilling.
engine-ui item 2 (grid layout) stays deferred under its own rule: no second table has asked for it.

## [2026-09-15] audit | The 2026-09-13 audit backlog is built: 30 of 30 specs landed

All 30 specs from the 2026-09-13 audit are implemented and committed on branch `audit-2026-09-13`,
one commit per spec, and moved to [todos/closed/](todos/closed/). Five follow-ups found *during* the
build stayed open in [todos/](todos/) as `audit-31..35`.

**Spec 01 first, and it paid for itself immediately.** Until the verify gate was honest nothing else
could be trusted, so `typecheck`/`test` moved to `dependsOn: ["^typecheck"]`/`["^test"]`. Re-running the
`Personality` probe afterwards turned "18 successful, 1 failed" into **8 genuinely failed packages**,
exactly matching the `--force` set. Every later verification in this run sits on that fix.

**What the build changed about the audit's own conclusions.** Three findings did not survive contact:
`World.query()`'s cache key measured 18µs/tick (0.04% of budget — dropped), the lockfile's ghost
`packages/` entries turned out benign (`npm ci --dry-run` exits 0), and audit-09's spec was internally
contradictory — it demanded bit-identical behaviour *and* a retry backoff. Resolved by proving the
assignment order identical while recording that **fixed-seed output will diverge**; audit-09 is the one
commit in this run that is deliberately not behaviour-preserving.

**Two specs were wrong as written and the executing agents caught them.** audit-04's proposed
`get tick()` collides with the existing `tick(): void` method on `BootedHollowSim` (became `tickCount`),
and audit-12's chronicle cap would have **silently broken event delivery forever** — capping the heap
makes `events().length` plateau, so the worker's `length > postedEventCount` check is permanently false
and it stops posting. Fixed with an explicit cursor
([chronicle-cursor.ts](../games/hollow/client/src/worker/chronicle-cursor.ts)) that tracks captured vs
dropped vs posted. A subagent refusing to work around an off-limits file is what surfaced it.

**Four engine promotions, and one deliberate refusal.** The message bus gained a typed ontology→body
registry (open for declaration merging, so the engine still never imports a game); snapshot
interpolation and the tick pump both became engine primitives. But **Citadel keeps its own
`entity-interp.ts`** — its jitter buffer fixed a real diagnosed bug (hold-then-jump tile-stepping,
~41% → ~2% of gaps), and a shared abstraction that degrades the one game with the good implementation
is a regression dressed up as a cleanup. Promoting that behaviour as opt-in layers remains open.

**Speed semantics were settled, not just deduplicated** — see the new tick-pump entry in
[decisions.md](wiki/decisions.md). Hollow's fixed-period/variable-batch model wins over Citadel's
re-periodizing one, and batch overrun (previously undefined in all three workers) is now **cap and drop
the debt, never accumulate** — enforced structurally, since the primitive does no wall-clock accounting
at all and therefore has no code path that could catch up.

**CI now exists** (`.github/workflows/ci.yml` — *removed 2026-09-19; the checks live on as [`scripts/gates.mjs`](../scripts/gates.mjs)*) and the audit's own gaps
showed up in it: `engine/wasm-modules/dist/` is gitignored but seven Node consumers read it, so CI
needed a `build-wasm` step — which in turn neuters the new drift guard in CI (filed as audit-34). The
publish fixture `examples/library-consumer`, which nothing had ever run, is now a CI step proven to go
red when a subpath leaves the `exports` map.

**Verification gaps, stated plainly.** Per the session's budget, **no sim runs** were made: behaviour
preservation for audit-08/09/10/14/15/23/24 rests on typecheck + scoped suites, not multi-seed
`EXPORT=json` diffs, and audit-09 is known to diverge. **Browser verification was unavailable after
Wave 2** (`XDG_RUNTIME_DIR` vanished at a session boundary), so audit-13's culling, audit-25's draw
order, Farm's fault banner, and both browser-visible acceptance criteria on audit-18 and audit-26 are
**outstanding, not discharged**.

## [2026-09-13] audit | Repo-wide audit (`improve`): 42 candidates → 30 specs, and the verify gate itself was lying

Whole-monorepo audit scoped to performance, good practices and code structure — five lens-scoped finders
(performance on opus; structure / practices / coverage / DX on Sonnet) plus controller-side sweeps, all
vetted against the code before landing. **42 raw candidates → 30 specs** in [todos/](todos/)
(`2026-09-13-audit-01..30`). Three dropped outright, seven demoted to Watch (below).

**The headline finding is that `npm run typecheck` reports success for packages it never checked.**
`typecheck`/`test` in [turbo.json](../turbo.json) are `dependsOn: []` with no upstream `inputs`, and since
every internal package exports raw TS source, a downstream package's cache key never includes its
dependencies' source. Proven by experiment: adding a required field to `Personality` in
[ecs/components.ts](../engine/core/src/ecs/components.ts) produced `18 successful, 1 failed`, while
`--force` showed **8 packages genuinely broken** — `@hollow/sim-core` and `@hollow/client` among them, both
reporting *cached success while broken*. The `dependsOn: []` rationale in the file (parallelism +
independent failure reporting) is sound and is not being relitigated; what it missed is that `^task` is also
what folds upstream hashes into the cache key. This matters beyond tidiness: [routing.md](routing.md) makes
this command the verify gate between dispatch waves, so **every "verified" claim made through a warm cache
since turbo was adopted is weaker than it looked** — including this audit's own, which is why spec 01 goes first.
Related: there is no CI at all (no `.github`, no git hooks), and four workspaces (`@tool/run-sim`,
`@tool/citadel-sim`, `@tool/world-preview`, `@engine/wasm-modules`, ~4,700 lines including the determinism
checker) declare no `test` script, so `npm run test` silently skips them.

**Second: the determinism checker is blind to a class of divergence it exists to catch.**
`fingerprint = JSON.stringify(result)` ([run-sim/run-core.ts](../tools/run-sim/src/run-core.ts)) —
demonstrated that `Infinity`/`-Infinity`, `NaN`/`Infinity` and `-0`/`0` all compare **equal**. Since the
metrics it hashes are division-derived floats, a float-drift bug prints `DETERMINISM CHECK PASSED`.

**Third: the message-bus seam is the one place strict TS is defeated.** The repo otherwise holds a
remarkable line — 0 `@ts-ignore`, 0 real `as any`, 0 empty `catch`, all versions pinned, and **zero**
`Math.random`/`Date.now` violations in any sim path (every hit in a `sim-core` is a comment restating the
rule). But `ontology: string` + `body: Record<string, unknown>` yields 53 send-side double casts and ~100
receive-side, and **11 systems independently re-declare `msg.body as { day: number }`** though
`DayStartBody` is exported. Renaming that field typechecks everywhere and silently kills every day-boundary
hook; a typo'd ontology string compiles and delivers to nobody.

**Newer games have no performance record at all.** [wiki/performance.md](wiki/performance.md) is thorough but
Farm-only, and its "engine far under budget" conclusion was measured at Farm's ~300 entities. Citadel, Hollow
and MateQuest were never profiled. Biggest single item found: Citadel's minimap re-submits **36,864
`fillRect`s per frame** (one per tile of the 192×192 world, at a fitted tile size of ~0.9 px) for terrain that
never changes after boot. Also: MateQuest pumps a full snapshot 20×/sec for a turn-based game whose own sim
docs say `step()` changes nothing; Hollow calls `getSnapshot()` 8× per tick to read one integer; Citadel
re-runs the 17-scan assignment ladder per idle villager per tick and rebuilds all 36,864 walkable cells per
placed tile; Hollow's home-footprint list and chronicle both grow unbounded.

**Vetting notes — three dropped:**
- *Citadel MP command validation (no input checks → process crash).* Real code, but `@citadel/server` is
  deprecated per [decision #21](wiki/citadel-decisions.md) and documented as unmaintained with nothing
  running it ([citadel-mp-deprecated.md](wiki/citadel-mp-deprecated.md)). Not worth a spec; it is a
  precondition for any MP revival, recorded in Watch.
- *`World.query()` cache-key allocation* (spread+sort+join on every call, 261 call sites). **Measured: 18 µs
  per tick**, ~0.04% of the 50 ms budget. Not worth doing — recorded so nobody "optimizes" it later.
- *Stale `packages/` workspace entries in the lockfile.* `npm ci --dry-run` exits 0; inert.

**Watch (named, not spec'd):** `RunRegistry`'s `host: null as unknown as SimHost` placeholder (safe today,
type-system no longer protects the invariant) · Citadel's `[1,2,4]` speed list duplicated across two UI files
· the day/night wash colour asserted only as `/^#[0-9a-f]{6}$/`, so a channel swap or reversed lerp would pass
· no `engines` field or `.nvmrc` despite README's "Node 20+" (Docker pins node:24, `@types/node` is 25) ·
`@tool/world-preview` declares an unused `@farm/client` dependency · Citadel MP validation (above) · 9 root
`package.json` scripts CLAUDE.md never documents, including the whole docs-site and packaging path.

**One corpus correction.** [wiki/performance.md](wiki/performance.md) states `@farm/sim-core`'s
`isolate: false` has its "module-state safety rationale in the file" — it does not; that config carries no
comment at all. The setting is still believed deliberate and measured (don't re-split the shared runs), but
the reasoning lives only here and in that page, not at the call site.

## [2026-08-23] incident | The WebGPU-fossil comments hid a live render bug — Citadel's translucent quads were opaque

Picked up the residual flagged in the previous entry: ~10 source comments justified live behaviour
on the authority of deleted `webgpu/` files. Verifying the load-bearing one against the real backend
found the comment right and the **code** wrong.

**The bug.** Citadel authors flat ground quads by packing opacity into the tint
(`packTint(hex, alpha)` → `0xRRGGBBAA`). The engine's `tintFloats`
([webgl2/renderer.ts](../engine/core/src/render/webgl2/renderer.ts)) takes RGB from the tint and
**alpha from the sprite's own `alpha`** — by design, one place owns opacity. But
`isoFlatSprite` and `quadToSprite` both hardcoded `alpha: 1`, so every quad authored translucent
rendered **fully opaque**: placement ghost, drag-paint preview, building footprint shadows, the
cluster/selection diamond, the mood glow, night light pools, fire glow. The `fx/diamond` frame is
opaque white, so nothing else softened it. It was equally broken on WebGPU, so this is not a
migration regression — it predates it.

**Why the suite was green:** the render tests asserted `tintRgba`, the value that never reaches the
GPU — a textbook weak assertion. Brief 105's crowd-dim note (*"apply it as the sprite's own alpha,
the tint's alpha byte is discarded"*) was the clue nobody generalised.

**The fix** — `spriteAlphaOf(tintRgba, baseAlpha)` in
[render/quads.ts](../games/citadel/client/src/render/quads.ts), applied in both quad→sprite helpers,
so a tint's alpha byte is lifted onto the sprite and composes with any explicit alpha. A 0xff tint
multiplies by 1, so roads, bridges and every opaque quad are byte-identical. Four new tests assert
the **sprite** alpha; three of them **fail on the pre-fix code** (verified by reverting). Gates:
`@citadel/client` **553/553**, `@engine/core` render+render3d+layering **354/354**, workspace
typecheck **19/19**. Sim untouched — render-only, no determinism exposure. Folded into
[citadel-rendering.md](wiki/citadel-rendering.md) with the standing rule.

**Owed: a real-browser pass.** Several Citadel surfaces now look different (correctly, per their own
comments), and this session cannot see them.

**The comments themselves.** Three claims re-verified against
`engine/core/src/render/webgl2/renderer.ts` and rewritten: the wash and weather channels behave as
documented; the **overlay channel no longer does** — `atmosphere.ts` still said `OverlayFn` is
"NEVER invoked — a NO-OP", but WebGL2 runs it through `OverlayLightPass` (that no-op was the bug
that kept Farm's night lighting dark). Citadel's light pool stays on sprite quads, now recorded as a
choice (they y-sort against buildings; a full-screen additive composite cannot) rather than a forced
workaround. Four flatly false comments fixed: `render3d/index.ts` claimed `./webgpu/**` "still
compiles"; Hollow's and MateQuest's `vite-env.d.ts` carried orphaned WGSL paragraphs with no
declaration attached (MateQuest's also claimed the client "requests the `canvas2d` backend" — that
option no longer exists); `overlay-2d.ts` cited a corpus brief path deleted with the WebGPU wave.
The remaining ~45 `../webgpu/*` mentions are genuine port provenance and were **kept** — one note at
each backend's entry point now says they are git history, not paths to open, which is cheaper and
more honest than 45 edits. `tintFloats` itself now documents the contract at the point of the trap.

## [2026-08-23] lint | Findings pass — the project codegraph skill removed, and the docs that overclaimed

Follow-up to the 0.29.0 adaptation, on the user's instruction to drop the duplicated skill and fix the
findings it surfaced.

- **`.claude/skills/codegraph/` deleted.** The personal `codegraph` skill carries the method; what the
  project copy uniquely held — the measured envelope and the MCP/worktree wiring — is folded into
  [wiki/code-graph.md](wiki/code-graph.md), and [routing.md](routing.md) now points there.
  The trade-off, stated plainly: corpus-flow §0b wants a *project* skill so the numbers load
  automatically with the repo, whereas the wiki page only loads when an agent goes looking. The
  routing table is what closes that gap, so keep the question→layer row pointed at the page.
- **The envelope was stale and is now re-derived.** It was measured when this was a two-game repo:
  **18** symbol names collided across games; with Hollow and MateQuest there are **36**
  (`APOLLO`, `AudioPlayer`, `DayPhase`, `Inventory`, `PanelPrefs`, `RunDescriptor`, `ShockKind`,
  `Skills`, `personalityRegistry`, … alongside the original list). The re-derivation script in the page
  now loops all four games. The `createRng` 16/42 figure is 2026-07-09 and explicitly marked not re-run.
- **The dependency rule was enforced for one game out of four.** `CLAUDE.md` and the corpus both said
  "a layering test enforces it", but `games/hollow/sim-core/src/layering.test.ts` scanned **only**
  `games/hollow/` + `tools/hollow-sim/` — its own header admitted "no repo-wide layering test existed".
  Farm↛Citadel, Citadel↛Farm, anything↛MateQuest and *engine↛any game* were enforced by review alone.
  Replaced with [engine/core/src/layering.test.ts](../engine/core/src/layering.test.ts): path-scoped
  like the palette guard (which sets the precedent for an engine-side test that reads game sources as
  text without importing them), covering all four games plus the five tools mapped to the game each
  drives, tests included, with a tripwire so an emptied scope fails loudly instead of passing on
  nothing. Verified **red before green** — a probe file importing `@farm/sim-core` from
  `games/mathquest/` fails it with the exact path — then green on the real tree, 2/2, typecheck clean.
  The Hollow-only test is deleted. **Zero real violations exist today**; the rule was being followed,
  it just was not being checked.
- **Four-game drift in live pages.** [architecture.md](wiki/architecture.md)'s workspace tree listed
  only Farm and Citadel and said "the two games never import each other" — Hollow, MateQuest and
  `@tool/hollow-sim` added, the rule restated for four stacks, the layers diagram labelled as the Farm
  stack, and the `farm-valley` package fossil corrected to `@farm/client`.
- **`@engine/ui` is used by three games, not four.** `CLAUDE.md` and [engine-ui.md](wiki/engine-ui.md)
  both claimed all four; **Hollow's client does not import it at all** (its deps are `@engine/core` +
  `@hollow/sim-core`, 0 files matching). engine-ui.md also still said "two different palettes" — it is
  three (EDG32 / Apollo-46 / Resurrect-64) — and claimed `@engine/ui` is missing from the root
  `CLAUDE.md` layout table, where it has since been listed. All corrected.

`bash corpus/lint.sh` clean. Nothing committed.

**Left open, deliberately:** ~10 source comments still cite the deleted `webgpu/` / `canvas2d/`
backends (e.g. `games/citadel/client/src/render/atmosphere.ts:10-11`,
`render/weather.ts:14`, `render/citadel-renderer.ts:781`, plus port-provenance notes under
`engine/core/src/render/webgl2/`). Three of them justify **live** behaviour on the authority of a file
that no longer exists — notably the claim that tint alpha is discarded, which needs re-verifying
against WebGL2 before the comment is rewritten. That is a code-reading task, not a doc edit.

## [2026-08-23] maintenance | Adapted the repo to personal-skills 0.29.0 — glossary layer, routing spine, codegraph wiring

The skill library the corpus workflow rides on (`my-personal-skills`, now **0.29.0**) grew a
domain-modeling layer, a wider intent spine and a stricter code-graph contract. Brought the repo up to
it — four changes, no code touched:

- **New [wiki/glossary.md](wiki/glossary.md)** (corpus-flow §9). One canonical name per concept, each
  with the synonyms it displaces: corpus/process terms (**spec** vs **brief**, **gate**, **chunk**,
  **lane**, **wave**, **baseline**), engine/sim terms (**tick** vs **frame**, **day**, **snapshot**,
  **sim host**, **tile feature**, **palette role**), and per-game nouns. Two findings fell out of
  writing it: **"chunk" now has exactly one live sense** — the dispatch unit — because engine brief
  07's chunked tile layer did not survive the WebGL2 migration (no `chunk` anywhere in
  `engine/core/src/render`); and **"villager" has two** (a Citadel worker, a Hollow inhabitant), both
  real in code and neither worth renaming, so the corpus rule is to qualify it with the game and never
  write it bare cross-game. `corpus/CLAUDE.md` gained the §9 rules — when a term earns an entry, the
  three-part test a `decisions.md` entry must pass, and the standing note that an **undefended
  decision (no *why*) is a lint finding**.
- **[routing.md](routing.md) rewritten to the 0.29 intent spine** — audit→`improve`, domain→§9,
  research/design gates, strict review, docs/diagram lanes — plus an explicit
  **skill-contract-deviation table**. That table is the load-bearing part: `improve` and
  `plan-split-dispatch` both write new work into `corpus/briefs/todo/`, which **does not exist here**
  (the queue is `corpus/todos/`, `briefs/` is a closed archive) and `improve` opens
  `corpus/wiki/index.md`, which is `corpus/index.md` here. Also recorded the dispatch **review gate /
  verify gate / ruling ledger**, the no-fable-subagent rule, and that the *only* HTML/CSS surface in
  the repo is `docs/` — the game UI is `@engine/ui` under a locked palette, so the web-design skills
  do not apply to it.
- **Code-graph layer was dead and is now wired to be revivable.** There is no `.codegraph/` on this
  machine at all, so every structural question has been silently falling back to grep+read fanout
  since the index was lost. [.mcp.json](../.mcp.json) now registers
  `codegraph serve --mcp --no-watch --path ${CODEGRAPH_INDEX_PATH:-.}` (probed against 1.3.1 —
  initializes correctly): `--no-watch` because the watcher is unreliable under WSL2, and the
  env-overridable path so **worktrees share the main checkout's index** instead of each re-indexing.
  Added `npm run codegraph:init` / `codegraph:sync` so the rebuild is one line. The wiring and the
  silent-failure mode are documented in [wiki/code-graph.md](wiki/code-graph.md), which is now the
  single home for this layer (the duplicate `.claude/skills/codegraph/` project skill was removed the
  same day — see the next entry). **The index itself still needs building** — `npm run codegraph:init`.
- **Docs site** picks the glossary up automatically (`sync-corpus.mjs` discovers `wiki/*.md`); added
  its sidebar entry and fixed the site description, which still said "two-and-a-bit games".

`bash corpus/lint.sh` clean. Nothing committed.

## [2026-08-18] maintenance | Corpus audit — the queue was fiction, 452 links were dead, and the wiki still described a two-game WebGPU repo

Asked to make the corpus contain only what is relevant to this repository. Nothing foreign was in
it — no other project, no stray notes. The problem was **staleness presented as current**, in four
distinct shapes:

**1. A work queue that was fiction.** `todos/` held 29 files; the trackers inside them recorded 24 as
done and verified. Moved those to `todos/closed/`. The queue is now 5 files and every one is real:
hollow-13 (LLM seam, genuinely queued), engine-ui item 2 (deferred), two BUILD-STATE trackers, one
design-of-record. `hollow-08` got a supersession note — it shipped as specified, then the WebGPU
backend it built was deleted; its 3D-seam *design* still holds, its API does not.

**2. 452 dead links, all from directory moves.** Every one repaired and verified to resolve at its
new target. `lint.sh` never saw them: it checked only `wiki/*.md` and only `../`-prefixed links, so
`index.md` had been carrying dead `todos/` links unnoticed. Now it resolves **every** relative link
in the corpus and holds live pages to 100%, while counting archives' decayed *code* references
separately (a frozen spec naming the pre-2026-07 `packages/` layout or a deliberately-deleted
`webgpu/` file is correct as history) — but archives' *corpus-doc* links still have to resolve,
because those stay ours to fix. Mutation-tested all four branches. 227 archival, 0 broken.

**3. Claims a reader would act on.** Four games, not two (`index.md`, `routing.md`, `corpus/CLAUDE.md`,
and the root `CLAUDE.md`/`README.md`). MateQuest documented as "PRE-BUILD … no code exists yet" while
`games/mathquest` ships 45 files and `npm run mathquest` runs it. `shader-ideas.md` half-migrated —
link targets repointed to `.glsl` but the prose still said "we write WGSL" and every link *text* still
read `*.wgsl`, so each reference contradicted the file it pointed at. `asset-pipeline.md`'s atlas
conclusion was **inverted**, not merely dated: it argued atlasing matters less than on WebGL because
there is "no explicit draw-call batching to preserve" — true of Canvas2D, but `WebGl2Renderer` keeps
one sprite group per atlas texture, so the sheet split now sets the frame's draw-call count. Plus the
Canvas2D box in the architecture diagram, the renamed `Canvas2dSprite.z`, Hollow's `scene3d.wgsl`
paths, Citadel's cleared "WebGPU cannot render headless" blocker, `decisions.md`'s "migration in
flight", and a superseded Worker bullet still naming `games/farm/client/src/worker/` (brief 115
renamed it `net/`).

**4. Two copies of every page description, drifting.** `index.md` and `corpus/CLAUDE.md` both said the
catalog is *generated* from each page's `summary:` and told you not to hand-edit it — while **21 of 28
lines had drifted from it.** That is exactly how a "WebGPU-only render path" line outlived the page
that already said WebGL2. The catalog is genuinely hand-authored (it adds the per-game grouping and
trims for triage), so that is now what it says, with the rule that it may be *shorter* but must never
*contradict*, and `lint.sh --index` prints the derived version to diff against. Also corrected 13
`updated:` dates that understated when their page last changed.

**Left alone, deliberately:** the archives' 227 historical code references (correct as history); the
seven oversized wiki pages (a standing advisory, and splitting `status.md` is its own job); and
`log.md`'s non-chronological tail. **Adjacent fixes outside `corpus/`,** because they contradicted the
corpus they route into: the root `CLAUDE.md` (two→four games, missing Hollow/MateQuest workspaces +
commands + palettes, the `worker/`→`net/` rename, `deliberate.ts`'s real path, and the WebGL2-only
convention, which was documented nowhere) and `README.md` (still advertising "a Canvas 2D renderer",
and calling `build-wasm` one-time-required when the artifacts are committed).

## [2026-08-18] migration | WebGL2-only render backend — SHIPPED, merged to main

All 13 briefs done. `render/canvas2d/`, `render/webgpu/` and `render3d/webgpu/` are deleted;
`@webgpu/types` (16 package.json + 16 tsconfig `types` arrays) and `wgsl_reflect` are gone. One
backend: `render/webgl2/` (2D) + `render3d/webgl2/` (3D). Design of record + full build log:
[todos/closed/2026-08-18-webgl2-00-BUILD-ORDER.md](todos/closed/2026-08-18-webgl2-00-BUILD-ORDER.md),
[todos/closed/2026-08-18-webgl2-BUILD-STATE.md](todos/closed/2026-08-18-webgl2-BUILD-STATE.md).

**Verified in a real browser** (all four games, not just tests): Farm, Citadel, MateQuest, Hollow.
MateQuest mattered most — it was the only game previously on Canvas2D, so it moved onto a GPU
backend for the first time rather than between two.

**Six bugs found, every one invisible to the test suite:**
1. **Farm's night lighting had never rendered.** The WebGPU backend took `endFrame`'s `OverlayFn` as
   `_overlay` and never invoked it. Found by grepping for real callers while deciding whether to keep
   the parameter. Now honoured (offscreen 2D bake → additive full-screen quad, after sprites, before
   the wash). Third instance of this project's recurring wired-but-inert pattern.
2. **A static renderer import broke every Node consumer** — `ERR_UNKNOWN_FILE_EXTENSION` on `.glsl`
   killed both servers and all headless tools while typecheck and 689 tests stayed green. The old code
   avoided it via a dynamic `await import()` and nobody had written down why. Now documented in code.
3. **Hollow's 3D demo gated on `navigator.gpu`** — after the port it would have refused to start on
   exactly the browsers this migration exists for.
4. **`mat4.perspective` targets WebGPU's z∈[0,1]** while GL wants [-1,1]; half the depth buffer went
   unused. Fixed in the vertex shader, never in the shared matrix code.
5. **The palette guard read GLSL `#define` as a colour** (`#def` is valid hex).
6. **The GLSL lint read comments**, flagging prose as reserved words and colour literals.

**One suspicion that was wrong, recorded so nobody "fixes" it:** an 11:13 PM night frame still looked
bright, which read like a dead day/night wash. Measuring pixels showed every region shifting toward
`EDG.slate` — spring night is slate at alpha 0.3, a moonlight tint, not a blackout. The wash is fine.

**Perf:** `ui.flush` **3.49 ms mean at 7,272 quads** (bar was ~5 ms at ~2,000), so the brief-118 tint
cache survived — it lives in the CPU rasterizer, which the swap never touched. **fps is not yet
measured**: every reading came from headless Chrome on SwiftShader, where absolute fps is meaningless.
A real-GPU `?profile` export is still outstanding.

**Both open visual checks closed the same day.** A throwaway probe harness (real `createRenderer` +
`endFrame`, real `makeLightOverlay`, no mocks) confirmed: rain renders as pale slanted streaks and snow
as round dots (442 drops / 447 frames, no GL errors), and **Farm's night lighting renders — proved by
A/B**, since the identical frame with the `OverlayFn` omitted is empty. The earlier "no rain visible in
Farm" note was art, not a defect: Farm draws rain as `EDG.skyBlue` at alpha 0.5, near-invisible over
blue water at the establishing zoom. Technique worth reusing: tiny page under the client's Vite root,
real code, contrasting clearColor, **and a control shot with the feature off** — the A/B is what makes
it evidence instead of an impression.

**Context-loss recovery also landed** ([closed brief](todos/closed/2026-08-18-webgl2-followup-context-loss-recovery.md)),
closing the one genuine regression the migration introduced. WebGL2 contexts are lost routinely and
WebGPU never exposed us to it; a restored context returns the same `gl` object but every GPU resource is
dead and unreadable, so recovery is **rebuild + replay**: retain the CPU inputs, then re-create the ten
GPU-owned passes, re-upload atlases, and replay the bakes and water state on `webglcontextrestored`.
Mutation-verified — deleting the rebuild fails "renders again after a restore", the black-canvas-forever
symptom.

**The only thing still outstanding is a real-GPU `?profile` reading**, which cannot be taken in this
sandbox (SwiftShader only).

**Stale blocker cleared as a side effect:** `wiki/animation.md` and `wiki/citadel-hud-and-overlays.md`
both deferred in-browser checks because "WebGPU won't render headless on the dev box". WebGL2 does —
those checks are now doable without a human at a real GPU.

## [2026-08-18] decision+plan | WebGL2-only render backend — 13-brief migration planned

User asked what our options were for WebGPU browser compatibility, then chose the maximal one:
**remove Canvas2D, remove WebGPU, switch everything to WebGL2** — all four games including Hollow's
3D. Planned as 13 briefs in 5 waves; **no code written yet**.

**Trigger.** WebGPU ships in Chrome/Edge 113+, Safari 26, and Firefox 141 (Win) / 145 (macOS ARM64),
but **Firefox on Linux is still unshipped** as of 2026-08, Android is in progress, and the
no-hardware-acceleration tail has bitten us twice (the SwiftShader perf red herring, Hollow's
no-adapter sandbox). Both 2D clients hard-forced `backend: "webgpu"`, which makes `createRenderer`
rethrow instead of falling back — so an unsupported browser got a **blank canvas**, a fact Citadel's
`boot.ts` documented and nobody had acted on.

**Feasibility audit (this is why the port is safe, not a leap).** Grepped `\bGPU[A-Z][A-Za-z]+`
across `games/`, `tools/`, `engine/ui`: **zero hits** — the WebGPU surface is fully contained behind
`RendererLike`, so this is engine-internal plus **4 client call sites**. Zero `@compute` shaders.
**Exactly one** WebGL2-incompatible feature in the whole repo: `var<storage, read> materials` in
`scene3d.wgsl`, which becomes a `std140` UBO (`FLOATS_PER_MATERIAL` is 4 = the std140 vec4 stride, so
`packMaterials`' output uploads unchanged). Instancing maps directly (`draw(6, n)` →
`drawArraysInstanced`, `@builtin(instance_index)` → `gl_InstanceID`). The 3D math layer
(`mat4`/`camera3d`/`geometry`/`pick`, 674 LOC) is backend-agnostic and untouched.

**Rejected alternative:** keep WebGPU as a fast path with WebGL2 as the fallback. The 2026-07-09
"passes come in pairs" rule had already drifted with two backends (`setCloudOptions` WebGPU-only;
`OverlayFn` honoured on Canvas2D, ignored on WebGPU). Both asymmetries are now scheduled for repair
(briefs 05, 07) instead of being replicated across a bigger surface.

**Also retired:** Canvas2D's stated justification — "a real, tested second backend for the `node` test
env". Both backends were always tested against **stubs**, so the stub, not the backend, is what makes
`node`-env render tests work.

Plan: [todos/2026-08-18-webgl2-00-BUILD-ORDER.md](todos/closed/2026-08-18-webgl2-00-BUILD-ORDER.md) ·
tracker: [todos/2026-08-18-webgl2-BUILD-STATE.md](todos/closed/2026-08-18-webgl2-BUILD-STATE.md).
`decisions.md`'s Renderer entry is replaced and flagged **ADOPTED, MIGRATION IN FLIGHT** — brief 13
rewrites it in the past tense once the code lands. Note a stale `webgpu-migration` branch exists from
the *previous* migration; this one branches `webgl2-migration` from current `main`.

## [2026-07-23] polish | MateQuest — Triviador-style quiz problem window

Follow-up to the battle scene (user asked to draw on Triviador/Conquiztador). Reworked the
`await_answer` content in `ui/combat-screen.ts` into a quiz-show card: a topic category chip + a big
framed question banner with a topic-coloured header strip (addition=green, subtraction=sky,
multiplication=gold, comparison=pink); choice problems → big colour-framed answer tiles (A/B/C blue/
gold/green) with a **red strike-through on a 50-50'd tile**; typed problems → a big framed answer
readout + a larger tappable keypad; command box centred. **Technique:** a widget button carries no
per-instance colour, so a new `drawFx` post-pass (after `renderTree`) reads the laid-out banner +
choice-button rects and paints the header strip + tile frames/shadows/strike over them — tiles stay
real widget buttons, so a11y/focus + all `combat-screen.test.ts` pass unchanged. **No timer** (a
wall-clock countdown would break determinism; a cosmetic one would be dishonest — the game is
turn-based/untimed). Verified in-browser (typed + choice + 50-50 elimination) via a temporary
`window.__mq` QA hook (auto-solved forward to a comparison fight, removed before commit). Commit
`8465e38`. Gate: typecheck clean, client 67, palette 10.

## [2026-07-23] polish | MateQuest — Pokémon-style combat battle scene

Post-plan visual rework (opus inline, from a user reference image showing the classic Pokémon fight
framing). `ui/combat-screen.ts` + `main.ts`'s combat branch went from a top-left text column to a
full-viewport battle scene: enemy HP window top-left + creature sprite upper-right; Făt-Frumos's HP
window mid-right + his sprite lower-left (diagonally opposed, facing); a full-width command box along
the bottom (turn/result line + action menu / problem+keypad / lifelines / teach / banner). **Key
technique:** the widget tree now lays out FULL-VIEWPORT — `computeLayout(root, 0, 0, theme,
{width,height})`, root `align:"stretch"`, `grow`-spacer rows pinning the HP windows and opening a sky
region — instead of the inset `(24,24)`. A `drawScene` post-pass paints backdrop (sky/clouds/ground/two
grass platforms) + both sprites BEFORE `renderTree` (windows/command box paint over it); HP-bar fills
stay a `drawBars` pass AFTER `renderTree`, now tinting green→amber→red by fraction. **Why a single
full-viewport root (not multi-anchored subtrees):** `hitTest` bails when the point is outside
`root.rect`, so all interactive widgets must live under one root laid out from one origin — hence
"custom-draw the scene, keep the interactive tree as the bottom command box." Every DISPLAY label
stayed a real widget node → a11y mirror + ALL `combat-screen.test.ts` cases passed UNCHANGED (32
combat/sprite, 67 client, 10 palette; typecheck clean). Rect-only + `MATE_PAL` (no WebGPU, no raw
hex). Verified in-browser (action-menu + answer phases + map regression). Commit `c2327fe`. Detail:
[todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md) ("Post-plan
polish log").

## [2026-07-23] build | MateQuest M5 slice 2 — RO/EN i18n toggle (M5 + the whole M0–M5 plan COMPLETE)

The final slice — makes the whole game bilingual (RO default + EN). Dispatched to a Sonnet executor
from brief `todos/2026-07-23-mathquest-M5-i18n-toggle.md`; controller verified + EXTENDED it (the
executor scoped level-up/loot text out per the brief; the controller folded them in so no RO leaks in
EN mode). **LOCKED architecture:** the sim is locale-aware via an `init` option (like seed/mastery),
emits localized text, and toggling RE-INITS the run in the new language (mastery preserved via M4c). New
`sim-core/src/i18n.ts` (`Locale`, `DEFAULT_LOCALE`, `parseLocale`, key `mathquest.locale.v1`). Client
`strings.ts` → `Strings` interface + `STRINGS_RO`/`STRINGS_EN` + `getStrings`; screens take resolved
`Strings` at construction (rebuilt on toggle), map-screen reads it per render; `main.ts` owns the locale
in localStorage, `L` key + a clickable "RO|EN" HUD toggle → persist → rebuild → re-init. Sim content:
generators localize prompt/teach (operands drawn before formatting → locale never changes an rng draw);
`enemyFor(kind,zone,locale)` keeps folklore NAMES, translates epithets, stats unchanged (balance locked
both locales). Controller extension: `Item.nameEn`+`toItemView(item,locale)` and
`describeUpgrade(kind,locale)`+`UPGRADE_TEXT_EN` (loot item names + upgrade text translate too; also
fixed a latent `.map(fn)`-passes-index bug). Determinism contract now (seed, mastery, locale, commands).
In-browser: RO default, `L` flips the whole game to EN (map/combat/loot), "Zmeu pui" stays but epithet →
"the dragon's whelp", persists across reload. Gate: typecheck 19/19; sim-core 306; client 67; palette
10. **🏁 M0–M5 COMPLETE** — MateQuest is a complete playable Romanian-curriculum math roguelike (see the
tracker's "MILESTONE PLAN COMPLETE" section for the full recap + the optional post-plan backlog).

## [2026-07-23] build | MateQuest M5 slice 3 — combat pixel-art sprites (folklore creatures + hero)

Done opus-inline (art needs browser iteration, like all the map visual work). Combat is now a battle
scene instead of bars+text: the enemy creature + the hero (Făt-Frumos) are drawn as procedural
pixel-art. **Approach decision:** the design's "atlas-recipe pipeline" would need a new image/blit seam
in the shared `UISurface` (Farm+Citadel use it) + a tools pipeline — too big; MateQuest's real art
idiom is rect-based procedural pixel art (the whole map is drawn that way), so combat sprites are
composed the same way (rects + triangles + shadow/shading) in a `drawSprites` post-pass like `drawBars`
— NO engine change, NO atlas. New `client/src/ui/sprites.ts`: `drawHero` + 6 folklore creatures
(dragon/balaur/strigoi/varcolac/capcaun/muma), `ENEMY_SPRITE_DRAW` registry, all `MATE_PAL`-pure.
`combat/types.ts` `EnemySprite`+`EnemyView.sprite`; `run/enemies.ts` roster/archetype carry a sprite id
(`enemyFor` returns it; stats still spread from `ENEMY_ARCHETYPES` so balance is untouched);
`combat.ts` copies it into the snapshot; `combat-screen.ts` `drawSprites` (enemy upper-right scaled by
maxHp, hero lower-left), called from `main.ts` after `drawBars`. QA via a dev-only `window.__mqSprites`
overlay sprite-sheet (removed before commit) — redrew dragon+balaur after first pass, then verified the
real in-combat scene. Added `sprites.test.ts` (registry completeness + palette purity). Determinism
unaffected. Gate: typecheck 19/19; sim-core 280; client 45; palette 10. Reusable technique noted in the
tracker (rect-sprites post-pass + fake-`{rect}`-surface QA sheet). Next: **M5 slice 2 — RO/EN i18n
toggle** (the last slice → completes the milestone plan).

## [2026-07-23] build | MateQuest M5 slice 1 — Romanian-folklore theming (zone enemy roster + Făt-Frumos)

M5 (theme/art/i18n, the last milestone) sliced 3 ways — user picked **folklore theming first**.
Dispatched to a Sonnet executor from brief `todos/2026-07-23-mathquest-M5-folklore-theming.md`,
controller-verified (gate + code read for balance-preservation & zone-mapping invariants + an in-browser
fight). Made the enemy roster vary by the map's 4 zones with authentic RO-folklore names + epithets and
named the hero **Făt-Frumos** — **flavor only, balance byte-identical**. `run/map.ts` gained `Zone` +
`zoneForRow` (reproduces the client's rows→thirds+boss split exactly) + `MapNode.zone`; `run/enemies.ts`
gained a name/epithet `ROSTER` (kind × zone) + `enemyFor(kind, zone)` that spreads
`ENEMY_ARCHETYPES[kind]`'s exact stats (hp/intent unchanged → winnability tests pass unchanged) and
adds a `title` epithet; `chooseNode` calls `enemyFor(node.type, node.zone)`. Roster: combat Zmeu
pui/Strigoi/Căpcăun, elite Muma Pădurii/Vârcolac/Balaur, boss Zmeu bătrân. Client: hardcoded "Warrior"
→ `STRINGS.heroName`; enemy epithet line under the name. No new fork (pure functions of kind/row).
In-browser: forest fight showed "Zmeu pui" + "puiul balaurului" + hero "Făt-Frumos". Gate: typecheck
19/19; sim-core **280**; client **43**; palette **10**; scope `games/mathquest/**`. Full detail:
[todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md) (M5 slice 1
section). Next: **M5 slice 2 — RO/EN i18n toggle**, then slice 3 (authored pixel art).

## [2026-07-23] build | MateQuest M4c — persistent per-topic mastery (M4 COMPLETE)

Final M4 slice + the game's FIRST cross-run persistence. Dispatched to a Sonnet executor from brief
`todos/2026-07-23-mathquest-M4c-persistent-mastery.md`, controller-verified (gate re-run + code read
for the persistence-boundary/fold/gate invariants + an in-browser localStorage round-trip across a page
reload — the real proof). **Load-bearing architecture:** the sim runs in a Web Worker with NO
`localStorage`, so the MAIN THREAD owns persistence — `main.ts` reads the save → `parseMasteryStore` →
posts `init {seed, mastery}`; the sim echoes `RunView.mastery` per snapshot; `main.ts` writes it back
on change (try/catch, private-mode-safe). New `run/mastery.ts`: `MasteryStore {version, topics, blueprints}`
(v1, key `mathquest.mastery.v1`), per-topic tiers at [5,15,30] correct → 0..3, `overallMasteryTier`
(0..12), pure `foldTopicOutcomes`/`parseMasteryStore` (validate-or-reset), 4 blueprints (one/topic,
unlocked at tier 2). Combat reports `CombatResult.topicOutcomes` (skip adds nothing); driver folds on
EVERY fight end (win OR loss — survives death) before the loss-return, and does NOT reset mastery in
`newRun()`. **Elite gate:** `generateMap(rng,{eliteUnlocked})` — the hard fork only generates at
`overallMasteryTier >= ELITE_UNLOCK_TIER(2)` (default true keeps map tests byte-identical; gate is at
GENERATION so a run is never soft-locked). **Blueprints** widen `rollLoot`'s BETTER pool
(`rollLoot(rng,tier,extraPool=[])`). Determinism: NO new fork — mastery changes fork INPUTS only;
contract is now (seed, mastery, commands). **In-browser:** fresh player → "Măiestrie: 0/12" + no elite;
solved 1 subtraction + 2 comparisons → won → `localStorage` held EXACTLY those per-topic counts; seeded
a high store + reloaded → HUD "8/12" AND the elite node appeared on the same seed (mastery drives map
gen). Gate: typecheck 19/19; sim-core **267**; client **41**; palette **10**; scope `games/mathquest/**`.
**M4 is COMPLETE** (M4a stats + M4b lifelines + M4c mastery). Full detail:
[todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md) (M4c section).
Next: **M5 — theme, art, i18n** (the last milestone: folklore skin + authored pixel art + RO/EN toggle).

## [2026-07-23] build | MateQuest M4b — math lifelines (hint / 50-50 / skip)

Second M4 slice. Dispatched to a Sonnet executor from brief `todos/2026-07-23-mathquest-M4b-lifelines.md`,
controller-verified (gate re-run + code read for the two load-bearing invariants + a full in-browser
drive of all three lifelines via the agent-browser MCP). Three consumables spent during `await_answer`
on the current problem: **hint** (reveal the existing `teach` worked step; still solve + earn XP),
**fifty** (disable one WRONG choice on a comparison problem, 3→2; no-op + no-charge on typed), **skip**
(auto-land the pending action as if correct but for 0 XP; a killing skip-Attack ends the fight with no
enemy turn). Charges start from `STARTING_LIFELINES = {hint:1,fifty:1,skip:1}` and top up from 3 new
pure-lifeline loot items; all reset on `newRun()`. New `run/lifelines.ts`; `Combat.useLifeline(kind):boolean`
(driver spends a charge only when it returns true); `CombatSnapshot.hint`; choice `ProblemView.disabledChoices`
(only ever NON-answer indices — non-leak holds); `Item.lifeline?`; driver `useLifeline` command +
`RunView.lifelines`; worker `use-lifeline`; combat-screen lifeline bar + hint line + choice greying.
**Determinism:** the only new fork is `rng.fork("fifty")` on the COMBAT rng inside `useLifeline` — the
driver fork order is untouched; a fight that never uses a lifeline is byte-identical to M4a (never
consumes `"fifty"`, `disabledChoices:[]`, `hint:null`). **In-browser:** hint revealed "Indiciu: 5 - 2 = 3";
skip dropped Zmeu pui 24→16 with no solve; on "Compară: 10 și 7", 50-50 greyed `=` (a wrong option),
leaving `<`/`>` — answer `>` preserved; per-kind disable logic (out-of-charges / fifty-on-typed /
already-used) all correct. Gate: typecheck 19/19, sim-core **214**, client **39**, palette **10**; scope
`games/mathquest/**` only. Full detail: [todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md)
(M4b section). Next: **M4c — persistent per-topic mastery** (first cross-run localStorage persistence).

## [2026-07-23] build | MateQuest M4a — in-run progression + loot/equipment

M4 (progression & loot) sliced into **M4a** (in-run XP/level-up + loot stat bonuses), **M4b** (math
lifelines), **M4c** (persistent mastery). **M4a done** — dispatched to a Sonnet executor from brief
`todos/2026-07-23-mathquest-M4a-progression-loot.md`, controller-verified (gate re-run + code read for
determinism/non-leak + a full in-browser playthrough driving two fights). Added `run/progression.ts`
(XP curve + 4-upgrade pool) and `run/loot.ts` (tier-weighted item pools, `StatBonuses`); combat gained
`mods` (zero-default ⇒ M1–M3 parity) + `xpEarned`; the driver gained `level_up`/`loot` modes and a
`proceed()` win→level-up→loot→map state machine; client got two widget-tree screens + a HUD readout.
Determinism preserved (new `levelup`/`loot` forks placed after the existing ones). Verified in-browser:
XP scales by grade, level-up + loot screens render, stat bonuses fold in + display, sequencing correct.
Gate: typecheck 19/19, sim-core 179, client 26, palette 10. Commit `8c9f722` (+brief `fcae576`,
+corpus `2f2760c` for the M3.4 log). Next: **M4b — math lifelines** (hint / 50-50 / skip).

## [2026-07-23] build | MateQuest M3.4 — top-down 2.5D map + Farm/Citadel-style terrain

Map visual polish arc (all `games/mathquest/client/src/ui/map-screen.ts`, opus inline, each pass
verified in-browser via the agent-browser MCP). The map went from a side-view scenic diorama to a
**top-down 2.5D** plane (footpath lies ON the terrain and winds; upright billboard scenery with
shadows) after a **projection-study artifact** let the user choose top-down over isometric (iso fights
the axis-aligned-rect-only `UISurface` — no polygon/diamond fills). Added **zone-specific paths**
(dirt / cobble / wooden boardwalk / obsidian). Terrain composition, after a "too random-pixelated"
correction, now **matches how Farm/Citadel actually compose terrain**: one solid hillshade-banded tone
per 24px cell (base dominates) + ~1 chunky slope-biased speck — NOT a per-tile dither field. Kept
domain-warped height + a moisture field + wavy zone seams from a terrain-gen research pass (Red Blob
Games / Quilez / Jiménez / noiseposti.ng). Ground is built once and cached (no per-frame noise cost);
the engine-idiomatic `renderer.bakeStaticLayer` offscreen bake is noted as the future perf lever but
not wired (UISurface exposes no raw ctx / image blit). Commits `8ba5b40` → `36ff94f` → `15da63f` →
`2cbb7fa` → `1715b08` → `fbc475e`. Full detail: [todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md) (M3.4 section). Next: **M4 — progression & loot**.

## [2026-07-21] design | MateQuest — new (FOURTH) game: Romanian-curriculum math roguelike (design-of-record v0.1, pre-build)

A new game seeded this session: **MateQuest** — an educational math roguelike on the shared engine,
aligned to the Romanian *programa școlară* (grades I–VIII). Design settled via a `grill-me` interview
after a short web-research pass; **no code yet**. Design-of-record: [wiki/mathquest-overview.md](wiki/mathquest-overview.md);
build plan + milestones: [todos/closed/2026-07-21-mathquest-BUILD-STATE.md](todos/closed/2026-07-21-mathquest-BUILD-STATE.md).
- **Pillar:** *solving the problem IS the combat action* (Raizada's "we need better math games" — avoid
  the Prodigy toll-gate failure mode). Pokémon-style Attack/Heal/Shield menu + Slay-the-Spire turn
  stakes: choose an action, solve a curriculum problem to make it land (wrong = fizzle), enemies
  telegraph & hit on their turn, HP bar, enough wrong answers = death.
- **Locked design:** party of 3 (Warrior = you & only solver in v1; Archer + Mage auto-battle); mixed
  input (typed for computation, MC for concept/geometry); wrong → teach-card + re-queue; branching
  node map with easy/hard bifurcations; two-layer progression (in-run XP + persistent per-topic
  **mastery**); soft-roguelike (wipe → home, keep mastery + blueprints); loot = combat bonuses **+ math
  lifelines** (hint/50-50/show-step/skip/+time); **bilingual RO/EN**; **Romanian-folklore** theme
  (Zmeu/Balaur/Muma Pădurii). Difficulty = grade, player-chosen via hard branches.
- **Considered & dropped:** Mewgenics-style breeding/genetics (replaced by fixed 3-class party + loot);
  reusing EDG32 (chose a bespoke palette instead).
- **Tech:** new `games/mathquest/{sim-core, client}`, sim in a Web Worker (Citadel pattern), no server;
  **deterministic procedural problem generators** via seeded `Rng`; reuses `@engine/core` + `@engine/ui`;
  **fourth palette scope — Resurrect 64** (`MATE_PAL.*`, per-scope palette-guard test).
- **Next:** confirm name/branch, then `plan-split-dispatch` from M0 (scaffold) → M1 (turn-combat loop,
  one hardcoded problem) → M2 (problem-generator seam, grades I–IV) → M3 (map/runs) → M4 (mastery/loot)
  → M5 (folklore art + RO/EN).

## [2026-07-21] build | Hollow — hollow-15 "Mortality & Care" COMPLETE (starvation death · corpses · graveyard/grave-digger · disease · medic)

Death now has consequences + a care economy (design-of-record + decisions in
`todos/2026-07-21-hollow-15-mortality-and-care.md`; folded into `wiki/hollow-overview.md` "M6").
Sim-core complete + headless-verified by the controller (opus); render dispatched to a Sonnet subagent
(Chrome-gated visual). Designed with the user via one `AskUserQuestion` round (3-day starve = 3 in-game
days; disease 10%/day recoverable; authored graveyard tile + new job roles) + a mid-turn medic addition.
- **Starvation lethal in 3 in-game days.** The death path already existed (`family/lifecycle-system.ts`)
  but defaulted to a huge 3000 raw ticks; bootstrap default is now `STARVATION_DEATH_DAYS(3) *
  ticksPerDay`, overridable via `starvationDeathTicks`. Legacy `scarcity` test pinned high, `family`
  test pins `diseaseInfectProbPerTick:0` — both isolate what they measure (the user accepted this).
- **Corpses persist (architectural change).** `handleDeath` spawns a `Corpse` on its OWN entity
  (`{id, corpse}`, no agent/needs → invisible to every living-agent query) instead of a silent despawn,
  and releases a body a dying grave-digger was carrying. New DeathCause `"disease"`.
- **Graveyard + grave-digger + rot→disease + medic.** Authored `GRAVEYARD_TILE` (offset +12,+12 from
  hearth). New `grave-digger` role (collect→carry→bury, `buriedCount++`) and `medic` role (treats ≤3
  patients/day, nearest sick-untreated; drops recovery 5→2 days). Unburied body rots after 2 days,
  infects within radius 2 at 0.008/tick; 10%/day mortality (treatment-independent). Two new stages
  `DISEASE` (before LIFECYCLE, sets `pendingDeathCause` so disease deaths use the one corpse-spawn path)
  + `CORPSE` (after); care verbs in a new `HollowCareActSystem`. Two unconditional rng forks appended
  after `shock` (`disease-spread`, `disease-mortality`) — byte-determinism preserved (test passes).
- **Emergent balance tuning (headless probe, seeds 7/101, 2000t).** First cut nearly wiped seed 7
  (leaderless-during-outbreak → 0 grave-diggers → 171 unburied → runaway plague). Fixes: (1) care demand
  reaches EVERYONE (loners too — burial is survival, not politics); (2) grave-digger demand out-bids
  medic (bias 0.7 vs 0.6, corpse target 4 so routine churn still leaves medics work — burial removes the
  SOURCE, treatment only mitigates); (3) softer infection + graveyard moved out of the far corner. Result:
  both seeds bounded, disease a controlled endemic (~7–10 deaths vs ~370 old-age), grave-diggers +
  medics + infections + recoveries all fire. This is the "verify integration, not just green tests" step.
- **sim-core: 228 tests green** (40 files; +15 `mortality.test.ts`, +1 `mortality-emergence.test.ts`;
  guarded `scarcity`/`family`; observe `deaths_disease_window` column + `ONT_MORTALITY` chronicle events).
  Whole-package typecheck clean. ⚠️ full-parallel vitest flaps on this constrained hardware — run
  `--no-file-parallelism`.

## [2026-07-21] build | Hollow — hollow-14 "Daily Life" COMPLETE (jobs, routine, hearth, rare interaction)

A deliberate GAMEPLAY pivot re-texturing the social sim, designed with the user via two grilling rounds
(design-of-record in `todos/2026-07-17-hollow-14-daily-life.md`): **leader-assigned jobs · diurnal day ·
rare/private interaction · one central hearth everyone gathers at**. Five Sonnet chunks, controller-
verified + committed each; folded into `wiki/hollow-overview.md` "M5" + BUILD-STATE.
- **14a** (`19fa2dc`) pure `dayPhase` clock + in-game day 20→200. De-risk: life constants are RAW ticks,
  so a longer day preserves the saga WITHOUT retuning the bistable population constants.
- **14b** (`48240fd`) `occupation` component + a JOBS stage where the hollow-12 leader assigns roles by
  aptitude+demand (loners self-assign); gatherers produce into the community stockpile. Population-
  stability test still passes with jobs active.
- **14c-1** (`d404d3e`) `HEARTH_TILE` + phase-gated routine (gather→hearth, sleep→disperse) via tick/
  ticksPerDay threaded into deliberation; belonging renews by HEARTH ATTENDANCE not membership.
- **14c-2** (`53f78fd`) — make-or-break: rare/private social throttle (cooldown + household/close-tie
  gate; broad mixing only at the hearth). Insight: **trust is proximity-driven, not verb-driven**, so
  the throttle is safe for community formation; a weak `TRUST_GATHERING_DELTA` (1/10th) stops the hearth
  from fusing the town into one community.
- **14d** (`8382a8e`) render-only: glowing emissive hearth, day/night wash synced to the SIM day so dusk
  coincides with the convergence, `J`-toggle job cues. Visual Chrome-gated.

**Controller's independent emergence verification** (own headless run, seeds 1/33, 2000t): interaction
volume down ~6–66×; governance (635–674 events) + feuds (start AND reconcile) still fire; communities
always emerge. Green: sim-core 212 + tool 26 + client 279 + palette guard; whole-workspace typecheck 17/17.
**User-accepted KNOWN TRAITS (not bugs):** (1) communities tend to MERGE into one cohesive village over
time (inherent to one shared hearth) — accepted as on-theme; (2) bounded non-lethal chronic hunger on some
seeds (routine funnels foraging) — a food-economy balance item. Next: hollow-13 (LLM rationalizer seam);
the hearth gives it a natural stage.

## [2026-07-20] feat | Engine — generic dynamic-collision module + Hollow render adoption (`ef57246`)

New `@engine/core/collision` subpath (generic, deterministic, no game/WebGPU import) — the
moving-body complement to the STATIC `placement/OccupancyGrid`: `SpatialHash` broad-phase
(ascending-id `queryRadius`), `circlesOverlap`/`aabbOverlap` narrow-phase, and `separateCircles`
(iterative relaxation that pushes overlapping circular bodies apart; caller-order-independent via
id-sort; the coincident-center degenerate case — two agents on the same tile — fans out along a
golden-angle axis keyed on the lower id, deterministic + no RNG). Motivated by 3D humanoids clipping
(user saw agents stacking on one tile — the sim steps `gx`/`gy` with no per-agent exclusion).
**Decision (user, 2026-07-20):** build it as a REUSABLE ENGINE module (not a one-off render hack, not
a sim change) — chosen over render-only-hack and sim-side-collision options. Adopted in Hollow
**render-only** (`agent-collision.ts`, radius 0.5 tile): `app.ts` de-overlaps interpolated positions
each frame and draws + pick-bounds off those; never fed back to sim/worker/snapshot, so
byte-determinism is untouched. **Sim-side adoption (agents physically can't share a tile) is a
deliberate future gameplay change — NOT done** (it would break byte-identity + need deadlock handling;
the solver is ready for it). engine 287 + client 258 green; the visual de-clump is WebGPU-Chrome-gated.

## [2026-07-20] fix | Hollow client — perf HUD + chronicle-freeze + graceful no-WebGPU (`8aa7922`)

Pre-deeper-dive stability pass on `@hollow/client`, driven by an agent-browser run (the sandbox
Chrome still has **no GPU adapter** — `requestAdapter()` → null — so the 3D scene stays human-Chrome-
gated, but the DOM/worker surface IS verifiable, and that's where the bugs were).
- **fps/ms perf HUD**: reused the engine `DebugOverlay` (the same counter Farm uses), pinned
  bottom-right, backtick toggle; shows fps/ms/tick/agent-count, fed the render loop's own scene
  build+submit profile (new `Profiler` in `render3d/app.ts` → `getRenderReport()`). Added a generic
  `DebugOverlay.setVisible`. The scene `frame` mean/p95 line only appears in a real-GPU Chrome (here
  the render loop never starts, so `getRenderReport()` is null and only fps/ms/tick/ents show).
- **Chronicle freeze (headline)**: the chronicle appended an UNBOUNDED DOM row per event AND forced a
  synchronous reflow (`scrollTop = scrollHeight`) on EVERY event; cooperation events flood in, so the
  DOM ballooned and the main thread locked ("freezes after a minute" — reproduced: screenshots/evals
  started timing out). Fixed: live list caps at 300 rows (full history stays in `research-store` +
  export), re-pin once per batch. Verified headless: held at 300 rows, tick kept advancing, page
  responsive. `research-store.events` itself is still unbounded (needed for full-history export) — a
  memory-only concern, on the improvement list.
- **Graceful no-WebGPU**: `app.ts` caught `createDevice3d`'s null-adapter throw (was an unhandled
  promise rejection + blank canvas) via a new `onRendererUnavailable` callback; `main.ts` shows an
  on-screen message while sim/chronicle/dashboard/HUD keep running.
`@hollow/client` 254 + `@engine/core` debug 7 green; client + engine typecheck clean.

## [2026-07-20] build | Hollow — hollow-12 COMPLETE (governance + emergent politics + antagonism arcs)

First M4 brief, both slices sim-core + fully headless-verifiable (no Chrome gate), controller-verified
+ committed per slice; folded into [wiki/hollow-overview.md](wiki/hollow-overview.md) "M4" and the
BUILD-STATE tracker.

- **hollow-12a governance core** (`96f0bf5`) — new `GOVERNANCE` stage between TRUST-ACCRUAL and
  COMMUNITY (`HollowGovernanceSystem`). Per-member standing (contribution/help/trust-held/tenure) →
  contestable leader (argmax, lowest-id tie-break); votable norms (shareRate/cooperationExpectation/
  new admissionPolicy) drift ≤step toward a standing+genome-weighted target (leader vote ×2);
  sanctions (fine + trust penalty, or exclusion above a severity threshold); norm-clash erodes an
  outlier's trust/belonging → feeds the existing COMMUNITY LEAVE/SPLIT for factional splits.
  `ONT_GOVERNANCE.{LEADER_CHANGED,NORM_CHANGED,SANCTIONED}` → chronicle; leader/standing/admissionPolicy
  surfaced additively (optional) on the snapshot.
- **hollow-12b antagonism arcs** (`1b32909`) — persistent directed `Feud` grudge component (hostility
  was a stateless per-tick recompute; now it has memory). `HollowFeudSystem` in the PERCEIVE stage
  after witness: harm (detected steal/sabotage, attack, rumor) escalates the victim's grudge toward the
  actor; cooperative acts + flat passive decay reconcile it; a hysteresis band (start 0.25 > reconcile
  0.10) makes `ONT_FEUD.{STARTED,ESCALATED,RECONCILED}` fire once per transition. Grudge biases the four
  antagonistic deliberators' target selection (A keeps targeting B → spirals) + a bounded score bonus,
  but rarity gates (attack 0.99 / rumor) stay on RAW trust. `feud_active_dyads` metric.

**Determinism (controller-audited by hand, per the 11a lesson):** NEITHER slice adds an `Rng` or a new
`rng.fork(...)` — all decisions are pure arithmetic over already-deterministic inputs (trust ledger,
genome floats, harm/coop events), ties broken by lowest id, sweeps id-sorted (never raw Map/query
order). Existing fork block byte-unchanged (grep-confirmed); both determinism tests include an
`rng.nextU32()` continuation check proving the root stream is undisturbed.

**Emergence (the integration guardrail, not just green tests):** cross-seed divergence test shows
leaders/share-rate/sanctions/feuds genuinely diverge across seeds; greedy-vs-loyal cohorts diverge
directionally (greedy → shareRate→0, 143–215 antag acts, 21–26 feuds, self-culls 20→6–9 survivors;
loyal → shareRate 0.6, ~zero antagonism). Real-run STARTED→ESCALATED→RECONCILED arcs emerge from
UNDIRECTED deliberation at an aggressive cohort. **Honest negative recorded:** a MILD greedy skew
(0.85) fires zero antisocial acts in 300–400t — feud arcs are a TAIL phenomenon (gates tuned for
rarity + needPressure-dominated scoring), to be made everyday by the economy-deepening brief. Green:
`@hollow/sim-core` **193** (was 170) + `@tool/hollow-sim` 26; typecheck clean.

## [2026-07-20] build | Hollow — M3 COMPLETE (research surfaces: chronicle, dashboard, authoring, perturbation)

Continued into M3 on branch **`hollow`** after the M2 render fixes were confirmed in real Chrome.
Four Sonnet-executor slices, controller-verified + committed per slice; folded into
[wiki/hollow-overview.md](wiki/hollow-overview.md) "M3".

- **hollow-10a shared observe** (`d71f372`) — promoted the metrics/chronicle/export serializers out of
  `@tool/hollow-sim` into a browser-safe **`@hollow/sim-core/observe`** (single source of truth). The
  CLI consumes it via shims with its tests UNCHANGED (byte-identity proof). Node-fs helpers stay in the
  tool. Worker forwards `{events}` deltas + per-year `{metrics}` rows into a client research-store.
- **hollow-10b chronicle + dashboard + export** (`e2fbdc7`) — live filterable chronicle (click →
  camera jump, dead-actor lineage fallback), live canvas dashboard charts (per sim-year), in-app
  metrics.csv/events.jsonl/lineage.json export (byte-identical to the CLI). Read-only.
- **hollow-11a persona + shocks + replay** (`66444c2`) — determinism-critical: `@hollow/sim-core/persona`
  (extended PersonaSeed: archetypes+counts+per-gene lock, ARCHETYPE_PRESETS, deterministic
  applyPersonaSeed) + `ONT_SHOCK` famine/boom/disaster/plague via a `HollowShockSystem` in a new SHOCK
  stage **first in the tick** (tick-boundary only) + a replayable `interventionLog`. Headline test:
  `seed + persona-seed + interventionLog` replays **byte-identical** (180 ticks, 4 interleaved shocks).
- **hollow-11b authoring + perturbation UI** (`4716203`) — persona authoring screen
  (archetypes/sliders/randomize-with-lock/seed/density → the CLI's PersonaSeed), time controls
  (pause/step/1–8×, pure pacing), shock buttons (→ scheduleShock, surfaced in chronicle), and a
  URL-hash **run descriptor** (seed + persona + interventionLog) that replays a shared run identically.

**Verified:** `@hollow/client` 253 + `@hollow/sim-core` 170 + `@tool/hollow-sim` 26 tests green,
whole-workspace typecheck clean. **Determinism audited by hand** (fork discipline: `Rng.fork()`
consumes a parent draw, so the new persona/shock forks are appended AFTER all existing forks and
created unconditionally → existing draw order byte-preserved; SHOCK stage at the tick boundary;
byte-identical replay). **Browser reality:** the sandbox Chrome has **no WebGPU adapter**
(`requestAdapter()` → null), so the 3D image can't be self-verified here — but the **DOM/interaction
flow** (author → start → pause/step → fire famine → chronicle reacts → Share → identical replay in a
fresh tab) WAS verified headless via agent-browser (DOM + worker need no GPU). Lesson reinforced: split
each render milestone so the non-visual majority (data, determinism, DOM) is fully verified and only
the literal GPU image is human-gated.

## [2026-07-20] build | Hollow — M2 COMPLETE (engine WebGPU 3D renderer + cozy gene-driven town)

Continued straight into M2 on branch **`hollow`** (local, unpushed) after M1's exit-bar. M2 adds the
first true-3D path in the repo. Built in five Sonnet-executor slices, controller-verified + committed
per slice; details folded into [wiki/hollow-overview.md](wiki/hollow-overview.md) "M2".

- **hollow-08a engine render3d core** (`b5f146e`) — promoted Citadel's generic primitive→mesh
  generators into `@engine/core/render3d` (material key generalized to `string`; engine ships no
  palette) + the 3D math that did not exist: column-major `mat4` (`perspective` targets WebGPU clip
  z∈[0,1]), `OrbitCamera`, ray-`pick`. Pure, 37 headless tests (incl. the WebGPU-z trap).
- **hollow-08b WebGPU render layer** (`575b9d0`) — standalone (not the 2D sprite-batch path):
  device/pipeline-cache/instanced drawIndexed + `scene3d.wgsl` (flat-shade via dpdx/dpdy → 3-step
  warm toon ramp + hemispheric ambient + day/night + emissive glow). All CPU packing factored into
  pure unit-tested fns; GPU orchestration is the only untestable-here part.
- **hollow-09a town shell** (`0848664`) — `@hollow/client` 3D app off the Worker snapshot stream:
  ground+relief, community territory tints, family-growing clustered homes, stock-scaled resource
  nodes, orbit god-cam, day/night. Added a render-only per-agent **`action`** snapshot field
  (determinism-safe — written by ACT, read only by the snapshot builder; proven byte-identical).
- **hollow-09b gene-driven humanoids** (`c3b8441`) — low-poly humanoids colored by appearance genes
  via the **mesh-variant scheme** (skin×hair×pose, instanced), gene/stage scale + walk cycle +
  action poses on the render clock.
- **hollow-09c legibility + interaction** (`4bd5994`) — 2D overlay glyphs, `[T]` name/need tags,
  click ray-pick → read-only worker `inspect` round-trip → DOM inspect panel (BDI/genome/needs/
  relationships/kin/community), follow-cam.

**Verified:** `@hollow/client` 143 + `@engine/core` 269 tests green, whole-workspace typecheck clean
(all 18 packages, Farm/Citadel untouched), palette guard green. **NOT self-verified:** the live 3D
image — WebGPU can't render headless here (Citadel finding), so M2's visual acceptance is
**Chrome-gated** (`npm run hollow`; engine demo `npm run demo3d -w @hollow/client`). **Lesson
reinforced:** for a milestone whose value is visual + un-headless-verifiable, maximize the
headless-testable surface (all CPU packing/mesh/math/projection factored into pure tested fns) and
hand the human a precise open-in-Chrome checklist rather than claim a visual pass.

## [2026-07-20] build | Hollow — M1 COMPLETE (05–07 done, exit-bar PASSED); new wiki/hollow-overview.md

Resumed the Hollow backlog and finished M1 on branch **`hollow`** (local, unpushed). New synthesis
page [wiki/hollow-overview.md](wiki/hollow-overview.md) is the durable Hollow entry point + M1
exit-bar findings; live tracker stays `todos/2026-07-17-hollow-BUILD-STATE.md`.

- **hollow-05 lifecycle/pair-bonding/genetics** (`c8c3c2b`) — re-dispatched fresh (old stash
  dropped/ignored). Controller caught a population-dynamics defect the green unit tests hid (ample
  food removed the carrying-capacity brake → 3000-tick test near-hang). Root finding: food scarcity
  alone is **bistable** at test timescales. Fix (user-approved): a **density-dependent birth brake**
  (`BIRTH_PERCAPITA_FOOD_TARGET`) → seed-robust plateau. Lesson: compressed test profiles must copy
  EVERY knob — a dropped `gestationTicks` silently reverts to the 250 default and inverts dynamics.
- **hollow-06 social verbs** — split 6a mechanics (`5bd92c5`: 9 verb effects + `Skills` + witness
  fan-out) + 6b deliberation (`b802738`: deterministic genome-gated verb choice). Verified in real
  headless runs: cooperation AND antagonism emerge, diverge ~10× by seed, population stays bounded.
  Known limitation logged: `steal`/`trade` dormant in the current economy (correct + unit-tested;
  activate under persistent-inventory/scarcer economy).
- **hollow-07 headless research CLI** (`@tool/hollow-sim`) — metrics.csv + events.jsonl +
  lineage.json + `CHECK_DETERMINISM`; defaults to the validated compressed-stable research profile.
- **M1 EXIT-BAR PASSED** — read real exports (seeds 7 & 101, 1200 ticks): communities form+dissolve,
  cooperation-vs-sabotage diverges by seed (27% vs 7% antag), 16-generation lineages with trait
  drift, bounded population, deterministic. Details in wiki/hollow-overview.md.

Note: a **concurrent session** is building an Astro docs site (`docs/` + root config +
`package-lock.json` churn) in the same tree — those paths are NOT part of the Hollow commits (shared-
tree rule: commit only your own paths).

## [2026-07-17] build | Hollow — M1 waves 01–04 done (branch `hollow`), paused before hollow-05

Building the Hollow backlog via plan-split-dispatch (backlog/wave mode; opus controller,
Sonnet executors except hollow-02 on opus). On branch **`hollow`** (local, unpushed). **Done +
verify-gate-green + committed:** hollow-01 skeleton (`411a561`), hollow-02 engine agent-kernel
promotion + Farm refactor (`a9d2a5f`), hollow-03 needs/economy/scarcity (`1790d59`), hollow-04
relationships/emergent-communities (`9bbc90f`). Each passed typecheck 17/17 + narrow Hollow
tests. hollow-02's Farm behavior-preservation was gated on unit tests only (byte-identity diff
skipped per user; fallback = revert the encounter-trade `OfferLedger` swap).

**Paused before hollow-05** (lifecycle/genetics) at the quota limit. Its partial WIP (mid
pair-bonding, non-compiling) is in `git stash@{0}`, NOT committed — plan is to DROP it and
re-dispatch hollow-05 fresh. Full resume state + the 01–04 API handoffs are in
`corpus/todos/2026-07-17-hollow-BUILD-STATE.md` (the live tracker). Remaining M1: 05 → 06 → 07 →
**M1 exit-bar gate** before M2/3D.

## [2026-07-17] plan | Hollow — third game: multi-generational social sim (full M1–M4 briefs queued)

New game **Hollow** designed via a two-round grill-me interview and queued as
`todos/2026-07-17-hollow-*`: a `00-BUILD-ORDER` design-of-record + **fourteen briefs `01`–`13`**
covering all four milestones (M1 `01`–`07`, M2 `08`–`09`, M3 `10`–`11`, M4 `12`–`13`). No code
yet — planning only.

**What it is.** A director/observer **multi-generational social simulation** on the shared engine.
User authors personas + seeds a ~30–60-agent, ~64² town, then observes/perturbs (no player avatar).
BDI substrate, **no LLM in v1** (genome trait-vector is the LLM plug-in seam). Motivated by the
user's prior LLM agent-society study (`github.com/<owner>/agent-society`), where unanchored agents
hallucinated — so Hollow's thesis is that **decisions must have weight**: needs + scarce located
resources + a real economy anchor every choice; scarcity regulates population.

**Locked decisions of record** (full list in the BUILD-ORDER):
- Rendering = **true 3D, raw WebGPU, promoted into `@engine/core`**; cozy = flat-shade-by-normal +
  AO + warm Apollo-46 ramps; meshes **baked from parametric primitives** (Citadel's mesh generators,
  rendered live not rasterized). M2 work.
- **Emergent** communities (crystallize from trust ties; grow/split/merge/dissolve) — not authored.
- **Multi-generational**: aging, death (age/starvation/violence), pair-bond→children, open-ended run.
- **Genome = behavior(BDI) + aptitude + appearance**, heritable + *visible* in 3D; crossover+mutation.
  `Personality` = genome (fixed); `Beliefs/Desires` = lived (not inherited).
- Social verbs: cooperative + antagonistic + kinship in v1; governance in M4.
- **Isolation answer**: promote Farm's generic agent kernel (needs, FSM, deliberate-registry, CNP
  trade, trust) into `@engine/core`, refactor Farm to consume it (behavior-preserving via multi-seed
  `EXPORT=json` diffs) — shared mechanics leave Farm's package, so the two games get *more* isolated.
- Output: timeline + metrics dashboard + CSV/JSON export + headless `@tool/hollow-sim`. Web-Worker
  transport (Citadel-style). Packages `@hollow/sim-core`, `@hollow/client`, `@tool/hollow-sim`.

**Phasing (headless-first):** M1 sim vertical slice (prove emergence in exported data) → M2 WebGPU 3D
cozy view → M3 client research surfaces → M4 governance + LLM-rationalizer seam. M1 exit bar: a seed
run over ≥5 generations shows communities forming/dissolving, seed-dependent coop-vs-sabotage
divergence, ≥3-gen lineages with trait drift, scarcity-stable population — deterministic.

**M2–M4 locked decisions** (round 2): camera = free orbit+pan+zoom perspective god-cam (ray-pick);
legibility = subtle-diegetic (action glyph + territory tint + kid-scale) with a `[T]` name/need-bar
toggle, full detail on click; fidelity = living cozy town (gene-driven low-poly humanoids w/ walk +
action poses, per-household homes, readable nodes, day/night). Timeline = **live chronicle +
camera-jump, NO world rewind** (deep analysis via export). Authoring = guided archetypes+sliders
writing the CLI-shared persona-seed. Perturbation = **time controls + environmental shocks only**
(logged → seed+persona+intervention-log reproduces a run); agent-edits/rule-tuning deferred.
Governance = emergent leaders (standing→contestable) + votable norms + collective sanctions + splits.
**LLM seam = bounded**: BDI yields the grounded feasible candidates, LLM *chooses among them +
narrates why* (cannot invent actions — anchoring enforced by schema, the fix for the prior study's
hallucination); **event-triggered, async, BDI fallback**; **off by default = byte-deterministic**, on
= labeled non-deterministic live mode with a prompt-keyed cache for reproducible replay; pluggable
provider, default Claude Haiku 4.5, stub impl is the CI default.

## [2026-07-17] stable-point | Engine library extraction DONE + 4 stability items — todo queue EMPTY (`7212575`…`c67d6d8`)

The engine-library-extraction todo — the declared **stable point** — is closed, emptying the todo
queue. Build work had been committed across an earlier session (`7212575` `@engine/core` packaging,
`4297341` `@engine/ui`+`@engine/wasm-modules`, `ff6322f` consumer fixture, `98f66d0` festival multi-day,
`4822ecc` connectivity world-swap reset, `821d304` raider glide, `1aba7c0` dither/hillshade, `e3660fa`
Tab-reachability); this session ran the closeout: verify gate → the one fix it surfaced → corpus.

**The reusable seam.** `@engine/core` + `@engine/ui` + `@engine/wasm-modules` are MIT libraries at
v0.1.0, **not published** (games stay as in-repo reference consumers). Dual resolution: monorepo dev
resolves raw TS source; tarballs resolve emitted `dist/` via a **prepack/postpack manifest swap**
(`pack-swap.mjs`) — `publishConfig.exports` was empirically proven **not to work on npm** (dead end).
`postbuild.mjs` rewrites extensionless imports→`.js` and copies `.wgsl`; `@engine/wasm-modules` ships
its wasm in-package with no tsc. `examples/library-consumer` (outside the workspaces list) installs the
three `npm pack` tarballs via `file:` and drives them green in plain Node — proving external
consumption with no monorepo reference. Only game-leak found (repo-walking palette test) is excluded
from the tarball. Full mechanics in [wiki/architecture.md](wiki/architecture.md) "Library packaging".

**Four stability items** landed with the packaging: festival made **multi-day** (`FESTIVAL_DAYS=2`) —
the venue was already the market plaza, so multi-day was the real lever; cumulative attendance rose
0/12→8/12 across seeds and **simultaneous same-day majority is physically impossible** (open-question
resolved). Citadel **raider-march glide** (`EntityInterpolator` segment intervals), **dither-specks
biased by `hillshade()`**, and **Status-toggle Tab-reachability** (`siegeDispatcher` in the keydown
chain). **Starve-softness** at the new 1× pace is **accepted as intended** (documented, fixture
unchanged).

**Trap (wiki-worthy):** measure festival attendance **cumulatively over the window, not same-day** —
150–360-tile trips at 8 ticks/tile against a 1200-tick day cap same-day gatherings at ~5/20 even at
forced top priority. Probes MUST run at 1200 t/d with the WASM pathfinder (20 t/d yields zero
encounters; JS pathfinder can't route some excursion targets).

**Closeout fix (`c67d6d8`).** The todo's "deferred, harmless in-workspace" flag for the stale
`@engine/core@0.0.0` consumer pins was **wrong**: with the engine bumped to 0.1.0, a clean `npm install`
can't satisfy `0.0.0` and 404s the registry (it only looked harmless because node_modules symlinks were
already present, and turbo wasn't even installed). Bumped all 9 consumer manifests to 0.1.0 (exact-pin
convention). **Lesson: on any engine version bump, keep consumer pins in lockstep** — the symlinked dev
tree hides the break until a fresh install.

**Verify (medium+determinism, user-chosen):** typecheck 14/14; touched-workspace tests green
(engine/core 194, engine/ui 166, farm/sim-core 867, citadel/client 549 `--maxWorkers=2`); Farm
determinism MATCH (30d, covers the festival window); Citadel grow stdout byte-identical ×2, `sack` PASS
(keep sacked day 71), `starve` gameOver. Deferred-by-choice: siegeMirror `onFocusNode` (inert), `?raw`
.wgsl keeps `@engine/ui` bundler-only in bare Node, raider glide not yet live-verified in a raid.

## [2026-07-17] wave | 2026-07-16 build queue DONE — 5 todos built, 2 premises overturned (`b89c317`…`bbf6e43`)

Two-wave `plan-split-dispatch` run ({surplus ∥ citadel-pace ∥ skill-gating} → tiered-contracts →
festival). The opus skill-gating chunk was killed twice by session limits; the controller finished
it inline (tests, WASM-pathfinder evidence probe, economy.md model). Two todo premises were
overturned by measurement — the wave's most valuable output:

- **Brief 70's "no-stock" was a probe artifact** ([surplus closeout](todos/closed/2026-07-16-farm-starting-crop-surplus.md)):
  probe-70 hardcoded 20 t/d, at which EncounterSystem yields ZERO meets; at the real 1200 t/d peer
  trades already closed by day 4-10. Surplus kept as flavor by user call (`b89c317`).
- **"The festival venue is fine" is false** ([festival closeout](todos/closed/2026-07-16-farm-festival-priority-bump.md)):
  3 real deliberation bugs fixed (`bbf6e43` — ap<40 gate on a 0-AP travel, tavern-first stable-sort
  tie, deliberateSleep same-tick podium eviction) but farms are 200+ tiles from the podium at
  8 t/tile vs a 1200-tick day → majority attendance is geometry-bound. Reopened in
  [open-questions.md](wiki/open-questions.md) (venue / travel speed / multi-day).
- **Citadel pace** (`186dc5e`): 60 s/day at 1×, browser-measured; per-day outcomes invariant via
  `pacing.ts` re-denomination; sack day 71 + starve + determinism green at BOTH tick rates; old
  saves replay byte-identically (saves carry ticksPerDay). Watch: haul efficiency ×60 → starve
  fixture survives at real pace; Challenge raiders hop visually (~1 tile/9 s) — render follow-up.
- **Skill-gating** (`4649bd1`): shared g/AP valuation derived from live tables; 10/10/9 of 21
  farmers lean non-farm (19/20/15 distinct sheets), farming still #1 every seed. Foraging is the
  dominant lean (~8/seed) — tuning note. Synthesis in [economy.md](wiki/economy.md).
- **Harbor tiers** (`7d8bc7e`): size axis at the normal reputation tier only; zero personality-file
  edits needed (the have≥quantity gate was already size-agnostic). All 3 non-hoarder kinds commit
  on every seed; hoarder niche intact.

**Standing methodology rule** (now in status.md + probes): behavior probes run at 1200 t/d with the
WASM pathfinder — 20 t/d under-reports every travel-gated behavior; the JS pathfinder cannot route
some excursion targets. Gates on the integrated tree: typecheck 14/14; farm sim-core 866 (with the
3 world-gen property tests confirmed as pre-existing load-flaky — pass on re-run/isolation);
citadel 309+536; farm client 246; sack/starve exit 0; Farm determinism MATCH; Citadel determinism
byte-identical at 20 and 1200 t/d; pace verified live in-browser (20.0 ticks/s → 60 s/day).

## [2026-07-16] decisions | Direction call + fresh 7-todo queue (both games active, polish phase)

User adjudicated the open-questions variants and set direction: **both games are in active
development; focus = polish, improvements, fixes toward a stable version** (the "Farm is in
maintenance" premise is retired — recorded in open-questions.md settled premises). Filed 7 todos:
four Farm sim items (starting crop surplus, tiered harbor contracts, skill-gated intentions,
festival priority bump), Citadel pace slowdown (with the ticks-per-day-is-a-balance-lever trap
note), the Citadel UI-pass batch file (Status-toggle Tab reachability), and the dither-specks/
hillshade unification (fold into next terrain pass). Terrain relief approved as-is at 1x eyeball;
perishability stays parked by explicit choice. The live-drama spare-capacity cluster in
open-questions.md is resolved into these todos.

## [2026-07-16] hygiene | Todo queue emptied — the two 2026-06-22 stragglers closed

[farm-perishability-distance-pricing](todos/closed/2026-06-22-farm-perishability-distance-pricing.md)
closed as **parked, not built** (its double deferral stands: 2026-06-27 deliberate skip + brief 101
closed unbuilt 2026-07-15 with Farm in maintenance; the file remains the spec of record — refile a
fresh brief if Farm resumes).
[openttd-art-and-gameplay-influence](todos/closed/2026-06-22-openttd-art-and-gameplay-influence.md)
closed as **absorbed** (all concrete children shipped or parked; rationale lives in
citadel-art-style + the shipped briefs). Inbound links repaired (superseded brief 101, an old log
entry, citadel-road-builder-ux). **`corpus/todos/` now has zero open items.**

## [2026-07-16] wave | 2026-07-15 todo batch wave 2 — final 3 todos closed; batch complete 10/10 (`43617b9`, `d3952ad`, `96ec2f0`)

Wave 2 of the same `plan-split-dispatch` run: {debug overlay (Sonnet) ∥ farm art (opus)} → status
panel (Sonnet). The overlay chunk was demoted senior→junior after recon showed the engine hoist
already existed — the reference-pattern rule paying off.

- **[Citadel debug overlay](todos/closed/2026-07-15-citadel-fps-debug-overlay.md)** (`43617b9`) —
  pure reuse of `engine/core/src/debug/overlay.ts`; dev-only, bottom-right (top-left is the
  resource/siege corner) via a new additive `OverlayCorner` engine option, Farm pixel-identical.
- **[Citadel collapsible Status](todos/closed/2026-07-15-citadel-status-collapsible-panel.md)**
  (`d3952ad`) — brief-117 pattern + `citadel.ui.panels.v1` prefs port; **defaults OPEN** (siege
  warning signal); the 117 zero-rect trap pre-empted with a size-key sentinel. **Follow-up worth a
  todo if it bites:** `input.ts` doesn't forward keydown to `siegeDispatcher`, so the toggle isn't
  canvas-Tab reachable (pre-existing; mouse + a11y-mirror paths work).
- **[Farm big-asset art](todos/closed/2026-07-15-farm-big-asset-quality.md)** (`96ec2f0`) — 23
  recipes (5 cottages, 4 trees, stones/cairn, 12 props) to Citadel's technique bar strictly on
  EDG32; frames unchanged; committed atlas artifacts regenerated in-commit; before/after =
  `npm run preview` at `96ec2f0` vs parent.

Gates on the integrated tree: typecheck 14/14; farm-client 246, citadel-client 535 (+16 from the
panel chunk), engine-core 194, atlas-builder 7, atlas-recipes 8; integrated browser pass (Status
toggle open-by-default + overlay bottom-right in one Citadel session; Farm world loads the new art;
bonus — the day's shop slate led with Pumpkin, re-confirming wave 1's height fix on the original
offending item). Citadel client vitest hit the documented default-concurrency flake once mid-wave;
`--maxWorkers=2` remains the rule on this machine.

## [2026-07-16] wave | 2026-07-15 todo batch wave 1 — 5 UI/render todos closed (`0cae160`…`b389832`)

Orchestrated via `plan-split-dispatch` in waves: {farm panel trio ∥ pip marker ∥ citadel placement}
→ citadel walkers → citadel terrain (the three citadel chunks serialized on the `citadel-renderer.ts`
hub after recon showed they'd collide). Five chunks, 3 Sonnet + 2 opus; one opus chunk (walkers) was
killed mid-edit by a session limit and resumed from its own transcript cleanly.

- **Farm panel trio** ([flicker](todos/closed/2026-07-15-farmers-window-flicker.md),
  [shop height](todos/closed/2026-07-15-shop-window-too-short.md),
  [inventory overlap](todos/closed/2026-07-15-inventory-items-overlap-labels.md)) — three caller-side
  misuses of the `@engine/ui` layout model, no engine defect; the reusable rules (never reassign
  `.layout`; box-mirror lists need their own bottom-edge cull; icon-over-label needs the label to
  reserve icon size) are in [player-and-interaction.md](wiki/player-and-interaction.md).
- **[Pip's-farm marker](todos/closed/2026-07-15-pip-farm-zoom-out-highlight.md)** — screen-space pin
  at zoom ≤ 1.2, anchored to the static `farm-pip` region (stable under `WORLD_GEN_SEED`), not to Pip.
- **[Citadel walker stepping](todos/closed/2026-07-15-citadel-smooth-walker-movement.md)** — the
  diagnosis overturned the todo's premise (interp already existed; sim moves 1 tile/tick cleanly):
  live measurement showed snapshot-arrival jitter (p99 76ms on a 50ms cadence) causing hold-then-jump
  on 41% of gaps; fixed with a 1.5-interval render-delay buffer, hold rate → ~2%.
- **[Placement coverage under buildings](todos/closed/2026-07-15-citadel-placement-highlight-under-buildings.md)**
  — `LAYER_COVERAGE` 38 → 6; layer ordering now export-pinned by tests.
- **[Terrain landforms](todos/closed/2026-07-15-citadel-terrain-landform-readability.md)** — key
  finding: no elevation channel exists in sim data and the old "relief" was fBm uncorrelated with the
  map; new `hillshade.ts` shades a terrain-kind-derived heightfield under the NW sun, on-palette via
  `DITHER_ACCENTS`. Render machinery notes: [citadel-rendering.md](wiki/citadel-rendering.md).

Gates run by the controller on the integrated tree: typecheck 14/14; farm-client 246, engine-core
194, citadel-client 519 tests green; real-browser Playwright pass on both games (panel stability
under live data churn, 5-offer shop, inventory grid, zoom-out marker, place-well coverage under
buildings, hillshaded town map). **Machine note:** full `@citadel/client` vitest fails to start at
default concurrency on this machine — use `--maxWorkers=2` (pre-existing, not from this wave).
Open follow-ups: open-grass relief may want a `SLOPE_GAIN` tune after a human eyeball; walkers render
~1 tile behind the sim (vanish-into-door slightly early — raise toward 2.0 only if stepping is still
reported); `ditherClusters` specks still bias by the retired absolute-fBm field.

## [2026-07-15] fix | The `sack` regression was decision #27 working — horizon 70 → 90 (`9651a57`)

Closed the [P1 todo](todos/closed/2026-07-15-citadel-sack-regression.md). Bisected over the
sim-touching candidates: PASS at `bbca1e9` (Wave 3.5) and `f65112d`, **FAIL at `c2caecc`**
(Wave 4 / brief 103 scope 2) — notably the one closeout that consciously skipped the scenario
gates, and the fixture is the ONLY end-to-end sharp-raid check. **Adjudication: intentional
balance change, not a sim bug.** The re-pointed autonomous sharp conscription adds
~floor(pop/2) defense to every arriving raid, and the same commit's sharp-famine rationing
lifts the fixture town's pop to ~23 (feeding the conscript count) — so strength 20-45 arrivals
moved from `resolveSiege`'s weak band (85% sack) into the mid band (10% sack) and the town
holds out, which is exactly what decision #27 was for. The scenario's designed +5/raid
escalation still ends it: strength-65+ raids (spotted ~day 58+, ~15-day march) push the ratio
back under 0.5 and the keep is honestly sacked on **day 71** at the default seed (was day 50).
Fix: `SACK_MAX_DAYS` 70 → 90 with the original +20 headroom pattern; lattice/keep layout
untouched (no tier poking); the fixture header's ratio arithmetic re-documented for the
conscription era. `SCENARIO=sack` exits 0; typecheck 14/14. **Lesson repeated:** a
sharp-path-touching change must re-run the `sack` scenario at closeout — the 2026-07-11 entry
below says the same thing about the same fixture.

## [2026-07-15] brief | 117 DONE — collapsible HUD panels, collapsed by default (`931694a`)

Built via `plan-split-dispatch`: 3 parallel Sonnet chunks on disjoint lanes (panel-prefs store /
right-column / relations+wealth) + 1 wiring chunk + 2 Sonnet review finders; controller applied
the fixes inline. Farmers/Shop/Activity (independent right-column sub-panels), Relations, and
Wealth each sit behind an always-visible labeled toggle button — the button is the open AND
close affordance, with the panel body below it while open. State persists write-through in
`localStorage` (`farm.ui.panels.v1`) via the new
panel-prefs.ts (default closed, in-memory
fallback on storage throws, allowlisted parse). Shortcuts **F/O/T/R/G** (help modal updated —
the `KEY_BINDINGS` rows live in `playback-controls.ts`, on the brief's not-touch list; data-only
edit, controller-authorized deviation). Wheel routing is gated on open state, so a collapsed
panel's stale rect never swallows a zoom.

**The review pass earned its keep — 4 real defects, none visible to the unit suites:**
(1) a default-closed matrix's first `refresh()` returns `false`, so the refresh-gated layout
never ran and the Relations button sat at the zero rect — **unclickable**, keyboard-only
(size-key sentinel added, also covers canvas resize); (2) keys typed into the home-screen
seed input accumulate in `Keyboard.justPressed` — nothing calls `endFrame()` before the game
loop's first frame — so typing "frog" as a seed **opened four panels and persisted that state**
(stale input drained once at first frame; incidentally fixes the pre-existing E/J/Tab leak);
(3) panel-prefs merged stored JSON wholesale — a literal `__proto__` key reached
`Object.assign`'s [[Set]] path (allowlist to the 5-id union + boolean values); (4) at 1280×720
with the matrix open, the wealth graph overlapped the playback bar (bottom edge now clamps
above the bar's last-laid-out rect). Proofs in the browser pass: fresh load shows only the five
buttons and a "frogtr" seed leaves prefs null; all-open at 1280×720 + 1600×900 overlap-free;
persistence round-trips a reload; Tab/E/J unchanged. Gates: typecheck 14/14, full suite green
(client 230, incl. 36 new/updated widget tests). Side benefit visible live: collapsed-default
now boots at ~109 fps (118's cache + fewer quads). Synthesis (incl. the three traps for future
panels): [player-and-interaction.md](wiki/player-and-interaction.md); brief:
[briefs/game/done/117](todos/closed/117-collapsible-hud-panels.md).

## [2026-07-15] brief | 118 DONE — 5 fps regression: the UI glyph tint composite, cached (`4fd48dc`)

The profile gate ran first and confirmed the filed hypothesis exactly: a new
`PROFILE_ENABLED`-gated `ui.flush` sub-timer (+ `ui.quads` count) around the Overlay2D flush in
`WebGpuRenderer.endFrame` measured **106.0 ms of the 116.6 ms mean frame (~91%)** in the UI quad
flush at ~1,950 quads/frame, fps 3.36, on the affected machine (real AMD GPU via ANGLE/D3D11,
1600×900, all panels open, seed `0xc0ffee`) — `panels` 2.9 ms and `pushSprites` 5.6 ms were
noise, and F3's `_ghostCovered` fit inside the ~1.3 ms endFrame remainder (dismissed). Every
tinted glyph quad paid the 5-op multiply→destination-in Canvas2D composite per draw, per frame.

**F1 shipped** ([ui-draw.ts](../engine/core/src/render/ui-draw.ts)): the composite now runs once
per distinct (atlas, frame, rgb) into a cached canvas — a `WeakMap` keyed by the
`LoadedAtlasImage` **object** (so a re-baked atlas orphans its entries instead of serving stale
pixels), per-atlas `Map` with a 4,096-entry reset valve, draw-time `globalAlpha` never baked in,
white/no-tint and missing-atlas/frame paths byte-unchanged. Re-measured same scene: **fps 57.06,
`ui.flush` 5.2 ms, `render.endFrame` 6.1 ms, frame 9.4 ms** — ~20× on the flush at the same quad
count; Citadel inherits the fix through the shared rasterizer. **F2 (overlay dirty-skip) not
taken** — its gate was "only if F1 leaves the flush hot". Gates: typecheck 14/14, full suite
green (4 new cache tests + a `ga` recorder extension in `ui-draw.test.ts`), Farm
`CHECK_DETERMINISM=1` MATCH, panels visually correct in-browser. Also proven while gating: the
three `@farm/sim-core` "failures" during the first full-suite run were 5 s-timeout flakes from
CPU contention with the live dev stack + browser (all pass standalone and on clean main;
`bridge-graph.test.ts`'s multi-seed property runs 3.3 s standalone — borderline under turbo).
Wiki: [performance.md](wiki/performance.md) new Tier-0 banner,
[performance-measurements.md](wiki/performance-measurements.md) 2026-07-15 table;
brief: [briefs/game/done/118](todos/closed/118-fps-regression-ui-glyph-tint-path.md).
**117 is now unblocked.**

## [2026-07-15] fix | Atlas EOL pinned — a test run no longer dirties the tree (`d4d0222`)

Closed [todos/closed/2026-07-15-atlas-eol-gitattributes.md](todos/closed/2026-07-15-atlas-eol-gitattributes.md)
(filed at engine brief 21 closeout). New repo-root `.gitattributes` pins
`games/farm/client/public/atlas/* -text` (no EOL conversion — the atlas-builder test regenerates
the JSON with LF, and Windows autocrlf checked it out CRLF, so every test run left the file
"modified" and wobbled turbo's warm-cache hash for `@farm/sim-core#test`). Worktree renormalized
by re-checkout (index was already LF); verified by running `@tool/atlas-builder`'s tests (7 green)
and confirming `git status` stays clean. Also repaired this log's ordering: two 2026-07-15 entries
had been appended after the era summaries at the bottom of the file — moved into newest-first
position (this file reads newest-first from here down to the era-summary tail).

## [2026-07-15] todo | Briefs 117 + 118 filed — collapsible HUD panels; 5 fps regression (UI glyph-tint path)

Two Farm briefs filed from a user session (screenshot showed 5 fps / ~216 ms frame, 583 entities):

- **[117 — Collapsible HUD panels](todos/closed/117-collapsible-hud-panels.md).** Relationships
  matrix, the right column's three sub-panels (observer/slate/activity, independently), and the
  wealth graph go behind labeled toggle buttons, **collapsed by default**, with keyboard shortcuts
  + localStorage persistence. Playback controls, help, clock, hotbar, and existing toggles unchanged.
- **[118 — FPS regression: profile gate + per-glyph tint cache](todos/closed/118-fps-regression-ui-glyph-tint-path.md).**
  Exploration attributes the regression (99 fps 2026-06-12 → 5 fps 2026-07-15) to the 2026-07-01
  in-canvas UI migration: one tinted quad per glyph, each paying a 5-op Canvas2D composite in
  `drawUIQuad` on the Overlay2D flush inside `endFrame`. Plan: profile gate first (new `ui.flush`
  sub-timer), then a bounded per-(atlasId, frame, rgb) tint cache in `ui-draw.ts`; overlay
  dirty-skip only if measured necessary. **Ordering:** 118's baseline profile before 117 lands
  (117 hides most glyphs and would mask the regression).

## [2026-07-15] done | Engine brief 21 — Turborepo task runner (`a71e6f6`)

Wave 2 of the structure backlog; senior/opus executor, controller-verified. `turbo@2.10.5`
exact-pinned; root `typecheck`/`test` → turbo with `--continue` (the flag that makes every red
workspace report instead of the first one cancelling the rest — the 2026-07-09 gate-rot
mechanism is now structurally gone). Typecheck 44s serial → ~18-32s cold / **88ms warm FULL
TURBO**; atlas-byte cache-MISS proof + two-workspace failure proof both passed. The input sweep
found three undeclared cross-package reads (engine/core's repo-walking palette guard, Farm's
atlas, wasm dist ×2) and that nobody declares `@engine/wasm-modules` as a dependency — all
declared as explicit `inputs`. Deviation: `test` runs `--concurrency=1` (nested-vitest flake +
an atlas write/read race between atlas-builder and sim-core tests; rationale in turbo.json), so
the test win is caching, not cross-suite parallelism. Two todos filed:
[atlas EOL pin](todos/closed/2026-07-15-atlas-eol-gitattributes.md); CLAUDE.md's stale market.test.ts
path fixed in the same commit. **The 2026-07-15 structure backlog (114-116, engine 20-21) is
fully landed.**

## [2026-07-15] done | Structure wave — briefs 114 + 115 + 116 + engine 20 (`e21e5fd`, `99558bd`)

Wave 1 of the structure-survey backlog, built via `plan-split-dispatch` (4 parallel Sonnet
chunks, disjoint lanes, one tree; interrupted mid-run by a session limit — in-flight work landed
as `e21e5fd  save`, controller re-verified everything after resume). What shipped: **114** the
Citadel client main.ts split (20-module `src/main/` + barrel, thin entry) + doc-map fix; **115**
Farm `worker/`→`net/` + 14 `Worker*`→`Sim*` protocol renames + run-sim probes → `probes/`;
**116** citadel-sim runner split to run-sim's shape, stdout byte-identical ×5; **engine 20**
`Animator` deleted (only after the executor's BLOCKED report proved `AnimationClip` is live —
both of the brief's deletion premises were part-wrong; assets stays too, Farm's client loads its
atlas through it). Gates: typecheck 0, 2,267 tests, Farm determinism MATCH, byte-identity ×5,
Playwright passes on both games. **Two lessons worth keeping:** (1) the browser gate caught a
boot-killing silent self-import (`import "./main"` in `main.ts` resolves to the file, not the
directory) that 503 green unit tests and a clean typecheck sailed past — fixed in `99558bd`;
(2) baselining exposed a pre-existing P1: `sack` fails on main again
([todo](todos/closed/2026-07-15-citadel-sack-regression.md)). Wiki folded: architecture.md (Sim* names,
net/ path, workspace map), animation.md (Animator correction). Next: engine 21 (Turborepo).

## [2026-07-15] todo | Engine brief 21 filed — Turborepo task runner

Research outcome of "should we add turbo?": yes — filed as
[engine 21](todos/closed/21-turborepo-task-runner.md), not built. Measured baseline:
`npm run typecheck` 44s serial across 14 workspaces, and `--workspaces` stops at the first red
workspace (the 2026-07-09 gate-rot mechanism). Turbo layers on npm workspaces (the locked
decision stands); all internal packages are Turbo "JIT packages" (no build step), so the win is
parallel + cached typecheck/test, not build caching. The brief's load-bearing scope item: sweep
for undeclared cross-package task inputs — known offender `farmer-frames.test.ts`
(`@farm/sim-core`) reads the Farm client's atlas without a dependency edge, which would be a
stale-green cache hit unless declared. Determinism runs stay outside the cache by contract.

## [2026-07-15] todo | Briefs 115, 116 + engine 20 filed — wide structure-survey batch

Second pass of the 2026-07-15 structure survey (checked against external best practice: the
macro layout — engine/game separation, feature-first sim-cores, per-subsystem engine exports —
already matches consensus; the wins are one level down). Filed, not built:
[game 115](todos/closed/115-farm-client-net-rename-and-tool-hygiene.md) (Farm client
`src/worker/` → `src/net/` — the sim left the Worker in brief 58 — plus the `Worker*` protocol
type renames and grouping run-sim's 12 fossil `probe-*.ts` diagnostics),
[game 116](todos/closed/116-citadel-sim-runner-split.md) (split citadel-sim's 1,196-line
`index.ts` to mirror run-sim's module layout; byte-identical-stdout gate), and
[engine 20](todos/closed/20-engine-ghost-subsystems.md) (delete the consumer-less
`Animator`/`Clip` ghost — keep the easing curves `@engine/ui` re-exports — and adjudicate
`@engine/core/assets`, whose only consumer is world-preview). Checked-and-fine, recorded so it
isn't relitigated: `commands`/`placement` are genuinely generic engine primitives; the two
clients' interp modules solve different problems (sprite lerp vs tile-snap smoothing) and should
not merge; `@engine/ui/anim` re-exporting core easing is deliberate, not duplication.

## [2026-07-15] todo | Brief 114 filed — Citadel client main.ts decomposition

A 2026-07-15 project-structure survey found `games/citadel/client/src/main.ts` at **1,949 lines**
(largest source file in the repo), violating the module-directory convention the Farm client
already follows (`src/main/` split). Filed as
[brief 114](todos/closed/114-citadel-client-main-decomposition.md): behavior-preserving split
into `src/main/` along the file's own banner seams, with the known hazards named (boot-gap guard,
the single `newEventsSince` pass feeding toasts+audio, shared mutable state, the Vite entry).
Also carries the doc-drift fix: `@engine/ui` is missing from both workspace maps (root CLAUDE.md +
wiki/architecture.md; the latter also omits `@farm/atlas-recipes` and `@citadel/server`). Sibling
monoliths (`citadel sim-bootstrap.ts` 1,302, `tools/citadel-sim/index.ts` 1,196) noted out of scope.
Not implemented — brief only.

## [2026-07-15] maintenance | Closed the last three open briefs (queue emptied)

Cleared both `todo/` queues by closing the three remaining open game briefs, none of
which was built:

- **101 — Farm perishability + distance pricing** → `superseded/` (closed unbuilt). Large,
  balance-sensitive Farm feature; Farm is in maintenance mode. Spec retained in
  [todos/closed/2026-06-22-farm-perishability-distance-pricing.md](todos/closed/2026-06-22-farm-perishability-distance-pricing.md).
- **107 — Farm visual verification session** → `superseded/` (closed unbuilt). The eyeball
  debt is still recorded on the source briefs + the status.md "Pending" banner; run it
  opportunistically at a real GPU rather than as a tracked task.
- **96 — Citadel building art-style reference** → `superseded/` (not-a-task). Always a living
  art-direction reference mis-filed in `todo/`; its reference-asset section should fold into
  [wiki/citadel-art-style.md](wiki/citadel-art-style.md).

The two `todos/` standing notes (the OpenTTD `reference` note and the perishability spec) were
left in place — they are durable references, not queue items. `engine/todo/` + `game/todo/` are
now both empty.

## [2026-07-15] brief | engine audio subsystem + 3 test sounds per game (engine brief 19)

Closes engine brief 19 / the [2026-07-08 todo](todos/closed/2026-07-08-engine-audio-subsystem.md).
Code landed in `33f9a38`; corpus in this commit. New synthesis: the **Audio** section in
[architecture.md](wiki/architecture.md).

- **New off-sim client subsystem** `@engine/core/audio` (`AudioEngine`) — same layer as
  particles/toasts/juice, **never on the deterministic sim path** (`sim-core` untouched; both games'
  determinism runs stay byte-identical, which is the acceptance proof). Signal chain per-voice source →
  per-voice gain → **master gain** → destination; `muted`/`volume` gate at master; voice cap (16, skips
  when saturated); voices reaped on `onended` + a scheduled-end backstop.
- **The unlock rule** (durable): browsers start an `AudioContext` **suspended** until a gesture →
  `unlock()`; **pre-unlock `play()` is a safe no-op returning false** (no throw, no node, no
  autoplay-gate error). Headless-testable via an injected `AudioContextLike` factory; **silent stub**
  where Web Audio is absent (node/jsdom).
- **v1 sounds are procedural synth — zero committed binary assets.** A `buffer` `SoundSpec` for future
  real assets exists but is wired to no `.wav`.
- **Proven per game (3 sounds each):** Farm's `FarmAudio` = an injected `JuiceAudioSink` off
  `JuiceLayer`'s existing new-event pass (inherits the resync-skip guarantee — do NOT add a second
  diff); Citadel's `CitadelAudio` keys off `toast.ts`'s `toneOf`, fed from the same `newEventsSince`
  loop as toasts, + a settings-modal mute checkbox.

### Load-bearing findings (do not re-derive)

- **A wiki-drift catch justified the pre-dispatch code re-grounding.** The brief's Farm hook named a
  `lastEventCount` cursor that **brief 97 had already replaced** with a tick high-water mark; an
  executor following the brief literally would have hunted a dead field and likely re-invented its own
  event diff — the exact double-fire/backlog-replay bug the hook reuse was meant to avoid. Verifying the
  named hooks against real code *before* dispatch is what caught it.
- **The determinism gates are the load-bearing acceptance check**, not the unit tests — they're what
  proves a client/render subsystem didn't leak into the sim. Byte-identical Farm `CHECK_DETERMINISM` +
  Citadel headless run both passed.
- **Owed: a real-browser audio sign-off.** A code-only session can't hear the output; the objective
  gates all pass but "each event makes a distinct, non-annoying sound; mute silences; no console
  autoplay errors" needs a human at a real GPU — flagged specifically for Citadel's every-warn/info tick
  frequency.

Dispatch: `plan-split-dispatch`, Wave 1 Chunk A (opus, engine) → Wave 2 Chunks B+C (Sonnet, parallel
client wiring). `/code-review` (high) surfaced only low-severity cleanup; the one applied was a
`pitch<=0` guard on the future buffer path.

## [2026-07-14] brief | @engine/ui authored typography + icon glyphs (engine brief 18)

Closes engine brief 18 / the [2026-06-30 todo](todos/closed/2026-06-30-engine-ui-authored-typography-and-icons.md).
The in-canvas UI now renders a real pixel font and a real icon set. New wiki page:
[engine-ui.md](wiki/engine-ui.md).

- **Font: UNSCII (public domain).** The hand-coded 5×7 ASCII font is gone. `.hex` sources vendored
  ([engine/ui/vendor/](../engine/ui/vendor/)) and converted ONCE into committed glyph tables, so the
  boot-time atlas bake stays deterministic and asset-free. `BODY_FONT` (8×8, default) +
  `DISPLAY_FONT` (8×16). ⚠️ `unscii-16-full.*` is Unifont-derived **GPL** — never vendor it; the base
  files used here are outside that carve-out.
- **Icons: 34 glyphs at 16×16, as SHADE-INDEX MASKS.** Colour is never baked in; the consumer passes
  a 3-colour ramp from its own palette. That is the only design that lets ONE icon set serve Citadel
  (Apollo-46) and Farm (EDG32) while the engine imports neither game. The renderer tints one colour
  per quad, so each icon bakes to three pixel-disjoint 1-bit masks drawn as three stacked quads — no
  renderer change needed.
- **Citadel's build bar is a compact icon grid again** (it had been downgraded to wide text labels
  precisely because the old font was ASCII-only); the goods strip is iconified.

### Load-bearing findings (do not re-derive)

- **The visual loop is mandatory, and we nearly skipped it AGAIN.** The first icon pass was authored
  blind at 12×12: `wheat` rendered as mush, `hammer` as a slab on a stick — the exact failure that
  forced the Citadel building art to be rebuilt as 3D meshes. Fixed by *rendering and looking*
  ([tools/icon-sheet.ts](../engine/ui/tools/icon-sheet.ts), now committed as the loop) and by moving
  to 16×16, which 12×12 could not match for `grain`/`flour`/`bread` (needs a readable silhouette AND
  two shade bands).
- **Changing a text metric reflows every layout that consumed it — and unit tests will NOT catch it.**
  5px → 8px glyphs produced four bugs, every one found only in a browser, all the same shape:
  *positioned by a constant or a guess instead of by the laid-out rect.*
  1. Fixed pixel widths tuned to the old advance (Farm hotbar/inventory/tooltip/observer/slate/feed).
  2. A **magic placement fraction** — Farm's DOM seed `<input>` sat at `panel.height * 0.52`; the
     taller panel made it collide with the Randomize button. Now the canvas row reserves an empty
     slot and the input is positioned onto *that node's rect*.
  3. **A container shorter than the theme padding.** The slate's 5px stock-bar track inherited the
     default 6px padding, laying its fill out at `track.y + 6` — entirely below its own track, on top
     of the caption. Such containers need an explicit `padding: 0`.
  4. **A node reserving a text line where a sprite is drawn.** Farm's hotbar painted a 26px item
     sprite over an empty `label("")`, spilling the art onto the item's own caption.
- **Labels could not wrap.** `LabelNode` never exposed the text engine's wrap support, so a
  fixed-width panel full of dynamic sim-authored text overflowed by construction. Added
  `label({ maxWidth })`; Citadel's inspect panel now wraps instead of running off the side.
- **The in-canvas font is printable ASCII (0x20–0x7e) only** — `✕` and `·` in labels were rendering
  as the `?` fallback box. Replaced with ASCII.

Gates: typecheck 0; full suite **2241 green**; both games browser-verified on a real GPU.

## [2026-07-14] brief | Citadel mesh Phase 3 — @lit night frames + retire the char-recipe building path

Closes the [Phase-3 follow-up](todos/closed/2026-07-14-citadel-mesh-phase3-cleanup.md) filed the same
day (`dfd754d`). Items 1–3 shipped; item 4 (mill/smith model tuning) skipped — the todo marked it
optional and "fine as-is".

- **`@lit` night frames are meshes.** house/bakery/smith/healer kept their OLD char `@lit` frames
  while their day frames were meshes, so those four visibly reverted to the old art style at dusk.
  The mesh renderer gained an **emissive material** path (emissive → one flat tone for every face
  orientation, skipping the normal-quantized ramp) and the four models gained real **window
  geometry** — dark recessed pane by day, warm `lampGlow` at night; the smith's hearth also runs
  hotter (`hotEmber`). **Anti-drift by construction:** a lit frame calls the SAME day-frame factory
  and remaps tri materials, so the two can only differ in which materials emit, never in shape.
- **Char-recipe building path deleted:** `iso-draw.ts` (1990 lines) + the `BUILDING_RECIPES` bodies +
  `roof.test.ts`. Net **−1,964 lines**. `recipes/buildings.ts` survives as a frame-NAME-only leaf.
- **Tests grade what renders:** the silhouette/recipe guards read `BUILDING_RECIPES`, so they passed
  while covering art the game no longer drew. Re-pointed at `MESH_OVERRIDES`, plus new guards that
  the renderer's night frame selection resolves to real mesh art, and that burning / non-lit types
  keep their day frame.

### Load-bearing findings (do not re-derive)

- **`BUILDING_SPRITE_TYPES` is the dangerous seam.** It + the atlas derived from `BUILDING_RECIPES`;
  deleting the recipes without re-deriving from `MESH_MODELS` would have made every building
  **silently fall back to a tinted box** — no crash, no failing test. Derive the type set from the
  thing that actually rasterizes.
- **Import cycle:** the barrel (`recipes/index.ts`) now imports `MESH_MODELS`, so anything under
  `mesh/models/` reaching back through the barrel closes a cycle and leaves `MESH_MODELS` **undefined
  at module-eval time** (it bit `industry.ts`, which wanted `millFrameName`). Mesh models import
  frame names from the **leaf** `recipes/buildings`, never the barrel.
- **One threshold moved, deliberately:** the mesh `well` is ~0.198 opaque vs a 0.2 floor. The well is
  an open form (a well-head on an open plot, not a walled box) and `silhouette.test.ts` **already**
  classified it as one — the opaque-floor list had simply never been reconciled with it. The 0.06
  open-form floor still fails a blank frame.
- **Real-GPU verification still required + still works:** system Chrome + `--enable-unsafe-webgpu`
  (the Playwright-bundled Chromium still cannot create a WebGPU device here). Driving
  `?showcase` and mutating `window.__citadelShowcase.toggles.dayFraction` (0.9 ⇒ nightFactor ≈ 0.905,
  past the 0.45 lit threshold) renders night. **A wide screenshot is a weak instrument** for
  frame-selection questions — the panes are a few pixels at gameplay zoom; importing
  `MESH_OVERRIDES` in-page and blitting day-vs-lit frames scaled up is the high-signal check, and the
  permanent guard belongs in `quads.test.ts`, not a screenshot.

Gates: typecheck clean; full suite **1376 passing**; Apollo palette guard green.

## [2026-07-14] lint | Fold the mesh renderer into citadel-rendering.md; close the done economy todo

Corpus catch-up after the mesh wave. Three drifts fixed:
- [wiki/citadel-rendering.md](wiki/citadel-rendering.md) (stale since 2026-07-02) presented the
  `iso-draw.ts` char-recipe form builders as the *current* building-art path. Added a
  **Mesh building renderer** section (model → software rasterizer → `MESH_OVERRIDES` into the same
  atlas) and a banner marking the char-recipe building prose as superseded. The char path still runs
  for the four `@lit` night frames + non-building sprites — that's the Phase-3 cleanup todo.
- Same page still listed the **flat-box anomaly as open**. It isn't: it was a host-specific artifact
  of the Playwright-bundled Chromium and does not reproduce on a real GPU. Marked closed, with the
  system-Chrome requirement for visual checks.
- `2026-06-22-citadel-two-way-service-economy.md` was `status: done` (shipped as brief 100) but still
  sat in `todos/`. Moved to `todos/closed/`.

Open todos are now: farm perishability, engine audio, `@engine/ui` typography, OpenTTD influence
(reference), and the Citadel mesh Phase-3 cleanup (in progress).

## [2026-07-14] initiative | Citadel building art rebuilt from scratch as in-code 3D meshes

The 2D ASCII pixel-recipe art (`iso-draw.ts` primitive composition) couldn't reliably produce
recognizable complex buildings — blind procedural pixel art needs a render→look→adjust loop we kept
skipping (Wave 5's silhouette forms shipped broken, unseen). After the user asked whether generation
was "not good enough," the honest answer was: it's the *workflow* (no visual loop) + representational
pixel art is a weak spot — and their instinct (use a real 3D approach) was right. Two inline research
passes (how pros make iso art; how to store 3D in memory) landed on: model buildings as **indexed
triangle meshes** built from parametric primitives, project dimetric, z-buffer + flat-shade. Committed
`6cc32fb` (Phase 1 pipeline) + `d1e7c7c` (Phase 2 all-21) + corpus here.

**Pipeline** (`games/citadel/client/src/render/sprites/mesh/`): `Mesh {positions:Vec3[]; tris:{a,b,c,material}[]}`
(the universal indexed face set — not half-edge, we generate-then-render); primitive generators
`box/cylinder/cone/pyramid/gable` + `translate/scale/rotate/merge` + helpers (crenellation rings,
spire, windmill sails, water-wheel disc, banner, furrows, terraced pit). `renderMeshModel` projects
each vertex with the 2:1 dimetric transform matching `iso.ts`, back-face culls, runs a **per-pixel
z-buffer** (replaced a fragile primitive painter's sort), flat-shades each triangle by face-normal
onto 3 adjacent **Apollo** ramp steps (top brightest→right darkest), and draws a 1px silhouette/
depth-crease outline. Output is the existing `RasterizedRecipe`, so `atlas.ts` drops each in via
`MESH_OVERRIDES` — now all 21 base `bld/*` frames + the mill's 8 animation frames.

**All 21 modeled**, heights matching `BUILDING_HEIGHT_TILES` (keep/tower/mill 3, garrison/chapel/
town-hall/healer/mine/watchpost 2, rest 1): crenellated keep/tower/garrison, steepled chapel, green-
roof+cross healer, round-oven bakery, open-forge smith (distinct from bakery), water-wheel sawmill,
headframe mine, terraced-pit quarry, open-stall market, plaza public-square, cupola town-hall,
warehouse storehouse/tradingpost, furrowed-field farm, roofed well, log-pile woodcutter, and a
real **windmill** whose 4 sail blades animate across 8 mesh frames. The watchpost was reworked from a
"table + bowl" into a raised railed cabin (height bumped 1→2 in `citadel-renderer.ts` + matching
`showcase.ts`).

**Process worked because it was screenshot-gated:** built incrementally (3-building slice → browser
eyeball → all 21 → eyeball → fixed the 4 weak reads → eyeball), and the user's "mill still uses old
assets" catch surfaced the real bug — the mill is *animated*, so overriding only the base frame left
the renderer cycling old char frames; the fix overrides all 8. Gates every round: typecheck 0; Apollo
palette guard 8/8; @citadel/client 490/490. **Deferred to [Phase 3](todos/closed/2026-07-14-citadel-mesh-phase3-cleanup.md):**
`@lit` night frames (4 buildings still char at night), `iso-draw.ts` dead-code removal, and routing
the silhouette tests through the atlas (they currently test the now-unused char recipes).

## [2026-07-13] decision | Citadel adopts the Apollo-46 palette; the fixed-palette rule is now per-game

User request ("change the palette for the Citadel assets" → "do apollo for citadel"), acting on the
[palette-evaluation todo](todos/closed/2026-07-13-citadel-palette-evaluation.md) I'd filed as a follow-up to
Wave 5. Committed `83efacc` (code) + this corpus change. Run via `plan-split-dispatch`: 1 opus foundation
chunk (the palette module + role→colour mapping + the per-scope guard) + 3 Sonnet chunks (art import redirect,
UI + theme, test-expectation updates).

**Why:** EDG32's gamut has no desaturated olive-grey midtones — its greys are blue-tinted (`#5a6988`,
`#3a4466`), its mid-browns are rusts (`#be4a2f`) — which the [CC0-ingest spike](todos/closed/2026-07-11-citadel-external-cc0-art-ingest.md)
already proved is a poor fit for muted medieval naturals, and colour is the axis the day/night wash degrades
(the same reason Wave 5 leaned on silhouette). Apollo-46 (AdamCYounis) is built around natural material ramps
with exactly those earthy midtones. **Decision #28** in [citadel-decisions.md](wiki/citadel-decisions.md);
the repo-wide EDG32 rule in [decisions.md](wiki/decisions.md) is now **per-game** (engine + Farm stay EDG32).

**The migration was cheap because of an existing indirection.** Every Citadel colour already routed through
named `EDG.*` role constants with **zero raw hex**, so this was an *import redirect*, not a ~200-site rewrite.
New `games/citadel/client/src/render/citadel-palette.ts` exports `CITADEL_PAL` — the **same 32 role keys** as
engine `EDG`, remapped to Apollo hex **by role** with luminance ordering preserved within each ramp (verified
monotonic: neutral black→white, timber bark→cream, greens, blues). Citadel files import it as
`CITADEL_PAL as EDG`, so `EDG.rust` etc. keep working unchanged. One intentional overlap (`tan` shares
`yellow`'s swatch — Apollo has no distinct light orange-tan; pigeonhole, documented). Shared `@engine/ui`
chrome is re-skinned by injecting a Citadel Apollo `Theme` (`ui/citadel-theme.ts`) into the ~10 `renderTree`
calls — engine defaults untouched, so Farm keeps EDG32. `style.css`'s 5 raw hex → Apollo role equivalents.

**The guard is now per-scope.** `palette.test.ts` validates files under `games/citadel/` against Apollo and
everything else against EDG32. Because the engine never imports a game (locked dependency rule), the 46 Apollo
swatches are **inlined** in the engine-side scan and **pinned** to the Citadel module by a colocated Citadel
test (`citadel-palette.test.ts`) so the two copies cannot drift — the opus chunk caught that an
`@engine/core`→Citadel import would violate the dependency rule and took this route instead. Also removed a
stale-doc-comment allowlist entry (`siege-hud.ts` had `#fee761` in a provenance comment).

**Test-expectation fallout, fixed faithfully:** ~15 render/UI `*.test.ts` files built EXPECTED colours from
EDG32 and broke the instant the source went Apollo. Each was fixed by redirecting its `EDG` import to
`CITADEL_PAL` (or a raw EDG32 literal → the role reference / `nearestApollo`), preserving assertion intent —
no matcher weakened, nothing skipped.

Gates: typecheck 0; @engine/core **186/186** (Farm + engine still EDG32-clean under the per-scope guard);
@citadel/client **490/490**. **Caveat — first-pass colours:** the role→Apollo choices are picked for
hue/luminance fidelity but **not yet eyeballed in a real browser**; a `?showcase` pass to tune them is the
natural follow-up (objective per-scope guard + tests already pass, so the migration is sound; only the
aesthetic tuning is open).

## [2026-07-13] wave | 5 DONE — distinct silhouettes for the 8 look-alike box-buildings; the dispatch plan is complete

Wave 5, the last wave of the [remaining-work dispatch plan](todos/closed/2026-07-10-remaining-work-dispatch-plan.md)
(now complete — all of 1, 2, 2.5, 3, 3.5, 4, 5 landed). Brief-less; spec was the
[art-ingest todo](todos/closed/2026-07-11-citadel-external-cc0-art-ingest.md) whose CC0-ingest spike was
rejected, leaving silhouette differentiation as the real work. Committed `0d6c1b3` (code) + this corpus change.
Run via `plan-split-dispatch`: 1 opus chunk (pixel-art) + 1 Sonnet chunk (the independent test).

**The defect:** 8 of 21 `BUILDING_RECIPES` (`house`, `bakery`, `woodcutter`, `market`, `public-square`,
`watchpost`, `quarry`, `smith`, `sawmill`) rasterized to the same ~128×92 box with only a different roof
colour — and colour is the axis the day/night wash degrades, so at dusk a bakery and a house converged. This
contradicted `buildings.ts`'s own long-stated silhouette-first goal.

**The fix:** each now reads with colour stripped, via new `iso-draw.ts` form-styles/primitives (all EDG32,
within the 128×92 frame → zero atlas growth): `cottageStyle` gained `"cabin"` (woodcutter, reduced footprint)
and `"forge"` (smith, open-sided canopy on posts + back hearth); bakery got a hipped roof + larger domed oven
bulge + smoke plume; watchpost became a stilted raised platform that no longer reads as a house. `house` was
kept as the plain reference the rest diverge from. The opus chunk judged `market`/`public-square`/`quarry`
already distinct (alpha-mask evidence: market min pairwise 135, quarry's `openPit` already hutless) and left
them to avoid regression — a defensible narrowing, confirmed by the test.

**The independent test** (`buildings-silhouette.test.ts`, written by a separate chunk so the check stays out of
the hand that drew the art) proves all 8 pairwise-distinguishable on `silhouette.test.ts`'s bottom-anchored
alpha-mask Hamming metric: observed min house~bakery=19, floor set at 12, and RED-verified by forcing a
collision. Scoped to the 8 targets — the pre-existing untouched near-pairs (mine~healer=6,
storehouse~tradingpost=15) are out of this todo's scope.

Gates: typecheck 0; EDG32 palette guard 6/6; @citadel/client 485/485. Per the user the `?showcase` browser
verification was **skipped** at closeout (objective silhouette test stands; the visual eyeball is deferred).
Follow-up filed: a Citadel palette re-evaluation todo (EDG32's gamut lacks the desaturated olive-grey midtones
muted medieval naturals want — the same gap that sank the CC0-ingest spike).

## [2026-07-13] wave | 4 DONE — Challenge mode closed out; the dead decree levers re-point to autonomous sharp-mode behaviors

Wave 4 of the [remaining-work dispatch plan](todos/closed/2026-07-10-remaining-work-dispatch-plan.md) — brief 103,
committed `c2caecc` (code) + this corpus change. Run via `orchestrate` → `plan-split-dispatch` (opus
controller, 1 junior + 1 senior chunk).

**Scope 1 was already in code.** The mode plumbing (worker presets `cozyThreats:false`/`seedTown:false`/
`deferThreatsUntilBuildings:0`/`enableArmy:false` for `mode:"challenge"`) and the in-canvas cozy/challenge
picker landed earlier (`658bbeb`/`f65112d`) but were never closed out or tested. A read-only audit confirmed
all four flags round-trip correctly through `serializeSave`/`loadFromSave` and the modal→worker wiring is
intact — so scope 1 only needed the missing **test coverage** (a worker `mode→flags` mapping test, and
`enableArmy`/`deferThreatsUntilBuildings` save/load round-trips).

**Scope 2's real work was dead decree branches, not a broken sharp path.** The headline "what rotted" — the
inert `sack` fixture — was already fixed 2026-07-11 (`sharp-raid-path.test.ts` guards reachability). What
remained: three branches reading `p.activeDecrees`, a set nothing has written since the Phase-G purge of the
`setDecree` lever. Per **[decision #27](wiki/citadel-decisions.md)** they were **re-pointed to autonomous
behaviors gated on the sharp path** (`cozyThreats:false`), not resurrected as UI:
- conscription → the wall-manning defense term applies during an active sharp raid;
- rationing → the 25% consumption cut auto-engages only in sharp mode *and* only in bread deficit;
- tithe → relief-reserve cushion → siphons **bread only** into the reserve in sharp mode.

Cozy is byte-identical **by construction** (the `!cozy` branches never execute when `cozy=true`), confirmed by
the existing cozy guards. Falsified decree tests were rewritten to the new truth (trigger via
`cozyThreats:false`, cozy negatives kept as byte-identity guards) with **un-weakened** assertions.

**The bread-only tithe was a design call the build surfaced.** The first pass re-pointed the tithe as
"siphon 10% of *every* good" (its historical decree semantics). Both a parallel chunk and the verify gate
caught that this silently eroded `army.test.ts`'s exact tool counts. The controller adjudicated: the
tithe→reserve→cushion chain exists solely to buffer *bread* famine (the cushion only ever withdraws
`reliefReserve.bread`), so taxing tools/wood/stone was a purposeless drag — narrowed to **bread only**, which
made the mechanic purposeful *and* resolved the collision with no contortion of the army tests.

**Gates:** typecheck 0; @citadel/sim-core **309/309**; @citadel/client **483/483** (a pre-existing
`@engine/ui` symlink gap that broke client test-loading was fixed with `npm install` — untracked `node_modules`,
no source change). Pure integer arithmetic, **no new RNG draws**. The determinism ×3 + real-browser
`playtest-citadel` acceptance gates were **consciously skipped at closeout** (user call): no RNG change ⇒
reproducibility unaffected, cozy byte-identical by construction, and `sharp-raid-path.test.ts` already proves
the challenge start→Town→keep→raid→sack chain is reachable headlessly.

`activeDecrees` itself is left in place (a harmless always-empty set + snapshot passthrough); removing it is a
separate cleanup. **Next: Wave 5** (building silhouette differentiation, render-only — the last wave).

## [2026-07-13] wave | 3.5 DONE — the pop-6-7 deadlock breaks; the blocker was worker allocation, not immigration

Wave 3.5 shipped as `bbca1e9`. The P1 [solo-town-tier deadlock](todos/closed/2026-07-11-citadel-solo-town-tier-unreachable.md) had its root-cause narrative **corrected a second time**. The todo (itself the corrected replacement of an even-earlier "unreachable" claim) diagnosed an *immigration hard-stop at zero bread surplus* and scoped an immigration trickle floor. Built that first — it is clean, byte-identical on every baseline, unit-tested (10 tests), covers the isolated single-bakery break-even case — **and it made zero difference to the actual deadlock** (the todo-exact drip ended at pop 7/Village with *and* without it).

The census settled it: **25 population increases** over the run. Immigration was never the wall — arrivals come freely on the ~40 surplus/break-even days. The deadlock is **worker allocation**, and it took three peeled layers to see the whole shape:

1. **`removeOneVillager` removed the NEWEST villager on starvation** (highest id, LIFO). At bread-carrying-capacity (one bakery feeds ~6) any 7th arrival — the one heading to staff the idle second bakery — was exactly who starvation dropped next. **Growth was structurally reversed.** The starvation path now passes `{ preferRedundant: true }` and drops a *redundant* worker (one on a glutted-output producer) instead; disease/raid casualties still take the newest, so their semantics are untouched. This one change **alone** reaches Town (day 99).
2. **Assignment staffed the second farm/mill before the second bakery.** Villagers commit to a job and don't switch, so early arrivals staffed the 2nd farm (grain) and 2nd mill (flour) — gluttng both to 500+ — while the 2nd *bakery* (the bread bottleneck) stayed idle. A **glut-skip** steers a second worker past a producer whose output is already ≥8 days of supply toward the scarce good; bounded to already-staffed types (bootstrap's first-of-type never skipped) with a no-skip fallback pass so nobody idles for it. With both, the escape accelerates to **Town day 53**.
3. The immigration trickle is **kept but demoted** — a mis-scoped fix for a mis-diagnosed cause, retained only because it is genuinely byte-identical and does help the clean break-even case.

**The lesson (third telling of this same P1):** a determinism/byte-identity gate proves *reproducibility*, and a unit test proves a *mechanism*, but neither proves the *diagnosis*. Both earlier root-cause stories ("unreachable", then "immigration hard-stop") were internally coherent and wrong; only a per-day **census of the actual failing run** — counting arrivals, watching which building each staffs, seeing which villager starvation drops — exposed the real loop. When a fix built exactly to spec changes nothing, re-measure the premise, don't re-tune the fix.

Gates: typecheck 0; full repo tests 0 (citadel sim-core **301**, +15: `immigration.test` + `deadlock-allocation.test`); Citadel determinism **MATCH ×3 seeds**; grow/sack baselines drift **only in grain counts** (redundant-removal drops a grain worker vs the newest; pop/bread/happiness/tier/outcomes identical); `starve` still `gameOver=true`. **Deferred P2:** the town reaches Town then oscillates back to Village — bread sits at break-even and grain/flour still glut — the cadence imbalance (farms≫mills≫bakeries) + the happiness throttle (services unstaffed → low happiness → throttled output). A balance pass on cycle rates + service coverage, not an allocation fix.

## [2026-07-11] wave | 3 DONE — disease counterplay + the departing raid, and the playtest found the real wall

Briefs [102](todos/closed/102-citadel-disease-counterplay.md) + [113](todos/closed/113-citadel-raid-gets-a-body.md) shipped as `c22145e` (three parallel junior/Sonnet chunks, disjoint lanes, controller design gate first). The gate's biggest catch was **113's premise being stale**: the raid body — positioned raiders, BFS march, *spatial* garrison interception, snapshot, client interp render — had existed since `af31818` (2026-06-26); the grilled brief specced a system that was already built. The actual gap was one behavior: a cozy raider vanished at the keep the tick it pilfered. It now walks home (`RaiderState.leaving`, the walked path reversed), with arrival effects and the event stream byte-unchanged and the sharp path proven byte-identical. 102 landed the settled smallest set — well coverage multiplies onset (×(1−0.5·fraction), no-op at zero wells, draw-count pinned by an rng-stride test), healer named in outbreak copy, both mechanics stated in the inspect panel.

**The verification story matters more than the diff.** Unit tests and byte-identity were green in minutes; the browser acceptance ("a raid must be *seen*") took five probe iterations and ended somewhere unexpected: three live solo runs (290, 300, and 536 in-game days, three escalating strategies) all equilibrated at **pop 7–9, wood pinned at ~1, Town tier never reached** — services steal bread-chain workers, the chain never banks the surplus immigration needs, and wood income is the first casualty. The headless `sack` scenario "reaches Town honestly" only because it **injects 5 wood + 2 stone per day**. So the raid was verified through `?mp` (the town-hall anchors the raid clock at Hamlet and placement is free — same client render path, same sim systems): raid seen marching in ~17 days, pilfering at distance 2, the distance series retracing 2→113 over 16 days, edge despawn — screenshots + a 2599-sample trajectory. The wall itself is filed as **P1** [solo-town-tier-unreachable](todos/closed/2026-07-11-citadel-solo-town-tier-unreachable.md): keep/garrison/raids are currently unreachable content in solo, and it — not anything in brief 103 — is what gates 103's "challenge run playable in a real browser" acceptance. The [2026-06-22 playtest-findings todo](todos/closed/2026-06-22-citadel-playtest-findings.md) closed fully (P3 was its last open item).

## [2026-07-11] wave | 2.5 DONE — headless JSON run reports for both games

Wave 2.5 of the [dispatch plan](todos/closed/2026-07-10-remaining-work-dispatch-plan.md) shipped as `d224b09`: a generic `RunReport<TDay,TEnd>` envelope in `@engine/core/sim` plus symmetric `REPORT=1` / `REPORT_FILE=` flags on both headless runners, so "how did this run go?" is now a JSON file instead of console-prose archaeology. Two parallel junior/Sonnet chunks on disjoint lanes (engine envelope + run-sim; citadel-sim against the controller-pinned contract) — the contract was settled up front, which is what let both run at once.

Two design points worth keeping: **(1) reports carry no timestamps or git info by contract**, so the same seed yields a byte-identical file — the report itself becomes determinism evidence, and double-run `cmp` is the cheap check. **(2) The two event feeds needed different collectors** because their caps differ in kind: Farm's `EventFeedSystem` entries carry their own ticks, so a per-tick high-water harvest is provably complete (`missed: 0`); Citadel's `recentEvents` is a capped 20-tail of bare strings, so the collector samples every tick (gated behind `REPORT` — zero cost otherwise) and reconciles against the monotonic `eventsSeq`, reporting any unattributable gap as `missed` instead of silently losing events — the same honesty the toast dedup needed in brief 97.

Also learned: the `play.mjs` DOM-scrape staleness extracted from the closed phase-A playtest todo was **already fixed** — `main.ts` exposes `__citadel.snapshot()` and `readHud()` prefers it. The scripted-action layer ("play headlessly") was deliberately deferred; file a fresh todo when something needs it. Gates: typecheck 0, full repo tests exit 0, Farm determinism MATCH ×3, Citadel byte-identical ×3 seeds + vs pre-change code on grow/sack. Todo → `closed/`. Next: Wave 3 (102 + 113).

## [2026-07-11] maintenance | todo-queue closure sweep + the dispatch plan rebuilt (Waves 2.5 and 5 added)

A corpus maintenance pass ahead of the Wave-3 run: audited all 16 open `todos/` files against what has actually shipped, **closed the 7 whose work is fully discharged**, and rebuilt the [dispatch plan](todos/closed/2026-07-10-remaining-work-dispatch-plan.md) around what remains.

**Closed** (moved to `todos/closed/`, each with a closure note): the three historical **build-order docs** (2026-06-12 Farm set — every child done; 2026-06-18 Citadel — superseded by the cozy pivot; 2026-06-28 cozy pivot — all phases A–I shipped and playtested); the **2026-07-02 full-repo review findings** — all 40 findings executed via briefs 97/98/99/110, every one now done, so the triage doc is discharged; the two **2026-06-27 entity todos** (movement feel → brief 104 done; count-matches-population → brief 105 scope 1 done, the MP owner-filter half parked and tracked on [citadel-mp-deprecated.md](wiki/citadel-mp-deprecated.md)); and the **2026-07-01 phase-A playtest log** — its one live finding (the `play.mjs` driver still DOM-scrapes a HUD that moved in-canvas 2026-06-30) was **extracted into the [headless-JSON todo](todos/closed/2026-07-11-headless-json-run-for-both-games.md)** before closing, as the browser-side sibling of the same "runs must be machine-readable" problem. Inbound links from live pages (wiki, log, citadel-apr, brief 107) repointed to `todos/closed/`; immutable done-briefs left untouched per convention.

**Stays open, deliberately:** the OpenTTD influence note (standing reference by its own header), the perishability / typography / audio todos (they are the specs for parked briefs 101 / engine-18 / engine-19), and the citadel-playtest-findings todo (its last finding, P3, is brief 102 — Wave 3 closes it).

**The plan rebuilt:** Waves 1–2 are done, so the remaining order is **Wave 2.5** (new: [headless JSON run mode](todos/closed/2026-07-11-headless-json-run-for-both-games.md), read-only scope, sequenced first because 102/113/103 all carry headless-verification gates and today both runners emit console prose) → **Wave 3** (102 disease counterplay + 113 raid body, design gate first) → **Wave 4** (103 challenge mode — its `sack` blocker was fixed 2026-07-11, `7c76522`/`36382d2`, so the wave is unblocked; the brief's stale "army/territory active" acceptance line still needs fixing before the split) → **Wave 5** (new: [building silhouette differentiation](todos/closed/2026-07-11-citadel-external-cc0-art-ingest.md), render-only, sequenced last so gameplay isn't queued behind art polish). Lint green.

## [2026-07-11] spike | free CC0 art can't be baked into EDG32 — and the attempt found the real art defect

Asked to find free online assets for Citadel, download them, bake them, and use them. **Prototyped it; it does not work.** Recording the negative result so nobody spends the day re-deriving it. Evidence page: [verify/2026-07-11-citadel-art/](verify/2026-07-11-citadel-art/README.md).

**Geometry and licence were never the problem — which is why it was worth testing rather than dismissing.** [rubberduck's iso medieval buildings](https://opengameart.org/content/isometric-medieval-buildings) are genuinely CC0, no attribution, and the fit is almost suspiciously good: Citadel is 2:1 dimetric on a 32×16 tile at `ISO_ART_SCALE = 2`, its real frames run 64×62 → 192×186 (typically 128×92), and the pack's "64×32" variant trims to ~255×269 and downscales straight into that box. Everything lined up except the pixels.

**Two mapping strategies, one failure.** Nearest-colour quantization (weighted RGB → `nearestEdg32`) snapped **every** timber and shingle to hot rust; Bayer dithering added noise without moving the hue. A deliberately smarter second pass — classify each pixel into a material (roof/timber/plaster/stone/foliage) by hue+saturation, then map its *luminance* onto a hand-picked EDG32 ramp per material, so colour is never chosen by proximity and *cannot* snap to rust by accident — fixed the hue story and produced **per-pixel speckle** instead.

**The mechanism, which is the durable part.** Plotting the source's 60 heaviest colours against all 32 swatches shows EDG32 holds exactly **two** low-saturation mid-tones — `#c0cbdc` and `#8b9bb4` — and **both are cool blue-greys**. The palette has **no warm neutral at all**; its warm family leaps from a near-black brown (`#733e39`) to saturated rusts (`#b86f50`, `#be4a2f`). Photoreal renders are made almost entirely of the weathered grey-brown that falls in that hole, so the nearest available colour is *always* a rust. Compounding it, the source carries photographic texture (individual shingles, wood grain) that survives downscaling as high-frequency noise, which any 32-colour mapping quantizes into confetti. This is a **gamut + texture-frequency mismatch, not a tuning bug** — no third quantizer is worth writing. The corollary: only ingest art that is *already* low-bit pixel art on a limited vivid palette. A survey (OpenGameArt CC0-Isometric, Kenney Medieval RTS, josepharaoh99) found the CC0 iso-medieval ecosystem is **dominated by rendered art** — there is no easy win waiting to be downloaded. The *"no external art pipeline"* line in [decisions.md](wiki/decisions.md) **stands unamended**, and EDG32 is untouched. Also flagged [400+ Isometric Town Tiles](https://opengameart.org/content/400-isometric-town-tiles) as a licence trap: its own page admits some tiles are 20+ years old with *authors lost to time*, which is an unverifiable chain of title, not a formality.

**What the spike found instead is worth more than the imports were.** Rasterizing all 21 `BUILDING_RECIPES` to compare against the candidates shows **8 of them are the same 128×92 box with a different roof hue** — `house`, `bakery`, `woodcutter`, `market`, `public-square`, `watchpost`, `quarry`, `sawmill`, `smith`. That flatly contradicts the file's own header, which claims each type uses "a distinct FORM … so the *silhouette* — not just the colour — tells a mill from a mine." For those eight it does not. Colour is also the **worst** axis to lean on here, because the day/night wash tints everything: at dusk a red-roofed bakery and an orange-roofed house converge. And `iso-draw.ts` already exports the primitives to fix it (`isoAnvil`, `isoLogPile`, `isoWaterWheel`, `isoQuarryPit`, `isoChimney`, `isoBanner`…), simply unused by these types. The todo is therefore repointed at **silhouette differentiation**, gated on a colour-stripped silhouette test, with the CC0 renders kept as **visual reference only** — no pixels ingested, no licence obligations, no decision amended.

## [2026-07-11] fix | the `sack` fixture was inert, and three green tests said otherwise

Chased the `sack` drift before Wave 3, because brief 113 is about to rebuild the raid on exactly that machinery. It was not drift. **The fixture was structurally inert, and had been since 2026-07-01.**

**Four defects, each hiding the next.** (1) `cozyThreats` defaults to **true**, and under the cozy contract a raid pilfers and leaves — it *cannot sack*. The `siege`/`sack` scenarios never passed the flag, so from the day the cozy pivot landed they asserted nothing. (2) Fixing that exposed the keep being **Town-locked** (`TIER_LOCK.keep`) while the scenario ordered it on **day 0 at Hamlet** — rejected, so `RaidSpawnSystem` short-circuited on `keepPosition === null`: no keep, no raid clock, no threat, nothing to sack. **This was never a silent reject** — the run *printed* `a keep needs Town tier`, then **exited 0** and printed a cheerful economy summary. The fixture logged its own failure and reported success; that, not silence, is the trap. (3) The `popCap 6` vs the promised `24` was **created by fixing (1)**: the sharp path also un-gates sharp fire, which *razes* instead of smouldering, and the old 3-tile pitch sat every house inside `FireSystem`'s Manhattan-4 ignition window. Cozy fire had been masking a layout that could not survive the rules the fixture claims to test. (4) Brief **110 doubled the world to 192×192**; raiders march ~6.7 tiles/day from a **map edge**, so a raid is now **~15 days in transit, not ~7**, and the scenario's "40 days is enough" comment was arithmetic done on the old map. The sack now lands on day 50, and `sack` defaults to 70 days.

**The fix is a real playthrough, not a forced flag.** Tier was deliberately **not** pre-unlocked — `TIER_LOCK` is the gate Challenge (103) must honour, and pre-unlocking would have asserted *around* the mechanism that broke. Instead the town is re-laid for a principled reason (the brief-100 `starve` precedent): a **4-column / 5-row lattice** holds every wooden building to **≤2 wooden neighbours** inside the ignition window, so spontaneous fire is *structurally impossible*. The town is fireproof **by layout** — the exact lesson sharp fire exists to teach. It grows honestly, earns Town on day 12, and raises the keep through the real gate. The fixture now prints `PASS`/`FAIL` and **exits 1 on failure**; it rotted because nothing ever said it had.

**The finding worth carrying forward — three guards, three different claims, and the gap between them is where this lived.** Two sharp-sack tests already existed and **passed for the entire time the fixture was rotting**, because they poke `lp.tier = "Town"` directly and walk straight past `TIER_LOCK`. So the sharp *resolution* was never broken; its **reachability** was, and no test could see it. The byte-identity guard proves the path is **unchanged**. Those two prove **the math still works**. **Nothing proved a player could get there.** New `sharp-raid-path.test.ts` covers precisely that third claim — it never assigns `tier`, and fails if any link in `grow → earn Town → keep clears TIER_LOCK → raid clock anchors → raider marches → sacked` breaks. Scope notes were added to both older guards so the next reader cannot mistake "unchanged", or "the math works", for "it works". Cozy path byte-identical throughout; 270 tests. Unblocks **103**; de-risks **113**, whose "the sharp resolution stays reachable, byte-identical" acceptance would otherwise have been *vacuously satisfiable*.

## [2026-07-11] brief | 98 DONE — the market wall closes a trade, and escrow makes three bugs unrepresentable

The wall had been **charging AP for a loop that never closed**. `BUY_REQUEST` was dutifully forwarded to the seller's inbox and consumed by nobody; `TRADE_COMPLETED` was never sent in production code although three readers waited for it; the `marketOffers` belief that aggressive/hoarder/opportunist all gate their buying on was written **only by test fixtures**, so the buy path could not fire in a live run; and `sell-from-wall` carried an AP cost with no ActSystem case behind it. A designed protocol, fully specified, entirely inert — and still billing the agents for it.

**The design choice that carried the brief was escrow-at-post.** `POST_OFFER` now debits the seller immediately and parks the consumed **quality tiers** on the offer itself (a new `debitCropDetailed` reports which tiers a debit ate, which the plain `debitCrop` from brief 99 didn't need to). The consequence is that **the wall, not the seller, owns listed stock** — and that single relocation of ownership makes three separate bugs *unrepresentable* rather than merely guarded: an uncovered listing is never stored, so oversell cannot occur; two buyers racing one offer cannot both be filled, because `settleBuy` is all-or-nothing and deletes the offer; and "the seller's stock vanished before settlement" cannot happen, because the goods already left their inventory at post time. That is the difference between checking for a bad state and arranging for it not to exist.

**Scheduler placement was the other thing that could only be gotten right once.** The new `WallTradeSystem` reads the forwarded request out of the seller's farmer inbox, so it must run **after** `InboxDispatchSystem` delivers it and **before** `PerceiveSystem` unconditionally wipes every farmer inbox. **SNOOP is the only band satisfying both.** Its `TRADE_COMPLETED` is `bus.send`-queued rather than delivered inline, so trust and event-feed snoop it on the following tick — meaning the *band* is load-bearing but the position within it is not. Settlement always uses the **offer's** price, never the buyer's possibly-stale claimed price. Escrow returns to the seller on `CANCEL_OFFER`, on the `OFFER_TTL_DAYS = 3` sweep, or through the new `sell-from-wall` intent (personalities pull their own listings near run end), so `offersById` is bounded and no stock strands.

**Acceptance was an actual run, not a code read** — the brief insisted on it, and rightly: **42 / 36 / 40 completed wall trades** on seeds `0xc0ffee` / `1` / `42` over 40 days. Goods now circulate peer-to-peer at sellers' prices instead of only through the shopkeeper's ~64% haircut, and listed crops leave the net-worth leaderboard until they sell or the TTL returns them. Baseline moved by design. Gates: typecheck 0; `@farm/sim-core` **834** (+5 — gold+stock conservation, bounded offers, escrow-rejects-uncovered, insolvent-buyer-moves-nothing, two-buyer race); full-repo test exit 0; determinism **MATCH ×3**, with no new RNG draws (the `market.offerId` fork is untouched). `economy.md` + `system-ordering.md` updated. **Wave 2 is complete.**

## [2026-07-11] brief | 99 DONE — the P2 debt batch, and the gate that was blind where it mattered

Findings 28–34 plus the `maxDays` deletion (#18), dispatched as five chunks on disjoint file lanes. **The classification call worth recording: the rng+auction chunk was promoted to senior/opus not because it was large but because the determinism gate is blind exactly there.** `CHECK_DETERMINISM` proves a run *reproduces*; it cannot tell a *correct* rng change from a *wrong-but-still-deterministic* one — a botched fork produces a different, perfectly stable baseline and passes every gate. Where the safety net doesn't reach, put the stronger seat. Everything else stayed junior.

**The substance.** Item 28's `debitCrop` is now the only path that decrements crops (zero `crops[…] -=` sites survive outside it), and `moveNormalQuality` was **deleted rather than fixed** — it only ever touched the `normal` tier regardless of what the giver actually held, which *was* the phantom-tier bug rather than a site suffering from it. Item 30's "wire or delete" was decided as **delete**: the `deliver-contract` paid no-op and the entire CNP contract-net (coordinator, registry, protocol) are gone. Item 31: ShopSlateSystem moved to a named `fork("shop-slate")`; the auction took the **runner-up ladder over escrow**, because escrowing at bid time would have to reach into farmer inventory on every bid *and* duplicate the shopkeeper's gold accounting, racing its own debit — the less invasive fix was the more correct one; and the festival tie-break now **spends** the rng draw it was already taking (uniform pick among tied leaders) instead of discarding it, which removes a low-id bias for free, at an identical draw count. Items 33/34 (Citadel perf) were held to **byte-identity** and proven against the pre-wave commit in a throwaway worktree.

**The Farm baseline moved and explains itself** (40 days, seed `0xc0ffee`): unsold crops **13,404 → 9,037** while total gold **21,475 → 19,687**. More crops selling for *less* money is not a regression — it is exactly the mispricing item 28 predicted, now corrected: phantom quality tiers had been inflating sale prices, so honest accounting means higher volume at truthful (lower) prices. Weather flips on day 1, which is the fingerprint of the shop-slate fork no longer draining the shared top-level stream — the decoupling *is* the fix.

**One adjudication.** The wave's single failing test was item 32's own new one, and the **test** was wrong, not the fix. It asserted `lastFacing.size > 0`, but `resolveFacing` only writes `lastFacing` when a farmer is actually moving (`dx`/`dy` ≠ 0) — a few ticks into a fresh sim they can all be standing still, so an empty map is *correct behaviour*. Repointed at `lastIntention`, which is recorded for every AI farmer the first time it is seen and therefore witnesses the same claim (this object was threaded through) without depending on movement. A test that only passes when someone happens to be walking was never testing what it said it was.

**Operational note:** a session-limit kill took three of the five chunks down mid-*verification* (their edits had already landed). The recovery was to re-derive the tree's actual state from the gates rather than trust the agents' last words — typecheck, all seven suites, both determinism checks, and a worktree byte-compare. Gates: typecheck 0; farm sim-core 829/829, citadel sim-core 267, citadel client 471, engine core 184, farm client 196, farm server 31, citadel server 10. Farm **MATCH ×3** (moved by design); Citadel **MATCH ×3 + byte-identical**. Next: **brief 98** (wire the market wall).

## [2026-07-10] brief | Wave 1 DONE (106, 104, 105) — Citadel client render polish, dispatched

First wave of the remaining-work dispatch plan, run through `plan-split-dispatch`: two junior/Sonnet chunks in parallel on **disjoint file lanes** — 1A owned `main.ts` + `ui/`, 1B owned `render/*` — so a single shared working tree was safe without a worktree. Both render-only, zero sim/determinism exposure. **106** (`242dbbe`): the five siege/hazard DOM readouts + the mode label migrate onto a retained `@engine/ui` widget (`ui/siege-hud.ts`), built once and `refresh`ed per frame on the `resource-hud` pattern (EDG-only, aria-live mirror, click-consuming rect) — the Citadel client now has **zero gameplay DOM UI except the load/save file-input**. **104** (`26deb45`) is now complete on all four items: item 2 added a **hysteretic** L/R facing flip to `VillagerHeadingTracker` (commits a new facing only when the smoothed horizontal heading `|ux|` clears `FACING_FLIP_DEADZONE=0.3`, else holds — so a 4-connected staircase path doesn't strobe the sprite), reusing the pre-existing `Canvas2dSprite.flipX`; item 4 routed the ambient crowd's bob through the same `gaitOffset` villagers use. **105 scope 1** (`26deb45`): ambient pedestrians made clearly non-villager (`PED_SIZE` 0.8→0.6 tile, `alpha 0.55`). **The one non-obvious find:** the crowd dim had to be applied as the sprite's own `alpha`, **not** the tint's alpha byte — the subagent traced `tintFloats` in `webgpu/renderer.ts` and confirmed the WebGPU backend discards a tint's alpha channel, so a tint-alpha dim would have silently no-op'd on real hardware while passing every unit test. **105 scope 2** (MP snapshot owner-filter) stays parked with MP (#21). Gates: typecheck 0, `@citadel/client` 471/471, `@engine/core` palette guard 184/184; browser-verified on real WebGPU (the 106 HUD renders and updates live; town renders cleanly with figures on the roads, no smearing, `reloads:0`). The facing hysteresis and the crowd/villager bob-parity are additionally pinned by numeric tests (hand-derived iso heading sequences; an exact `gaitOffset` frame-for-frame proof), which is the right division of labour: the browser proves no integration/render breakage, the tests prove the sub-pixel temporal behaviour a static frame can't show. Next: **Wave 2** (Farm sim-core economy — 99 then 98, baseline-moving).

## [2026-07-10] plan | the remaining-work dispatch plan, and two things the briefs got wrong about themselves

With #26's two gating briefs (**110**, **100**) landed, the rest of the queue — `{102, 99, 106, 104, 105, 98}` plus the unblocked **103** and **113** — is planned as four sequential `plan-split-dispatch` waves in [todos/2026-07-10-remaining-work-dispatch-plan.md](todos/closed/2026-07-10-remaining-work-dispatch-plan.md): (1) Citadel client render-only, (2) Farm sim-core economy, (3) Citadel gameplay behind a design gate, (4) Challenge mode last. The ordering is not #26's — it is #26's set, re-sequenced by what the briefs actually depend on.

**Planning found more than it expected, which is the argument for planning against the code rather than the queue.** Three collisions: 104 item 4 and 105 scope 1 edit the same `ambient-crowd.ts` (they ship as one chunk, and 104 says so itself); 99's Citadel item 34 touches the Citadel client render path, so it cannot run beside Wave 1; 99's `maxDays` deletion (#18) is wide and merge-hostile and wants its own serialized chunk. Two briefs are stale about their own state: **113's scope 1 is already done** — it landed early inside brief 110 (`0fd66c0`), and the brief says "do not redo this step" — and **103's dependency on brief 97 chunk 4 is already satisfied**, since 97 closed 2026-07-10 with `releaseWorkersAt` at all four removal sites. **103 also contradicts itself**: its 2026-07-10 reshape header says `enableArmy` stays `false` (decisions #23/#24), while its Acceptance section still demands "army/territory active". The acceptance line is stale and must be fixed before Wave 4 splits.

**The load-bearing find is a bug no brief owns.** Brief 100's closeout noted in passing that `SCENARIO=sack` "already failed to sack at HEAD — pre-existing drift", correctly disclaimed it, and moved on. It is now captured as [todos/closed/2026-07-10-citadel-sack-scenario-drift.md](todos/closed/2026-07-10-citadel-sack-scenario-drift.md), because `sack` is the **only fixture that exercises the sharp (`cozyThreats:false`) raid resolution end to end** — the path frozen since the cozy pivot and guarded solely by a byte-identity regression test, which proves the path *hasn't changed*, not that it *works*. That makes it a hard blocker for **103**, whose acceptance is literally "start→sack-or-survive", and a live risk to **113**, whose "sharp resolution stays reachable, byte-identical" is vacuously satisfiable if the sharp resolution is already unreachable. Prime suspect: the scenario may not pass `cozyThreats:false` at all, in which case it has been running the cozy pilfer-and-leave resolution — which by contract *never* sacks — since 2026-07-01, and the fixture has been meaningless ever since.

## [2026-07-10] brief | 100 DONE — the service loop's upside, and the rounding change that nearly took its credit

The OpenTTD-style downside shipped 2026-06-27 and Phase H softened it into a throttle. The **upside** — a reward for a *well-served* building — never did, and it was the largest tracked gameplay gap in Citadel: *"it bloomed because of what I built"* had no mechanic. It has one now, built as the brief insisted: **one curve, not two mechanisms.** `bufferServiceFactor(buffer, cap, serviceEma)` **replaces** `bufferThrottleFactor` at the call site. Above the 0.6 fill knee it *is* the stockpile-pressure throttle; below it, a producer whose rolling service EWMA clears `SERVICE_BONUS_BAND = 0.75` ramps to `PRODUCTIVITY_BONUS_CEIL = 1.25`. A backed-up buffer can never earn a bonus (it is above the knee by definition); a well-served one can never be throttled. Thriving/starved = `1.25 / 0.6 ≈ 2.08×`, and nothing returns 0 — the cozy floor (#9) is untouched. Growth: `arrivalFactor(happiness, townService)` carves `SERVICE_ARRIVAL_WEIGHT = 0.1` **out of** the immigration roll's existing `0.7..1.0` band rather than adding a second growth source beside the bread gate, so happiness alone now tops out at `0.9` and a stocked-but-stagnant town stops attracting people.

**The finding: a rounding change nearly took the credit for the mechanic.** The in-progress implementation floored output **once**, at the end, carrying the fractional remainder — across *every* multiplier (`base × season × hall × happiness × service`). Its premise was right (producers emit 2–3/cycle, so `floor(2 × 1.25) === 2` rounds the bonus to nothing); its scope was not. Measured on the 60-day headless `grow` run, with a third house added so population is **food-limited rather than housing-capped** (the old 2-house fixture pinned pop at its cap of 12 and hid the equilibrium entirely): `main` **9–10** → global carry with the bonus neutralized **14** → global carry + bonus **15** → **carry scoped to the service factor + bonus 12**. The carry alone did the work; the brief's own mechanic was worth a single villager on top. It was also silently strengthening the happiness throttle, the town-hall lift, and the seasonal grain multiplier — three numbers tuned in a floor-per-step world. Scoped to the service factor, the bonus still pays out (9–10 → 12, inside the brief's 12–15 band), which **disproves the WIP's justification**: a global carry was never needed to make 1.25× mean 1.25×. When the curve returns exactly 1 (the common case) `outputRemainder` stays 0 and a building is bit-for-bit unchanged.

**Two bugs no test would have caught.** (1) The service EWMA was sampled at the **cycle timer**, above the converter's input-draw guard. A bakery with no flour `continue`s there — but had already recorded `fill = 0`, because its buffer is empty *precisely because it never baked*. Measured: `serviceEma ≈ 1.0` on a bakery that produced zero bread. It would have collected the 1.25× the instant flour returned and lit the new render cue while starving. The EWMA is now folded in **at the emit**, so every `continue` between the timer and the emit earns nothing. (2) The `starve` scenario stopped starving — the economy got strong enough that a *connected* minimal town survives. Rather than re-fit its food numbers, the fixture is now **deliberately badly laid out**: each producer at the end of a 16-tile spoke from the storehouse. Everything is connected (production requires it), but hauler round trips dominate the cycle, buffers back up, the EWMA never clears the band, and the throttle pulls output to the floor. It starves *because of how it was built* — the brief's thesis restated as a fixture. (`sack` already failed to sack **at HEAD**; pre-existing scenario drift, not caused here.)

**Legibility (scope 3).** `BuildingSnapshot.wellServed` is render-only (the sim never reads it back) and false for houses, unstaffed buildings, and non-producers. It drives `wellServedGlowQuads` — a soft, slowly-breathing cream ground pool (`EDG.cream`, deliberately not `orange` = fire nor `gold` = the disconnected pip), stamped through the same `pushLightPool` helper as the night light pool but **ungated by `nightFactor`**: the question "which buildings is the town keeping up with?" must be answerable at any hour without opening the coverage overlay. First cut was one ring at `alpha 0.1` and was **invisible over the terracotta road carpet** in a real-GPU screenshot at default zoom; it is now a two-ring falloff at `0.18`, mirroring `fireGlowQuads`. Lesson repeated: a render cue is not verified until it has been *looked at* on a real GPU.

**Gates.** Typecheck 0; **2108 tests** across all ten workspaces (+20 sim-core `service-economy.test.ts`, +7 client fx). Citadel determinism **MATCH ×3** (seeds `0x1a2b3c4d`/`0xc0ffee`/`0x2a`, `grow`, 40d, byte-identical paired runs). Headless: `grow` 60d **pop 12/18** food-limited (baseline **moved by design**), `starve` → `gameOver=true`, `siege`/`sack`/`fire`/`disease` as documented. Browser-verified on real WebGPU: 4 producers flagged `wellServed` (2 farms, 1 mill, 1 bakery), **0 houses, 0 unstaffed, 0 roads**. Source todo [2026-06-22-citadel-two-way-service-economy](todos/closed/2026-06-22-citadel-two-way-service-economy.md) closed — both halves of the loop now exist.

## [2026-07-10] brief | 110 DONE — the solo world grows to 192×192; the windowed bake goes live

Part 1 (`8e930f3`) had made the iso projection a runtime object and fixed the windowing maths, but nothing generated a world big enough to exercise either. Part 2 (`0fd66c0`) grows the **solo** world to 192×192 per decision #22 — the smallest size whose iso texture (6144×3088) crosses the `4096²` threshold — so briefs 21/22's windowed bake stops being dead code. **Browser-verified on a real WebGPU GPU**, the acceptance bar precisely because that path had *never executed*: `terrain()` → 192×192, `windowed` → true, panning to all four corners re-bakes 6× with the `IncrementalQueue` draining to 0 each time and the baked window containing the camera every time; a house placed at tile (100,100) — past the old 96 bound — lands and renders registered with its terrain. That last check is brief 108's item 4 and review-findings item 35, verified in solo.

**Three bugs surfaced that no test could see**, sharing one shape: *a value derived from a mutable default, or from a world size, that nothing forced to agree.*

**(1) Resource density was keyed to the mutable default world size** — the nastiest. `generateTerrain` scaled its blob counts (5 groves / 3 veins, tuned for 96×96) by `areaScale = width·height / (WORLD_WIDTH · WORLD_HEIGHT)`. But `WORLD_WIDTH` is the *default*, so the default world **always** scored `areaScale = 1` however large it grew. Raising the default to 192 quartered resource density across the whole game, silently, with every test still green: measured over 100 seeds, the walk from the core box to the nearest grove doubled (forest p50 17 → 41; stone p50 22 → 57, max 152). Anchored now to a fixed `RESOURCE_DENSITY_REFERENCE_AREA = 96*96`; with density restored, 192×192 reads like 96×96. This is exactly the trap the brief's own Notes warned about — *"an exported constant is what let the client silently disagree with the sim"* — surfacing where nobody was looking for it.

**(2) `tileKey` was non-injective at the map edges, at every world size.** It packed `ty·WORLD_WIDTH + tx`, while `neighbourMask` probes `tx±1`: so `tileKey(W, ty) === tileKey(0, ty+1)` and `tileKey(-1, ty) === tileKey(W-1, ty-1)`. A road on the east-edge column reported a connection to a road on the opposite edge one row down — never *visible* only because a centred town never touches the map edge. Now a fixed `TILE_KEY_STRIDE = 4096`, the precedent `ambient-crowd.ts` already used. Along the way: **two of the three hardcoded `const W = 96` strides in `sim-bootstrap.test.ts` were passing for the wrong reason** (a wrong index that happened to hold the expected value); only the third failed when the world grew.

**(3) `launchAttack` was not gated on `enableArmy`.** Decision #23 freezes `ArmySystem`, but `enableArmy:false` only unregisters the *system* — the handler still debited `attacker.stockpiles.tools` and pushed an `ArmyState` nothing resolved or removed. Confirmed by removing the gate: 20 commands leave `state.armies.length === 20` and the tools gone. Flip and gate landed in one change, as #15 warned and #23 inherited. Brief 113's scope 1 is therefore already done.

**Decision #25's bound is measured, not assumed.** `repairSolvability` guaranteed resources were *reachable*, not *near*; on 96×96 the map bounded the distance, on 192×192 it does not. Over 100 seeds with density held constant the 96×96 world's nearest-resource walk distance never exceeded **67**, so `RESOURCE_MAX_DISTANCE = 70` makes the big world *never worse than the small world ever was* — clipping the 192 stone tail from 86 to 70 while repairing ~5% of stone seeds and 0% of forest, so Phase I's resource-poor maps (and the trading post that serves them) survive. The flood-fill became a BFS to carry walk distance; the reachable *set* is unchanged.

Also: engine `assertTextureWithinLimits()` guards `maxTextureDimension2D` — nothing in `render/` checked it, and an oversized bake raised a validation error on the device's error scope and painted **black** with nothing naming the world size. `init` now carries `worldWidth`/`worldHeight`, so solo's client (which generates the terrain it renders) tells the worker what size to build rather than both trusting a shared constant.

Gates: typecheck 0 · **2081 tests** green · Citadel determinism **MATCH ×3** · Farm determinism MATCH, untouched. The **headless Citadel baseline did not move** (`pop 9/12, bread 10, gameOver=false`) — the scripted `grow` scenario places near the core box, so a 4× map does not shift it, which also means the headless runner does not exercise the resource-distance concern (`terrain.test.ts` does). MP's terrain-shipping half is parked with MP; the late-joiner seed bug is **real and still present** there. Next: brief 100. See [briefs/game/done/110-citadel-client-world-size.md](todos/closed/110-citadel-client-world-size.md).

## [2026-07-10] decision | Second grilling session — multiplayer is deprecated; the solo world grows to 192×192

Ran hours after the session below, against the same code, and **reverses much of it**. Decisions **#21–#26** in [citadel-decisions.md](wiki/citadel-decisions.md). No code changed.

The earlier session asked *how do we make MP correct* and produced four briefs of work. This one asked the question underneath it — **who plays it** — and found no answer. Cozy MP had been stripped by its own prior decisions: **#7** removed the score, **#9** the ending, **#15** the armies, **#17** the save. What remained was a scoreless, endless, unsaveable co-op sandbox, and 110+111+112+105+109 was the largest block of work in the queue, serving no identified player. **#21 deprecates MP** — kept in-tree, compiling, unmaintained. Its three real defects (one room per process, so a stranger joins *your* game; late joiners regenerating terrain from their own hardcoded `SEED`; `request-save` handing out a blob MP cannot load) and the revival checklist are consolidated on a new page, [citadel-mp-deprecated.md](wiki/citadel-mp-deprecated.md). They are unreachable only because nothing hosts Citadel publicly — **recorded, not fixed**.

The deprecation cascaded further than the MP briefs. **#22:** the server ran 256×256 because it was typed into `index.ts:16`, not because anyone argued for it — and with MP gone, *nothing in the repo consumed a 256×256 world at all*, which would have made brief 110 a renderer for a world with no inhabitant. So the **solo** world grows 96→**192×192**: the smallest size crossing the `4096²` iso-pixel windowing threshold, so brief 110's already-landed part 1 (`8e930f3`) and briefs 21/22's windowed bake stop being dead code. 256 was rejected for sitting exactly on WebGPU's default `maxTextureDimension2D` (8192 px) with zero margin.

**#23 reverses #15.** #15 removed armies from cozy MP on the grounds that lethal PvP would *relocate* to Challenge mode, "which must at minimum support MP". With MP deprecated there is no destination. Grounding it in code settled the shape: `ArmyState` is PvP **down to its fields** (`attackerId` is a player, `targetPlayerId` a building's owner, `findTargetBuilding` filters on `ownerId`), so there is no AI attacker to repoint it at — and `applyRaidDamage` already does the PvE job. What armies have that raids don't is **a body**: `ArmyState` carries `x, y, tileX`, a unit that marches, where the cozy raid is an abstract `raidStrength` applied at the keep. So `ArmySystem` freezes (`enableArmy` default → `false`, with the `launchAttack` handler gated **in the same change** or it *creates* the unbounded-`state.armies` bug #15 warned of), and its machinery is reborn as the raid's embodiment — raiders you watch approach, pilfer, and leave. Filed as [brief 113](todos/closed/113-citadel-raid-gets-a-body.md), not built.

**#25** is the consequence nobody had costed: `repairSolvability` guarantees resources are *reachable* by flood-fill, not *near*. On 96×96 the map bounds the distance; on 192×192 it does not, so a guaranteed stone can sit 100 tiles from the core box across terrain the player must road toward with wood they don't have — **the Phase C cold open would open on a living town that cannot grow**, and no existing test would see it. The guarantee gains a distance bound, with N calibrated from a measured 100-seed distribution rather than assumed.

**#24** makes Challenge mode solo-only (it sheds PvP and the MP bundle; #19's call-site-preset shape lets it do that for free) and unblocks it. **#26** sets the order: **110 → 100 → {102, 99, 106, 104, 105, 98}** — the world before the economy, since brief 100's balance numbers are meaningless on a map about to quadruple.

Also settled: Farm Valley is in **maintenance** (98 + its slice of 99; 101 and 107 parked — 101's own brief forbids autonomous execution, 107 needs the user's real GPU). Engine 18 and 19 parked. Brief 100's numbers fixed at a single `0.6 → 1.0 → 1.25` curve and a **pop 12–15** target. Superseded, never built: [109](todos/closed/109-citadel-vps-deploy.md), [111](todos/closed/111-citadel-mp-room-keys-and-session-semantics.md), [112](todos/closed/112-citadel-cozy-mp-drop-armies.md).

## [2026-07-10] decision | Grilling session — MP is a real feature; the cozy contract extends to it; Challenge mode gets built

A grilling pass over the open queue, prompted by brief 108's findings. Six answers, recorded as decisions **#11–#14** in [citadel-overview.md](wiki/citadel-overview.md). **Two of them reverse earlier commitments** and win over anything older.

The session surfaced a contradiction nobody had noticed: the design of record said *"MP/PvP is a future mode, not the core"*, yet the server ran a 256×256 world built for MP and three open briefs (105, 109, 110) existed only to serve it. Resolved — **#11: MP is a real feature**, the committed 256×256 world stays, and [brief 110](todos/closed/110-citadel-client-world-size.md) is the work standing between that claim and reality.

It also surfaced a live incoherence that fell out of two defaults rather than any decision: the MP server passes neither `cozyThreats` nor `enableArmy`, so both default true. MP therefore runs **cozy PvE beside lethal PvP** — NPC raiders pilfer and leave, while a rival's army sacks your town-hall and ends your run (`army.ts:127-128` sets `keepSacked` + `gameOver`). The cozy contract held against the AI and was broken by other players. **#12** resolves it the cozy way: *nothing you built is taken from you* is a whole-game promise, so a sacked hall must **dent, not end** a run. Lethal elimination is not deleted — **#13** moves it to Challenge mode, which is now approved and becomes the frozen sharp path's first real consumer, so its two-branch test burden stops being dead weight.

**#14** settles brief 110's transport fork: the server **ships the terrain grid** (256×256 = 65,536 bytes; `perMessageDeflate` is already on above 1 KiB and terrain compresses hard) rather than sending dims + a seed for the client to regenerate from. This makes terrain desync structurally unrepresentable, and retires a latent bug the alternative would have kept alive — `init` carries the *client's* hardcoded `SEED`, and only the first peer's seed starts the sim, so a late joiner regenerating from its own constant would silently render a different world.

Two questions were **opened rather than answered**, and are parked in [open-questions.md](wiki/open-questions.md): what a cozy PvP army attack actually *does* (pilfer / dent happiness / capture territory — nothing in the code answers it, and #12 cannot be implemented without a call), and whether Challenge is a solo difficulty, an MP ruleset, or one flag meaning both (the two axes are independent bootstrap options today).

Also decided: **brief 98 → Option A, wire the market wall** (complete the FIPA loop rather than strip it; baseline moves by design). Briefs 96, 101, 107, 109 scheduled as interactive sessions; 109 gated on 110. `open-questions.md` refreshed — it had been stale since 2026-06-12 and carried no Citadel content at all.

### Second round — what MP is *for*, and what that costs (#15–#18)

Pushing on #12 exposed that it had removed MP's only ending. There is **no win condition anywhere** in `@citadel/sim-core` (no `victory`, no `winner`); decision #7 forbids score; and `maxDays` is a **required** `CitadelSimOptions` field that **no system reads** — every caller passes it, nothing consumes it, which is why a live MP room sailed past day 200. The three writers of `gameOver` are `army.ts:128` (rival sack — removed by #12), `siege-resolution.ts:408` (raider sack — unreachable under cozy defaults) and `immigration.ts:255` (town dies out — which #9 exists to prevent). So "soften PvP into a dent" would have shipped a lever with nothing on the other end.

**#15** takes the honest route: cozy MP is a **co-op sandbox and armies come out of it entirely**, rather than being softened. Lethal PvP is not deleted — it relocates wholesale to Challenge mode (#13), where a run *can* end and the mechanic means something. This closes the open question "what does a cozy army attack do?": there isn't one. Filed as [brief 112](todos/closed/112-citadel-cozy-mp-drop-armies.md).

Grounding that brief turned up a live trap. The `launchAttack` handler ([sim-bootstrap.ts:779-822](../games/citadel/sim-core/src/sim-bootstrap.ts)) is **not gated on `enableArmy`**: it debits `stockpiles.tools` and pushes an `ArmyState`, while `enableArmy:false` merely unregisters `ArmySystem` — so the army never resolves, the tools are gone, and `state.armies` grows unbounded. It is latent today only because the handler returns early without a rival building (so a one-player solo sim can't reach it) and MP runs `enableArmy:true`. **Setting `enableArmy:false` in MP without gating the handler would create the bug** — the same shape as brief 98's Farm market wall: intents queued, cost paid, nothing resolves. Brief 112 must do both in one change.

**#16/#17** cover the other two things nobody chose. The server is **one room per process** — its own header calls a multi-room lobby "a follow-up" — so every peer who connects joins the *same game*, and brief 109 would put that on a public VPS. Rooms become keyed and invite-only (`?mp=<roomId>`, porting the Farm `RunRegistry` that citadel-38 item 7 already names as the model). And an MP run is **ephemeral by design**: `request-save` hands a peer a blob that `load-save` refuses to load in a shared room ("would desync live peers"), and the room reaps 10 s after the last peer leaves — so the save API promises a recoverability MP does not have. Both filed as [brief 111](todos/closed/111-citadel-mp-room-keys-and-session-semantics.md), which now also gates 109.

**#18** deletes `maxDays` rather than wiring it (MP is endless by #15); folded into [brief 99](todos/closed/99-p2-debt-cleanup-batch.md).

### Third round — what a "mode" is, and a save that could not replay (#19–#20)

The Challenge question turned out to be the wrong shape. Saves already persist `chargeBuildCost`, `cozyThreats`, `enableArmy` and `seedTown` **individually**, each with a comment saying *"a save taken with X must replay with X"* — because `loadFromSave` reconstructs state by re-running the command log, so the rules must match. A "mode" is therefore already a **bundle of persisted flags**, not a thing the sim knows about. **#19**: Challenge introduces no new sim state; "cozy" and "challenge" are presets chosen by the caller, and Challenge-solo vs Challenge-MP fall out for free. Adding a `mode` enum would duplicate state and let mode and flags disagree. **#20** sets the order: finish the MP arc (110 → 111 → 112) before Farm or engine; audio (engine 19, approved and dispatch-ready, zero `sim-core` changes) runs after it.

That decision has teeth, and they bit immediately. **Brief 108 added `multiplayer` — which decides `actsAsKeepAnchor` — and did not persist it.** Writing the round-trip test for that found a *second, larger* omission: **world dimensions were never persisted either.** `loadFromSave` rebuilt the engine-default 96×96 grid, so every replayed command beyond tile 95 was silently rejected as out-of-bounds — **a 256×256 MP save was unreplayable, its buildings simply gone.** Both are reachable today: `request-save` hands out a valid `CitadelSave` in MP (decision #17 removes it), and the solo client's Load button accepts any file.

Fixed in `19d6d98`: `multiplayer`, `worldWidth`, `worldHeight` persisted, all optional for backward-compat (absent ⇒ the bootstrap defaults, which is what every older save effectively recorded, since only solo could ever load one). The test places a hall past tile 95 in a 256×256 multiplayer sim, saves, reloads, and asserts the building survives replay *and* keeps its `keepPosition`. Each half was proven to go red on its own. typecheck 0, 2053/2053.

The general lesson, now recorded in #19: **every mode-affecting bootstrap option must be persisted in `CitadelSave`.** Challenge mode will add more of them.

No Citadel design questions remain blocking; both questions opened earlier today were closed by the end of it.

## [2026-07-10] done | Brief 108 — Citadel live-MP verification: the client renders a 96×96 corner of a 256×256 world

[Brief 108](todos/closed/108-citadel-live-mp-verification.md) is the first time Citadel multiplayer was driven **live**: `npm run citadel`, two real browser tabs on `?mp` against the WebSocket server, driven through the `window.__citadel` dev hook, plus a raw-WS harness where the browser was too coarse an instrument. It found one root-cause defect and one independent gameplay bug. Code fix in `16b0191`.

**Room lifecycle passes (item 1).** Join, late-join replay (the joiner receives the founder's buildings with the correct `ownerId`), owner handoff on host departure in **211ms**, and the reap grace: reconnect at **3.1s** rejoins the live run (tick 58, hall intact), reconnect at **12s** gets a fresh one (tick 1, playerId reset to 0). `reapGraceMs`/`reset()` behave as documented; citadel-38 P1#7 is verified live. *Method note:* the first attempt measured this through Playwright tab close/open and read a false "fresh run" — tab churn exceeds the 10s window. Timing a grace period needs a client you can open on demand.

**The raid-anchor bug (item 3) — fixed.** The town-hall's keep/raid-anchor role was gated on `state.players.length > 1`, a **live** count, while `keepPosition` is assigned exactly once, at placement. A real MP room is founded by **one** peer and grows. So the founder's hall never anchored, and since raid-spawn gates entirely on `keepPosition`, the founder was **permanently raid-immune**. Worse, the snapshot's `keepPresent` re-evaluated that same predicate every tick, so it flipped to `true` the moment a second peer joined: the founder read "Keep: standing" while nothing could ever attack them. Isolated live — two identical halls, opposite behaviour: the hall placed alone reported `keepPresent true, nextRaidDay -1`; the hall placed with two players present reported `keepPresent true, nextRaidDay 213`.

The lesson generalises: **`players.length` tracks who is connected, not which mode this is.** Mode is now a bootstrap-time fact — `CitadelSimOptions.multiplayer`, default false; the MP server passes `true`, the solo worker states `false` explicitly. Solo, the headless runner, and the determinism baseline are unchanged *by construction*: at one player both the old and new predicates evaluate false, with no RNG draw between them. The regression test was confirmed to go red under the old predicate while its four siblings stayed green, and the fix re-verified against the live server (`keepPresent true` **and** `nextRaidDay 5`).

**The root cause (items 2/4/5 blocked → [brief 110](todos/closed/110-citadel-client-world-size.md)).** The server runs a **256×256** world ([server/src/index.ts](../games/citadel/server/src/index.ts)); the **client is hardcoded to 96×96**. `main.ts:1120` calls `generateTerrain(SEED)` with no size args, and `iso.ts`'s `ISO_ORIGIN_X`/`ISO_WORLD_W`/`ISO_WORLD_H` are module-level consts derived from the compile-time `WORLD_WIDTH/HEIGHT` — they cannot track a runtime world. Confirmed in-browser: an MP tab reports `terrain() → 96×96`. Consequences, all reproduced:

- Players are **silently confined to the top-left 96×96 corner** — `placement-state.ts`'s bounds check rejects any tile ≥96, and the camera only frames the 96×96 iso world. 86% of the map is unreachable through the UI.
- A hall at the world's own centre (128,128), where `coreBoxCenter` puts settlements, projects to screen **y≈712 on a 640px-tall canvas**. Off-canvas, over untextured background.
- **Raiders spawn in that void:** `pickEdgeSpawn` uses `state.width/height` (256), so they enter at the true map edges.
- Tile-key packing (`ty*96 + tx`) is **not injective** over a 256-wide grid. Masked today only by the bounds check above.
- **Briefs 21/22 are unreachable in production.** `shouldWindow(1536,1536)` is false, so `windowed` is *always* false: the windowed bake never runs and `IncrementalQueue` never drains. citadel-38 item 8's "one-line fix" — call `windowController.update(camera)` each frame — **was applied**, sits at `main.ts:1221`, and is **inert**. A fix that was never verified to take effect.
- Review findings **item 35** (window mixes iso and axis-aligned space) is real but **latent behind** all of this: the drift can only appear once the client actually windows. It is therefore a sub-task of brief 110, not a standalone cleanup.

This is the half of [citadel 29](todos/closed/2026-06-19-citadel-29-world-256-townhall.md)'s acceptance — *"world dimensions read from config"* — that landed in the sim and never in the client. Brief 110 carries 108's three blocked items as its own acceptance.

**Why it survived this long.** Solo is 96×96 and entirely self-consistent; every sim test bootstraps its own world; the server tests never render. Neither defect is reachable from unit tests or from solo play. Both required two real clients against the real server. Gates: typecheck 0, **2051/2051 tests** across 212 files.

## [2026-07-10] done | Brief 97 wave 2 — brief 97 CLOSED (inbox leak, MP pause/speed authority, toast dedup + trade race)

The last three chunks of [brief 97](todos/closed/97-review-fix-wave.md) landed in `c8ee284`; the brief moves to `done/`. Dispatched via `plan-split-dispatch` (opus controller; 2 senior/opus chunks in parallel on disjoint game lanes, then 1 junior/Sonnet chunk serialized behind them on the shared snapshot file; 3 scoped review finders + 1 fix agent). **Unlike wave 1, wave 2 moved neither game's baseline** — Farm and Citadel are both byte-identical to `main` on three seeds, verified against a *properly-installed* `main` worktree (a bare worktree resolves the workspace symlinks back to the branch and silently compares the branch against itself).

**Farm station inbox leak (item 11).** `InboxDispatchSystem` fans every broadcast into *every* entity with an `inbox`, but `PerceiveSystem` clears only farmers — its query is `("inbox","beliefs","fsm")`. The stations accumulated forever while ~10 systems re-scanned them each tick. New `StationInboxClearSystem` in a new final **`CLEANUP` band** (band 10 — see [system-ordering.md](wiki/system-ordering.md)), after the last consumer. `WeatherSystem` drains its own inbox *pre-dispatch* (it is registered one line before `InboxDispatchSystem`, so `flush()` refills it in the same stage); the shopkeeper keeps a winner's un-credited `AUCTION_RESULT` because that is a live cross-tick settlement retry, and drops the inert ones. Peak station inbox over 40 days: **11**, flat in day count. Proven behavior-preserving by multi-seed `EXPORT=json` diff — the determinism check alone could not have shown this, since it only asserts a seed reproduces itself.

**Citadel pause/speed authority (item 13).** `paused`/`speed` were optimistic client locals; the server silently dropped a non-host's commands and the snapshot carried no `paused` at all, so a non-host HUD lied permanently and a load-save left `interpAlpha` pinned to 1. The snapshot now carries authoritative `paused`/`speed` + `isHost`; `main.ts` rederives all three instead of shadowing them; non-host room controls render disabled. Corrections **re-broadcast immediately** — no tick runs while paused, so a correction cannot ride one. The vestigial "ticks per second" `speed` field had no consumer and became the multiplier it was already being overwritten with.

**Citadel toast dedup + trade race (items 20, 21).** `recentEvents` is a capped tail, so diffing it by matching the last-seen *string* drops the second of two identical events (the rightmost match is the new one). Added a monotonic `eventsSeq` to sim state and the snapshot; the toast diff is sequence-based. The `trade` command sent a bare positional `offerIndex` that raced the daily re-roll, buying something the player did not pick — it now sends the offer's content and the sim resolves by content match against the live menu, no-op on mismatch.

**Two durable lessons, both about tests that certify nothing:**
1. The toast **regression test passed on the unfixed code**. With `prevSeq=1` the old string-match anchors on a unique `"a"` and splits correctly; the bug only bites when the *last-shown* event is itself the duplicate (`prevSeq=2`). Reconstructing the old algorithm and running it against the shipped assertion is the only thing that revealed this.
2. The Farm inbox test guarded inbox **size**, but the failure mode is message **visibility** — a clear registered too early keeps inboxes bounded (more so, in fact) while the band-3 snoopers silently stop seeing their broadcasts. Both guards were rewritten and **proven to go red** against the broken code before being accepted.

**A regression the fix pass itself introduced, caught before closeout:** gating interpolation ingest on `tick > lastIngestedTick` froze every entity after a solo load-save, because `load-save` sets `tick = save.currentTick` and so rewinds. The predicate must be `!==` — an identical tick means "correction re-broadcast"; a *changed* tick, in either direction, is real new state. Verified live in a browser: loading a tick-1252 save at day 284 walks the clock back to day 68 and rendering continues.

Two finder claims were **rejected by the controller**: a `NaN` hazard in the trade handler (`Stockpiles` is `Record<GoodType, number>`, a mapped type over a literal union — `noUncheckedIndexedAccess` never widens it, and `have - qty` typechecking at all proves it) and an "unbounded" `settledAuctions` Set (~20 short strings per 100 days, against the 50–200/day arrays the change removes).

## [2026-07-09] done | Repo gate infrastructure rot — typecheck, test and determinism gates all repaired

Closed [the gate-rot todo](todos/closed/2026-07-09-repo-gate-infrastructure-rot.md) in `42bb4b1`. **`npm run typecheck` and `npm run test` now both exit 0**, so a red gate finally means a real defect. Done inline (well below the dispatch threshold).

The filing under-counted the damage, and running the gates rather than trusting the doc is what exposed it. It named **one** red workspace; there were **five** (`@farm/server`, `@farm/sim-core`, `@tool/run-sim`, `@tool/world-preview`, `@tool/citadel-sim`) — `npm run typecheck` runs `--workspaces` and **stops at the first failure**, so it never reached the one that had been reported. Cause: [tsconfig.base.json](../tsconfig.base.json) sets `"types": []`, so each package opts in, and these five are headless yet import the `@engine/core` root barrel, which transitively re-exports the WebGPU passes. They needed `@webgpu/types` + a `*.wgsl?raw` ambient declaration. **The fix already existed in-repo** — `@citadel/sim-core` and `@citadel/server` are the same shape and were green precisely because they carry both; copied to all five, with the dep pinned instead of resolved by hoisting. `@farm/sim-core` separately declared no node types at all, so `node:fs`/`node:path`/`node:url` in two of its tests didn't resolve. **No real type errors were hiding behind the WebGPU noise.**

Two further defects the todo never found, both surfaced only once the first three were fixed — the point being that **a gate that is already red teaches you to ignore a new red**:

- `interior-decor.test.ts` called `expect()` inside an O(n²) pair loop; matcher overhead alone (not the check) blew the 5s default timeout. Collects violations and asserts once now — same invariant, 8.4s → 2.4s.
- `coral-fishing.integration.test.ts` runs a 24k-tick live sim in `beforeAll` that needs ~40s idle against a declared 60s hook timeout — fine standalone, failing under full-repo load when it shares the box with sibling vitest workers. Raised to 180s; its 30-day window is load-bearing per its own comment, so shortening the run would have weakened the assertion.

Also: `farmer-frames.test.ts` read its atlas manifest from a pre-reorg `farm-valley/` path, dying at **import** so vitest reported `Tests: no tests` — it had contributed neither a pass nor a fail since the reorg. Re-pointed; both revived assertions pass, so the atlas is genuinely consistent.

And `check-determinism` was broken on Windows for **two** reasons, not the one filed. The POSIX env prefix needed no `cross-env` — [env.ts](../tools/run-sim/src/env.ts) already accepted a `--check-determinism` flag. But that alone still died with `ERR_MODULE_NOT_FOUND: ./run-core`: **tsx's ESM hooks do not install in a worker thread via `execArgv`** (measured — `--import tsx`, `--import tsx/esm` and `--loader tsx/esm` all fail), so the worker could transform its own TS but not *resolve* an extensionless import. It now boots from an eval'd stub that calls tsx's `register()` inside the thread first. Verified 3 seeds × 6 workers, all MATCH.

Residual: the seeded double-run `EXPORT=json` hash diff still **subsumes** `check-determinism` (it diffs actual outputs rather than only asserting reproducibility) and is worth promoting to the documented gate. Not done here.

## [2026-07-09] done | Brief 97 wave 1 — six P0/P1 review-fix chunks landed (brief stays open: ch.3/5/8 remain)

Wave 1 of [brief 97](todos/closed/97-review-fix-wave.md) shipped on `brief-97-review-fix-wave` via `plan-split-dispatch`: opus controller, **1 senior/opus + 5 junior/Sonnet** executor chunks run in parallel on **disjoint file lanes in one shared working tree** (no worktree, no `git stash` — the lanes were the isolation), then **3 scoped review finders + 1 fix agent**. Chunks 1, 2, 4, 6, 7, 9 landed; **3 (inbox clearing), 5 (Citadel MP pause/speed authority), 8 (toast dedup + trade race) are still open** — the brief is NOT complete and stays in `todo/`. Chunk 10 (corpus sweep) was done inline here and is now largely obsolete: `d071281` had already fixed the ~190 stale wiki links.

Headline fixes: Citadel's **ghost-worker leak** (fire wrote `rs.workerCount = 0` every burning tick without releasing the villager, so the worker looped forever while ImmigrationSystem backfilled the phantom vacancy — now an ephemeral `BuildingRuntimeState.suppressed` consumed by ProductionSystem, plus a shared `releaseWorkersAt` at all four real removal sites); Farm's **juice death** (diffed events by `events.length` against a capped 30-entry tail window, so every shake/hitstop/popup died permanently after ~30 events — now an event-tick high-water mark); the **self-cancelling crop-quality formula** (`currentDay - (readyAtDay - ⌊daysGrowing⌋)` collapsed to `⌊daysGrowing⌋`, pinning `growthScore ≈ 1.0`, so `OUT_OF_SEASON_GROWTH_RATE` and the farming-skill multiplier reached neither timing nor quality); and **one-message server DoS** (`{"type":"speed","multiplier":1e9}` ran 1e9 synchronous ticks per interval, stalling every run and socket).

**The review is the story.** Three *scoped* finders (integration / sim-agent logic / render-server) beat one generalist, and disagreed with each other productively: finder B checked chunk 2's new village gate against its sibling *handlers* and cleared it; finder A traced the gate's *producers* and found `opportunist.ts`'s liquidity branch queues `sell-shopkeeper` with **no travel intent** — so post-gate the sell silently no-ops while `ApSystem` has already deducted 3 AP/crop. Controller adjudicated in favour of A (verified in source). Four more: the boat hull, told by the brief itself to take `id: entity.id`, **collided with the farmer's id** — three first-match id-keyed consumers broke at once (held tool rendered on the hull facing "down"; camera-follow and particles read the hull's `+0.15*TILE` offset; `prevById` overwrote the hull so it lerped from the farmer's prior position). Fixed with a disjoint negative-id namespace (`-entity.id`; ECS ids start at 1), which needed **zero client changes**. And a fire-**suppressed** Trading Post kept trading, because `trader.ts` gated on `workerCount` — the one reader chunk 4 missed when it stopped zeroing it. Durable lesson: **a lane-scoped executor cannot see the bug its own correct change causes in a lane it doesn't own**; the brief's own prescribed fix was wrong, and only a cross-package lens caught it.

**Gates:** engine 177/177 · farm-server 31/31 · farm-client 196/196 · farm-sim-core 811/812 · citadel-sim-core 231/231 · citadel-client 423/423. Farm determinism **MATCH ×3** (0xc0ffee/1/42) and Citadel **MATCH ×3**, both by double-run byte-identical export diff. **Farm baseline moved by design** — 100 days, seed 0xc0ffee, against a true `main` worktree: diverges at **day 2**, all four AI personalities; total gold 81,962 → 55,412 (−32%), unsold crops 36,134 → 28,008 (−22%). Crops now actually sell (the gate forces the travel agents were skipping) and gold falls because quality finally responds to season/skill. Chunk 6's connection-lost banner **verified live in a real browser** (killed the sim server mid-run; crimson `EDG` banner appears where the client used to freeze silently). Juice-past-30-events and the new boat drop-shadow were **not** eyeballed live — unit-tested only; they belong to [brief 107](todos/closed/107-farm-visual-verification-session.md).

**Method note (baseline diffing):** a git worktree at `main` has no `node_modules`, so Node resolution walks *up* and `@farm/sim-core` resolves to the **branch's** workspace symlink — the first "main vs branch" comparison was branch-vs-branch and came back spuriously byte-identical. `npm install` inside the worktree before trusting any cross-revision sim diff.

Three pre-existing defects surfaced while running the gates, none caused by this wave → filed as [todos/2026-07-09-repo-gate-infrastructure-rot.md](todos/closed/2026-07-09-repo-gate-infrastructure-rot.md).

## [2026-07-09] corpus | Retrieval-budget restructure + CodeGraph adopted as the code-understanding layer

Two changes, one theme: make the corpus cheap to retrieve from, and stop asking it structural questions it was never meant to answer.

**Corpus restructure (token efficiency).** Adapted the atomic-note / A-Mem idea (an LLM-written one-line description per note, so an agent triages *without reading the note*) onto the existing wiki. Every wiki page now opens with `summary:` + `updated:` frontmatter; [index.md](index.md) is regenerated from those summaries and no longer duplicates the brief catalog ([status.md](wiki/status.md) already owned it). Added a **retrieval budget** to [CLAUDE.md](CLAUDE.md) — read `index.md` then at most 2–3 pages; needing more is a signal a page must split, not a licence to read more. Four straddling pages were split: `citadel-overview` (463 lines) → + `citadel-hud-and-overlays` + `citadel-rendering`; `player-and-interaction` → + `farm-world-dressing`; `performance` → + `performance-measurements`; `citadel-asset-critique` → + `citadel-asset-verdicts`. 17 pages → 22, longest now ~206 body lines. New [lint.sh](lint.sh) gates frontmatter, link resolution, page size, and stale path roots.

**Drift found and fixed while doing it.** The wiki still pointed at a `packages/` tree that hasn't existed since the `engine/`+`games/`+`tools/` reorg — **173 stale path references across 11 pages**, plus 29 links to files that had moved (`systems/*.ts` → `systems/<module>/*.ts`, `ui/*.ts` → `ui/canvas/*.ts`, atlas recipes → `games/farm/atlas-recipes/`, 12 closed todos). All 226 wiki link targets now resolve. One semantic drift: [performance.md](wiki/performance.md)'s **top-ranked finding** (relationship matrix rebuilding 441 DOM cells per frame) was obsoleted by the 2026-07-01 in-canvas UI migration — `createEl(` no longer appears anywhere under `games/farm/client/src/ui/`. Marked obsolete rather than deleted.

**CodeGraph adopted, with a measured envelope.** `@colbymchenry/codegraph@1.3.1` (tree-sitter + heuristic resolver → local SQLite, MCP-served) indexes the repo in ~30 s: 895 files, 9,384 nodes, 35,992 edges. Registered in [.mcp.json](../.mcp.json); `.codegraph/` gitignored; telemetry off. Operating rules live in the **project** skill `.claude/skills/codegraph/SKILL.md`; the two-layer model and full numbers in [wiki/code-graph.md](wiki/code-graph.md); the question→layer table in [routing.md](routing.md).

Benchmarked before trusting it. ✅ It resolves cross-package barrel imports (`effectiveOutputPerCycle`: `@citadel/sim-core` → barrel → `@citadel/client`), which pure tree-sitter tools miss. ❌ It is incomplete on "every usage" — `callers createRng` returned 16 of 42 real call-site files (38%), missing a production call in `sim-bootstrap.ts:183`. ❌ **It conflates same-named symbols across the two games**: `callers bootstrapSim` returns Farm's callers and silently omits Citadel's four. 18 exported names collide (`bootstrapSim`, `RenderSnapshot`, `WorkerInbound`/`Outbound`, `WORLD_WIDTH`, `isWalkable`, …) — precisely the load-bearing ones. Rule: lead with the graph to *locate*; verify with `grep`/a guard test before acting on completeness; never use it for the dependency rule.

Prior art (a tool benchmark on another TypeScript monorepo) supplied two corrections to the vendor claims — codegraph is *not* compiler-grade, and pure tree-sitter silently drops cross-package edges. Both reproduced here. The two-game collision is new and specific to this repo, which is why the envelope has to be re-measured per repo rather than inherited.

## [2026-07-08] todo | Engine brief 19 — audio subsystem (captured + dispatch-ready, execution deferred)

Routed a new "add engine audio" request through `orchestrate`. Captured
[todos/2026-07-08-engine-audio-subsystem.md](todos/closed/2026-07-08-engine-audio-subsystem.md) (problem
+ design constraints + acceptance) and promoted it to a dispatch-ready
[engine brief 19](todos/closed/19-audio-subsystem.md). **Design (approved):** audio is a new
generic engine subsystem `@engine/core/audio` (Web Audio `AudioEngine`: register/`play` one-shots →
per-voice gain → master gain, `volume`/`muted`, voice cap, `unlock()` gesture-resume, injected
`AudioContextLike` factory for headless tests), consumed only by the **client** packages — **strictly
off the deterministic sim path** (same layer as particles/toasts; no `sim-core` touched, determinism
must stay byte-identical). Engine stays game-agnostic; each game owns its event→sound map. **v1 test
sounds are PROCEDURAL** (runtime oscillator blips/chimes/alarms) so **zero binary audio assets** are
committed (the buffer/file API is built for future real assets but not wired to a `.wav`). **Plan:**
3 chunks under plan-split-dispatch — A (senior/opus): the engine subsystem + subpath export
(`package.json` `exports`) + `FakeAudioContext` unit tests; then in parallel B (junior/Sonnet): Farm
wiring off the existing `JuiceLayer` new-events cursor in
[juice.ts](../games/farm/client/src/main/juice.ts), and C (junior/Sonnet): Citadel wiring off the
existing `newEventsSince`→`toasts.push` loop keyed by `toneOf`, each with 2-3 sounds + gesture-unlock
+ mute. Gates: all-workspace typecheck/test, Farm `CHECK_DETERMINISM` + Citadel determinism
byte-identical, `/code-review`, a real-browser audio sign-off owed at closeout. **User deferred
execution to a later session** — no code written; corpus-only. index.md engine catalog updated.

## [2026-07-08] fix | Citadel toast stack overlapped the HUD speed/pause buttons

The top-centre event-toast stack in [main.ts](../games/citadel/client/src/main.ts) was anchored at a hardcoded `y=48` with a comment claiming the in-canvas HUD bar is "~36px tall". It isn't: the HUD [resource-hud.ts](../games/citadel/client/src/ui/resource-hud.ts) is a single left-anchored row whose `controls` box (pause + 1×/2×/4× buttons) is the tallest child — button 21px (9px glyph line + 6+6 pad) inside a 6px-padded box inside the 6px-padded root panel ⇒ **~45px** tall (spans y=8→53). So `y=48` put toasts *inside* the HUD's vertical band, and because the HUD row's right-end controls reach toward screen-centre on wide windows — the same band a horizontally-centred toast sits in — the speed/pause buttons visibly overlapped incoming toasts. Fix: anchor the stack below the HUD's **measured** bottom (`hud.root.rect.y + hud.root.rect.height + 8`, the HUD is laid out earlier in the same frame; falls back to a constant pre-boot) instead of a magic number — mirrors how the build-bar already reads `buildBar.root.rect.height`. Render-only; @citadel/client typecheck clean + toast tests green.

## [2026-07-08] feat | Brief 104 (partial) — Citadel villager/raider corner-cutting (render-only)

Fixed the "npcs move unnatural on the road" report by landing brief 104's item 3 (diagonal corner-cutting). Root cause: Citadel sim paths are 4-connected ([pathfinder.ts](../games/citadel/sim-core/src/world/pathfinder.ts) N/E/S/W only), so a diagonal walk arrives as a staircase (E,S,E,S,…); the render-side [EntityInterpolator](../games/citadel/client/src/render/entity-interp.ts) linearly lerped `prev→cur`, turning each corner into a sharp 90° flick — the zig-zag the player saw. Fix is **render-only, zero sim/determinism impact**: the interpolator now keeps one extra history tile (`prevPrev`) and drives the current segment with a cubic **Hermite/Catmull-Rom** spline whose start tangent leans on `prevPrev`, so units round corners instead of snapping. Stays **exactly linear** on a straight run (collinear points ⇒ chord tangents), and corner-curving is gated behind `histValid` (the preceding segment was a real, non-snap walked step) so nothing bends off a stale tile after a teleport/respawn or on the first step out of rest — all existing snap/teleport/fresh-id rules preserved. End tangent is clamped to the segment direction (we render one snapshot behind, so the NEXT tile is unknown). Applies to both villagers and raiders (shared interpolator). Items 1 (walk-gait, `gaitOffset`) and the lean/squash heading were already shipped; **items 2 (explicit L/R facing flip) and 4 (ambient-crowd cadence parity) remain open**, and the brief's live playtest-citadel sign-off is still owed (this session was code-only, no browser). Tests: 3 new interp cases (straight-run-stays-linear, staircase-corner-rounds, post-teleport-stays-linear); @citadel/client **423/423 green**, client typecheck clean. Commit pending.

## [2026-07-03] todo | Backlog promotion — 12 new briefs (game 98–109 + engine 18) from the opportunity scan

Second half of the review pass: an opportunity scan (open todos re-read, status.md pending flags, in-code margin notes, infrastructure gaps) turned the entire remaining backlog into briefs, per the user's direction ("everything as briefs"; CI explicitly declined). **New game briefs:** 98 (market-wall wire-or-remove decision — findings item 7), 99 (P2 debt batch — findings 28–34), 100 (economy-growth pass — promotes the two-way-economy todo's deferred upside scopes #1/#3, folds the immigration overlap), 101 (Farm perishability + distance pricing — promotes its todo, adds an execution skeleton; still flagged needs-a-focused-session), 102 (disease counterplay — playtest P3, the last untouched finding), 103 (Challenge mode — unfreeze the sharp systems as an opt-in ruleset; depends on 97), 104 (movement feel polish — promotes the natural-feel todo's deferred gait/facing/corner-cutting), 105 (ambient-crowd honesty + MP villager owner-filter — promotes the entity-count todo's deferred halves), 106 (DOM→canvas residuals — siege/hazard readouts, the real remainder after the review found settings/minimap already migrated), 107 (Farm visual verification session — clears the status.md "⚠️ Pending" eyeball debt + brief-85 feel-check + Phase-A warm-glow; after 97), 108 (live-MP verification — citadel-38 P1#6/#7/#9 + windowed-bake GPU items 21/22 + findings item 35; after 97), 109 (Citadel VPS deploy — solo static + MP server via pm2/Caddy-WS, additive next to Farm's brief-88 setup). **New engine brief:** 18 (authored typography + icon glyphs for `@engine/ui` — promotes its todo). Promoted todos carry ➡️ banners pointing at their briefs; every 2026-07-02 review finding is now scheduled (97/98/99/108); index.md brief catalog rewritten (game 01–109, engine todo no longer empty). Corpus-only; no code changed.

## [2026-07-02] todo | Brief 97 — review fix wave (plan approved, execution deferred)

Promoted the review findings into an execution brief: [briefs/game/done/97-review-fix-wave.md](todos/closed/97-review-fix-wave.md). Carries the in-session-approved `plan-split-dispatch` plan — 10 chunks (3 senior: farm inbox clearing / citadel ghost workers / citadel MP pause-speed authority; 7 junior) in 3 dependency waves with file lanes, per-chunk acceptance + red-before-fix tests, and gates (typecheck/tests per wave; Farm CHECK_DETERMINISM ×3 + Citadel determinism ×3; chunk 3 additionally proven behavior-preserving via multi-seed EXPORT=json diff; chunks 2/9 move the Farm baseline by design; UI chunks need a real-browser pass). Scope = findings items 1–6, 8–27, 36–40; item 7 (market-wall loop) still needs its own wire-or-remove design brief; items 28–35 (P2 debt) remain in the findings doc unscheduled. index.md brief catalog updated (01–97). No code changed.

## [2026-07-02] review | Full-repo code + corpus review — 40 findings filed (no code changed)

Six parallel read-only review passes (engine core, farm sim-core, farm client+server, citadel sim-core, citadel client, corpus lint); all headline findings spot-verified against source by the controller before filing. Full triage doc: [todos/2026-07-02-full-repo-review-findings.md](todos/closed/2026-07-02-full-repo-review-findings.md). Headlines — **@farm/server**: unclamped `speed` multiplier is a one-message process-freeze DoS; repeated `init` on one socket leaks permanently-ticking SimHosts (detach stops at the first matching run); unvalidated `tickRateHz`; unguarded `void start()`. **Farm sim**: the market-wall trade loop is dead end-to-end (`marketOffers` belief written only by tests, BUY_REQUEST never consumed, sell-from-wall has no ActSystem case); `handleSellShopkeeper` missing the village gate its siblings have; the crop-quality `growthDays` formula self-cancels (season/skill growth multipliers are inert); carpenter wood non-refund on failed delivery; non-farmer broadcast inboxes never cleared (unbounded growth). **Citadel**: ghost-worker leak — nothing releases villagers when their workplace burns/suppresses/demolishes (fire writes `workerCount=0` ungated by cozy; immigration then over-spawns); MP pause/speed is optimistic client state with no authoritative snapshot resync (also breaks post-load-save interpolation). **Client/render**: Farm juice (shake/hitstop/popups) goes permanently dead once the 30-entry event window plateaus (length-diff bug); double `getInterpolatedSprites()` per frame halves hitstop; anchor-point viewport cull pops ≥64px sprites; per-frame `createBindGroup` in three WebGPU passes. **Agents**: kind-blind resource-zone gate can lock 3 personalities out of wood/stone; aggressive endgame branch skips the priority sort + bean resale + sleep. **Corpus**: decisions.md still claims Canvas2D-not-WebGPU (formally revisited, never updated); status.md phase-state reading order + "still DOM" claims stale; ~190 stale `packages/*` links across wiki; 2 fully-shipped BUILD-ORDER todos still open. Corpus-only commit; no code touched.

## [2026-07-02] lint | Corpus reconcile — art-08..12 wiki fold-in + stale-entry prune

Health-check pass after the art-08..12 closeout. **Verified** every code claim in the closeout entry against `iso-draw.ts`: `composite`/`Layer`/`cubeBase`/`drawRoundDrum`/`drawGableRoof`/`drawFlatCrenellatedTop`/`wellForm`/`postMill` all present as described; `cubeBase` is honestly flat-topped (dead left-face slope term removed, per the review cleanup); `ISO_ART_SCALE = 2` unchanged; **@citadel/client 420/420 green** (matches the logged count). Status.md + log.md already carried the closeout — no drift there. **Folded in** the durable art-12 finding the event logs recorded but the reference layer lacked: a new *Layered composites (art-12)* section in [citadel-art-style.md](wiki/citadel-art-style.md) documenting the `composite([...Layer])` bake-time path + the structural/detail `Layer` module vocabulary (`wallsLayer`/`gableRoofLayer`/`shutteredWindow`/`stoneCoursing`/…) and the per-piece-density "higher res without a global scale bump" rule, + a checklist line ("reach for `composite` before hand-drawing") + the index one-liner. **Pruned** a fully-RESOLVED entry (AI-fishing / brief 80) from [open-questions.md](wiki/open-questions.md) — it violated that page's "resolved items are deleted from here" rule and carried stale pre-reorg `packages/sim-core/…` paths. No code change; corpus-only.

## [2026-07-02] maintenance | Corpus compaction — log.md collapsed 2556→649 lines + Farm foundation briefs 01–10 merged

The corpus had grown long; compacted per the established era-summary convention. **log.md 2556 → 649 lines:** collapsed every full-prose entry from **2026-06-19 → 2026-06-30** (≈75 entries — the cozy-pivot design rounds 1–7, Phases A–I, the all-GUI-in-canvas `@engine/ui` build, the 06-27 playtest fixes, the 06-26 gameplay-depth/iso-grounding waves, and the 06-19..22 true-iso render foundation) into **one dated `## [2026-06-30] era` summary** with a "Load-bearing facts (do not re-derive)" subsection (sprite CENTRE-anchor rule, flat-terrain-bake, real-GPU-only + Playwright-Chromium-can't-WebGPU, determinism discipline, playtest-driver caveats). Only 2026-07-01 onward stays full prose; git holds the trimmed text. Updated the header compaction note. **Briefs: merged Farm foundation 01–10** (`01-personalities`…`10-trust-and-endgame`, 10 tiny 14–20-line files, era-collapsed + linked by nothing but one inter-brief ref) into a single verbatim rollup [briefs/game/done/01-10-farm-foundation.md](todos/closed/01-10-farm-foundation.md) (H1→H2 per brief; brief-08→06 ref rewired to an in-file anchor) — game/done file count 59→50. Left the wiki-linked briefs (49/50-54/59/66-72/75/84/90-93/95) + all engine briefs standalone (each is linked from index.md/status.md — merging would churn those links for no context win). Also fixed 11 stale `todos/…`→`todos/closed/…` links (fallout from the prior audit's todo moves) in log.md + status.md and corrected a stale status.md claim ("only open Citadel todo: true-isometric" → it's done). Every link in the touched files resolves; the ~191 remaining archive-wide broken links (BUILD-ORDER index docs pointing at pre-`closed/` sibling paths) are a pre-existing condition, out of scope here. Corpus-only; no code touched.

## [2026-07-02] lint | Corpus structure audit — misfiled todos + a stragglling obsolete brief reconciled

Directory-hygiene pass against the corpus-flow layout. **Findings + fixes:** (1) eight completed/reference todos were sitting in the OPEN `todos/` dir — moved to `todos/closed/`: four already `status: done` (citadel-true-isometric, catchment-coverage-overlay, minimap-rotate, phaseEF-playtest), the three art-01/02/03 todos (were still `status: todo` but the whole art wave shipped/PASSed — flipped to `done`+`resolved: 2026-07-02` first), and the iso-pixel-art-quality **research survey** (relabelled `todo`→`reference`, a consumed source doc not a task). (2) `farm-worldgen-property-tests-failing` (`open`) **no longer reproduces** — re-ran all three named suites (28/28 pass) with no source commits since it was filed → closed as not-reproducing (flakiness), moved to `closed/`. (3) Brief **94** (upscale-units-terrain) was flagged "likely OBSOLETE" in its own header yet still lived in `briefs/game/todo/` — moved to `briefs/game/superseded/` with a supersede note + fixed its intra-link to brief 95 (`../done/`). (4) [index.md](index.md) claimed "both `todo/` dirs empty as of 2026-06-13" and "briefs 01–89" — corrected: game briefs run 01–96, `game/todo/` holds the one standing reference brief (96), engine `todo/` empty. **Left deliberately open** (correctly labelled): the three `partial` Citadel todos (two-way-economy/entity-count/entity-movement — main win shipped, remainder tracked), `farm-perishability` (`open`, intentionally deferred), `engine-ui-authored-typography` (`todo`, genuinely unstarted feature), and all `reference`/`ready` planning + BUILD-ORDER docs. No code touched; corpus-only.

## [2026-07-02] done | Citadel art-08..12 — fidelity fixes (windmill, roofs, well, market) + layered-composite detail uplift

Shipped the full art-08..12 wave via `plan-split-dispatch` (controller opus; 4 executor chunks on Sonnet 5, 1 senior chunk (art-12) on opus; 2 Sonnet review finders). Dependency order held: Wave 1 (shared FORMs) → Wave 2 → Wave 3 (art-12, needs the corrected FORMs). **art-11** (real bug): `drawGableRoof` + `drawFlatCrenellatedTop` shaded on two fighting axes so front-left was brightest under the upper-left sun — reordered the `(lit,onFar)` facet values so **back-left is brightest** (ranking back-left → {front-left, back-right} → front-right); ridge kiss moved to the sunward crest; `drawLeanToRoof`/`drawHippedRoof` verified already-correct; new `roof.test.ts` "roof light points up-left" invariant (brightest band mean above-and-left of darkest) guards against re-inversion. **art-08**: `postMill` cone → **square plinth (`cubeBase`) + round drum + bold sails + cap**; `drawRoundDrum` generalised with optional `opts` whose defaults reproduce the fort tower exactly (fort call unchanged). **art-09**: `wellForm` was a round offset cylinder → **centred square iso-box kerb** via the shared `cubeBase`; `recipes.test.ts` centroid-centering assertion (the perceived offset was really the intentional SE contact shadow — the recipe mass was already centred). **art-10**: `marketStalls` moved from plot CENTRE to the near-left/near-right **rim, open centre**, back-to-front sort. **art-12** (the headline, opus): a first-class **`composite([...Layer])`** bake-time authoring path (painter-ordered sub-recipes → one atlas frame, `begin()` once so the contact shadow is preserved) — **`boxBuilding` + `warehouse` rebuilt from reusable `Layer` modules** (wallsLayer/gableRoofLayer/hippedRoofLayer/doorLayer/barnDoorsLayer/accentLayer); detail modules **shutteredWindow** (muntins+sill+shutters), **stoneCoursing** (ashlar + quoin cornerstones), chimneyStack, groundApron. Resolution via **per-piece local density, NOT a global `ISO_ART_SCALE` bump** — the atlas is already at the 256×4096 pow2 height ceiling, so a 2→3 bump would force 8192; local density adds detail at **zero atlas cost** (measured: 256×4096 before → **256×4096 after**, 72 frames). **Review:** 2 scoped finders (composite-correctness + art-08..11/reuse) found **0 runtime bugs**; the one CONFIRMED finding (`cubeBase`'s left-face slope term was dead code — `Math.max(topY, topY+edgeSpan-diaH/2)` always resolved to `topY`) + its coupled latent trap (`wellForm` fed `cubeBase` a `kerbM` breaking the `diaH===halfW` invariant, inert only because the slope term was dead) were both fixed by a **no-op cleanup** (removed the dead term + the stale `diaH` read → the plinth/kerb band is honestly flat-topped). Gates: **@citadel/client 420/420, palette guard 6/6, typecheck clean**, EDG32 + determinism preserved (recipes pure, no RNG/clock, no raw color literals). **Browser-verified** via the `?showcase` capture harness (windmill reads base+drum+sails not a cone; roofs consistently lit up-left; well centred + square; market an edged square with open centre; the rebuilt composite buildings render correctly with visible coursing/quoins/shuttered windows and no layer-order regression). Committed on `main` (local, not pushed): art-08..11 code `4091180`, art-12 code `ff05ebe`, + this corpus closeout. Todos moved to `todos/closed/`.

## [2026-07-02] todo | Citadel art-08..12 — targeted fidelity fixes (briefs only, from a showcase review)

Five brief-only todos from reviewing the art-06 showcase captures. **art-08**: the windmill reads as a cone (`postMill` is one tapering cylinder) — refactor to a cubic iso BASE with a round drum rising from it + bold sails, using the cube-then-cylinder iso construction. **art-09**: the well sprite is offset off its 1×1 tile (anchoring bug) and the kerb is round — centre it + make the kerb a small rectangular iso box. **art-10**: market stalls cluster at the plot CENTRE (`stall(cx ± halfW*0.34)`) — move them to the plot EDGES, centre open, like a real market square. **art-11**: a real shading bug — `drawGableRoof` shades on two fighting axes (`x<cx` side AND `onFar` slope), making front-left the brightest facet when the upper-left sun should light back-left, so roofs read reversed/tipped; fix the facet value order to agree with the committed sun + add a "roof light points up-left" regression invariant (also check drawLeanToRoof / drawHippedRoof). **art-12**: detail/realism uplift + the user's layered-composite idea — formalise BAKE-time composition of small sub-recipes (base+roof+trim+props modules, reusable) into one atlas frame, and raise effective resolution (bump ISO_ART_SCALE 2→3/4 or per-piece local density) with concrete detail wins (shingles, muntins, coursing, ground apron), watching the atlas budget; guardrails (EDG32, determinism, pow2 atlas) non-negotiable. Grounded in a web-technique pass (SLYNYRD 41/54, Pixel Parmesan, modular-iso tutorial). Dependency order: art-08 + art-11 fix the shared FORMs first, then art-12 raises density on top. Linked from the research survey; no implementation yet.

## [2026-07-02] done | Citadel art-04..07 — silhouette de-samification, unit roles, showcase harness, fire FX

Shipped the wave-2 art briefs and graded the set **PASS** against the [asset-critique rubric](wiki/citadel-asset-critique.md). **art-06** (landed first): a DEV-only `?showcase` mode rendering every asset spaced on the iso grid via the real renderer, with isometry/all-burning/day-phase toggles + a headless AABB-non-overlap test + a capture script — the visual acceptance harness the others are graded against. **art-04**: pushed building identity into the SILHOUETTE — new/varied iso-draw FORMs (fort family: round-drum tower, gatehouse garrison, corner-turret keep, timber-lookout watchpost; cottage family: oven-bulge bakery, lean-to smith/woodcutter/sawmill, jettied healer; open-pit quarry, headframe mine, canopy tradingpost, civic town-hall) gated by a `silhouette.test.ts` (pairwise mask distance @ GRID=48 + ≥3-value depth + base≥apex isometry). **art-05**: villager role-accessory silhouettes (hat/hoe/axe/hammer/robe/spear/pack) over the preserved grey multiply-tint ramp, gated by `unit-silhouette.test.ts`. **art-07**: real cozy fire — `fx/flame` frames + `CitadelFire` ember/fire-smoke emitter + warm flickering ground-glow (`fireGlowQuads`), composing over the existing soot/orange cues, gated by `fire.test.ts`. Baseline was FAIL (A1/A2 silhouette-collapse + F1 fire-is-just-orange-tint); final PASS with the two blockers cleared and every headline item green. 418/418 tests, palette guard green, browser-verified via the showcase captures. Minor polish ⚠️ logged (keep/garrison still a touch boxy at far zoom; showcase crops the villager row). Committed on branch `citadel-art-wave` (engine + citadel + corpus as separate commits); art-01/02/03 from the prior session committed alongside. Not pushed/PR'd.

## [2026-07-02] todo | Citadel art-04..07 — building/unit personality, asset showcase, fire FX (briefs only)

Research + four new BRIEF-ONLY todos for the next Citadel art wave, from a code-grounded audit of the recipe layer. Root cause of "buildings look similar and flat": **form-family collapse** — `cottage()` is reused for 6 types (house/bakery/woodcutter/sawmill/smith/healer, distinguished only by an `IsoPalette` swap + one non-silhouette accent), `warehouse()` for 3, `fort()` for 4, `boxBuilding()` for 2, all one roof pitch; units are ONE villager body re-tinted per job. Fire is only an orange multiply-tint + soot wash + grey smoke — no actual flame/ember/glow. New briefs: **art-04** (push building identity into the SILHOUETTE — new/varied iso-draw FORMs, roof-pitch/ridge params, silhouette test = pairwise mask distance + ≥3-value depth test + base≥ridge isometry invariant), **art-05** (unit role-accessory silhouettes over the preserved grey multiply-tint ramp + raider/crowd variants), **art-06** (a DEV-only all-assets SHOWCASE page in the real client: every sprite spaced so pixels don't overlap, diamond+ruler isometry overlay, all-burning + day-phase toggles, AABB-non-overlap headless test + screenshot capture — the visual acceptance harness for the others; reasonable to land first), **art-07** (real fire: cozy EDG flame frames + ember particles + fire-tinted smoke + warm flickering ground-glow, ramped by `burningSince`). Also added top-level [`inspirations/`](../inspirations/CREDITS.md) — a credited CC0 reference manifest (SLYNYRD 41/54, Pixel Parmesan, Screaming Brain CC0 town pack, OpenGameArt CC0, Kenney, Book of Shaders) + a `fetch.mjs` + a `.gitignore` that keeps downloaded binaries local (reference-only stays true to the "assets are code / palette-guarded / no import path" decision). No implementation yet — spec + acceptance only, per request.

## [2026-07-02] done | Citadel art-03 P2 — fBm cloud-shadow wired + warm-haze mode + vignette param

Wired the existing engine `CloudShadowPass` into Citadel and extended it (generically) with a warm-haze mode + an optional vignette. Engine change stays generic (Farm unregressed): `CloudOptions` gained optional `mode: "shadow"|"haze"` + `vignette` (packed into the two spare uniform floats — no size change), `cloud.wgsl` gained a `mix()`-selected haze branch (broader thresholds, ≤0.12 alpha) + an NDC-space quantized vignette, and `RendererLike.setCloudOptions?` is now a documented optional seam. Citadel: `cloudOptionsFor(season, day, dayFraction, timeSec)` in `citadel-renderer.ts` (pure; coverage from the season→weather cadence, cool `slate` shadows / warm `cream` dawn haze), called before `endFrame` in `main.ts` behind a new `clouds` render toggle. Typecheck adds no new errors beyond the known pre-existing WebGPU-ambient set; `@citadel/client` 397/397 green, `@engine/core` render tests 79/79 green (the lone failure is the unrelated `wasm/pathfinder.test.ts`). Browser verification still owed (playtest-citadel). shader-ideas.md ticked (wash + cloud + mist).

## [2026-07-01] done | Farm Valley — ALL UI rendered in-canvas via @engine/ui + interaction reinvented

Closed [the farm-ui-all-in-canvas todo](todos/closed/2026-07-01-farm-ui-all-rendered-in-canvas.md)
(`status: done`) — the cross-game payoff of Citadel's `@engine/ui` investment, proving Farm Valley
adopts the same framework. **The port (phases 1–2):** all ~16 DOM surfaces (hotbar, inventory,
tooltip, world-clock, observer/farmer-list, leaderboard, playback+help, slate, event-feed,
right-column, relationship-matrix, wealth-graph) **plus** the home/loading/game-over screens now
render in-canvas as retained `@engine/ui` trees, driven from ONE `UISurface` in `render-loop.ts`
(Citadel's per-frame `begin → per-root refresh/computeLayout/mirror/renderTree → end` pattern). The
panel modules under `games/farm/client/src/ui/canvas/*` already existed on the branch (with tests);
the missing piece was the top-level wiring — `main.ts` (canvas home/loading screens run through the
shared UI host *before* the sim exists; `buildPanels(app, host, canvas, actions)`), `render-loop.ts`
(panel `refresh()`/`drawIcons`/`drawGhost` + wheel routing, replacing the old DOM `.update()` calls),
and `main/playback.ts` (new `PlaybackActions` contract). Only the seed `<input>` (native text entry)
and visually-hidden `.ui-a11y` mirrors remain in the DOM; no visible DOM UI overlays. Deleted the
superseded DOM `main/game-over.ts`; the other old `ui/*` DOM files are a self-contained dead subgraph
(kept for now, tests still green — prunable follow-up). **The reinvention (phase 3):** (1)
**world-anchored inspect card** — while a farmer is followed, a live detail card floats above them and
tracks their world position via a new `worldToCanvasCss` (inverse of `screenToWorld`, Farm's analogue
of Citadel's `tileToCanvasCss`); (2) **drag-from-world hotbar** — the always-visible belt rearranges
by drag, reusing the owner-gated `swap-slots` message (capture-phase, movement-threshold so a plain
click still tool-uses the world); (3) **diegetic HUD** — a notice-board (events) + standings post
(day/time + top-3) anchored over the world structures the sim already spawns
(`structure/notice-board` @ `NOTICE_BOARD_TILE`, auction podium @ `AUCTION_PODIUM_TILE`), summonable
to screen-centre with **J** (todo decision #7's "hybrid diegetic + summon"). World geometry is seeded
from the fixed `WORLD_GEN_SEED` (the run seed drives AI/economy, not layout), so client + server agree
on the anchor tiles. **Client render/input only — no sim/protocol change; determinism byte-identical**
(same-seed `EXPORT=json` diff MATCH), so no headless re-verify was needed beyond that. Commits
`6ee527a` (port), `112304d` (inspect + drag hotbar), `9dcedb6` (diegetic HUD). Gates: `@farm/client`
typecheck clean; 295 client + 133 `@engine/ui` tests green; palette guard green; real-browser
Playwright smoke passes for the port and all three reinventions (panels render in-canvas, bitmap text
legible, keyboard routes to UI, seed input works, no DOM panel overlays, inspect card tracks a farmer,
diegetic panels render world-anchored + J-summon). See
[wiki/player-and-interaction.md](wiki/player-and-interaction.md) → *In-canvas UI*.

## [2026-07-01] research | Citadel — cozy iso pixel-art quality (research + style bible + phased briefs)

Studied isometric pixel-art craft (SLYNYRD 41/54, Pixel Parmesan, Screaming Brain, Pixnote), The Book of
Shaders (color/noise/cellular/fBm), and CC0 asset packs — filtered against Citadel's actual renderer.
Findings: Citadel is **already** true-iso (2:1, 32×16, correct projection + `x+y` painter's depth, per
[brief 21](todos/closed/2026-06-21-citadel-true-isometric.md)) with procedural EDG32 recipes + baked contact
shadows — so this is a **fidelity + art-direction** task, not an iso conversion. Grilled the user to lock
4 decisions: **(1) go 2× outright** (`ISO_ART_SCALE=2`, re-open the 4×-reverted call from
[brief 95](todos/closed/95-citadel-building-restyle-reference-look.md) at the middle ground; 4× stays a
future knob), **(2) cozy medieval storybook** art direction (warm bias, golden hour, soft shadows, lived-in),
**(3) both** shader tracks (refine wash/light/weather overlays + light up a reusable fBm overlay), **(4)**
focused-quality tone but full-overhaul coverage (buildings, units, roads, terrain, atmosphere, animation).
**Refinement pass (2026-07-01):** mined the sources for max concrete value — found the fBm overlay
**already exists** (engine `CloudShadowPass` / `cloud.wgsl`, 3-octave, `step()`-quantized, EDG-uniform,
wired via `setCloudOptions`) but Citadel never enables it, so art-03 became wire-up + a warm fog variant
(not a from-scratch pass); ported the canonical `hash21`/`valueNoise`/`fbm3` recipe + concrete boundary-
dither idiom + per-surface hue-swap table into art-02. Key mechanic: `ISO_ART_SCALE` is a single global constant — flipped once (gates the
per-category polish), not per-category. Decision: **don't commit external PNGs** (assets are code +
palette-guarded); packs are reference-only.

**Split into 3 artefacts** (one-concept-per-file): durable [cozy iso art style bible](wiki/citadel-art-style.md)
(wiki), the [research + decisions survey](todos/closed/2026-07-01-citadel-iso-pixel-art-quality-research.md) (todo),
and phased implementation todos — [Phase A/B0 (style + 2× flip gate)](todos/closed/2026-07-01-citadel-art-01-scale-flip-and-palette.md),
[buildings/units/terrain/roads fidelity](todos/closed/2026-07-01-citadel-art-02-recipe-fidelity-pass.md),
and [atmosphere + fBm overlay](todos/closed/2026-07-01-citadel-art-03-atmosphere-and-fbm-overlay.md).

## [2026-07-01] done | Citadel — P2 playtest placement half: seed-aware plan (Phase F verified live)

Closed the remaining open half of [the E/F playtest todo](todos/closed/2026-07-01-citadel-phaseEF-playtest.md)
(now `status: done`). `play.mjs`'s plan is now **seed-aware**: it seeds the occupancy set from
`__citadel.buildings()` **including the seeded road spine** (the load-bearing fix — the first attempt
excluded roads, so a building planned onto a spine tile removed it, severed the seeded core's
connectivity, and starved the town to pop 0), anchors on the seeded house, and places
chapel/market/watchpost via a new coverage-aware ring placer (`addNear`) that guarantees each
service's footprint centre lands within `SERVICE_RADII`=8 (center-to-center Manhattan — the exact
needs-happiness test) of the anchor, clear of the seeded box. Live result (seed `0x1a2b3c4d`,
200s@4×, reloads:0): `services-in-radius {chapel,market,watchpost}` all true, and **`allHomesCovered`
holds true for all 49/49 timeline ticks with happy 91–99** — vs `covered:false`/`happy~35` before the
fix. So Phase F is now placement-verified live (a prospering town is reliably reachable); only the
sub-second `false→true` banner edge isn't harness-observable (coverage is reached during the headless
boot before the first 4s sample — a sampling race, surfaced honestly by a new `coveredFromBoot`
outcome field; the edge + seeded-silent behavior are unit-tested in main.ts's latch). Driver-only
change (`.claude/skills/playtest-citadel/play.mjs`) — no sim/client code touched, determinism N/A.

## [2026-07-01] done | Citadel cozy-pivot — P1 toast copy re-worded + P2 playtest instrumentation

Closed out the two follow-ups filed in [the E/F playtest todo](todos/closed/2026-07-01-citadel-phaseEF-playtest.md).
**P1 (shipped):** cozy-path threat toast COPY now branches on the same `cozy` flag the mechanics
already use — fire reads "a hearth is smouldering — a well nearby would settle it" (not "caught
fire!"), disease "under the weather" / "back on its feet" (not "outbreak"), a hungry departure "a
villager left to find food — the larder is bare" (not "starved (pop 0)"). `ImmigrationSystem` gained
a `cozy` constructor opt (wired from `sim-bootstrap.ts` like Fire/Disease). The **sharp** strings are
kept verbatim under `cozyThreats:false` so the Challenge-mode regression guards (`defer-threats`
`THREAT_RE`, `phase45`) still match; a new copy-contract block in `cozy-threats.test.ts` pins the fire
split both ways. Determinism: reproducible + **no numeric drift** — per-day summaries byte-identical vs
the pre-P1 baseline, only the event copy differs (the intended change). **P2 (split):** the
*instrumentation* half is done — `window.__citadel.snapshot()` exposes the live `RenderSnapshot`, and
`play.mjs` now reads game state from it (`timeline[].src==="snapshot"`, so `happy/pop/covered` are live
not stale-DOM-null) and tracks the `allHomesCovered` false→true edge (`outcome.allHomesCoveredEver` /
`allHomesCoveredEdgeAtSecs`). The *placement* half stays open: a live 200s@4× run confirmed the banner
never fires (`allHomesCoveredEver:false`) because the plan can't land services on the seeded map —
root-caused to the plan anchoring on the pre-seeded 12×6 core box with an empty occupancy set (fix:
make the plan seed-aware, in the todo's acceptance). Gates green: sim-core 226/226, client 397/397,
Citadel typecheck clean; playtest reloads:0, only a benign 404; town stable & fed to Day 239.
Note: repo-wide `npm run typecheck` has a **pre-existing** unrelated failure in `@tool/world-preview`
(WebGPU `GPUBufferUsage`/`.wgsl?raw` type resolution) — not touched by this work.

## [2026-07-01] todo | Farm Valley — render ALL UI in-canvas via @engine/ui + reinvent interaction

Filed [todo](todos/closed/2026-07-01-farm-ui-all-rendered-in-canvas.md) after a grilling round.
The intended cross-game payoff of Citadel's `@engine/ui` (whose acceptance criterion was
literally "Farm Valley *can* adopt it"). Grounding: Farm's client already renders through
the same dual-backend `RendererLike` (WebGPU + Canvas2D) and that interface already exposes
`beginUI/pushUI/endUI` — Farm just never calls them (all ~16 surfaces are raw DOM). So the
work is **adopt + port + reinvent**, not build-from-scratch. Locked decisions: full one-pass
port; pragmatic hybrid (hidden DOM only for seed text-input + a11y mirror); 5×7 bitmap font
everywhere (icon dependency on the [authored-typography todo](todos/closed/2026-06-30-engine-ui-authored-typography-and-icons.md),
mitigated by drawing Farm's existing atlas sprites via `UISurface.sprite`); radial dropped;
reinvent both player + observer surfaces; observer data = diegetic + summon; **client-render-only**
(reuse `swap-slots` + Pip input, no new sim/protocol → determinism untouched); port the a11y
mirror. New interactions: world-anchored panels, diegetic HUD (+summon), drag-from-world
hotbar. Done bar adds a real-browser smoke pass. → handed to plan-split-dispatch.

## [2026-07-01] todo | Citadel playtest — Phase E (live-verified) + Phase F (mechanism verified) + A–I cozy-visual eyeball + toast-copy UX finding

Ran `playtest-citadel` over the uncommitted E/F tree (default `play.mjs` plan SECONDS=200
+ a focused `ef-probe.mjs`, seed 0x1a2b3c4d, `reloads:0`). **Phase E confirmed live in a
real browser:** per-villager `mood` tracked home-house mood tick-for-tick (68→64→63 in
lockstep) — the sim→snapshot→renderer pipeline carries the signal. **Phase F mechanism
verified but banner not flipped in-run:** `allHomesCovered` correctly stayed false because
the scripted chapel was placed-but-not-road-connected (faith never met, mood capped ~63);
the inviting-gap pulse overlay renders. The A–I cozy result is real — a default-plan town
reached **Day 237 winter, Grain 1312, Happy 37, no fire/disease/threat**, self-recovering,
never reachable pre-pivot. Two findings filed
([todo](todos/closed/2026-07-01-citadel-phaseEF-playtest.md)): **P1 UX** — cozy-path threat toast
COPY ("caught fire!", "fire spread to a bakery!", "starved POP 0") reads pressure-game and
undercuts the cozy contract even though the MECHANICS are cozy-correct (`cozyThreats:true`
wired at sim-worker.ts:68; `cozy-threats.test.ts` proves fire never razes); **P2 tooling** —
`play.mjs` still can't read HUD (in-canvas) or drive road-connected services (so F's banner
edge isn't scriptable yet). E/F code + gates are green (sim-core 224, client 397, typecheck
clean, determinism MATCH ×3, digest unmoved); the F banner-edge acceptance is the one open
item, gated on a properly-serviced run, not on a code defect.

## [2026-07-01] shipped | Citadel cozy-pivot Phase I — terrain clustering + solvability guarantee

Implemented the [cozy-pivot build order](todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md)
Phase I (decision #10 — *terrain IS the puzzle's difficulty knob: a guaranteed-solvable floor
with rich texture above it*). **The last structural pivot pass — with I done, the whole
structural pivot (A,B,C,D,G,H,I) has shipped.** Built via `plan-split-dispatch`: 2 senior
(opus) + 1 junior (Sonnet) chunks, 2 review finders (1 opus determinism-lens / 1 Sonnet
logic-lens), 1 opus fix agent.

**What shipped ([terrain.ts](../games/citadel/sim-core/src/world/terrain.ts)):**
- **Resource clustering.** The old per-tile forest/stone fbm-threshold *sprinkle* (findable on
  almost any tile → no spatial decision) is replaced by seeded **blob-centered patches** —
  groves + ore-veins painted from a handful of centers, with noisy edges but solid cores.
  Uses a dedicated `createRng(seed).fork("resource-clusters")` — a SEPARATE fork so the
  existing `terrain-gen` river+lake draw order is byte-for-byte untouched (river/lake verified
  byte-identical to pre-Phase-I across 6 seeds). The now-unused `baseNoise` layer was removed
  cleanly (each `SeededNoise` has its own stream, so removing one doesn't shift the others).
  Result: a handful of connected patches (~0 singletons) → woodcutter/quarry/mine placement is
  now a real "build toward the resource" decision, and resource-poor maps genuinely occur
  (giving the Phase-G trading post a real job).
- **Solvability guarantee.** A new pure `repairSolvability(cells, w, h)` runs at the end of
  `generateTerrain`: it guarantees (1) a **12×6 all-buildable core box near center** for the
  Phase-C cold open — carving one to Grass (Rough-first, then Water, to keep the river
  coherent) if none exists anywhere; and (2) **≥1 reachable Forest and ≥1 reachable Stone**
  from the core (4-connected flood-fill, Water/Rough as walls) — painting a small resource
  blob on the nearest reachable Grass if a type is missing or stranded behind water. No RNG,
  no Date — a pure, deterministic function of the grid. Across 100 seeds: 0 needed the
  core-carve, 3 needed forest repair, 10 needed stone repair; **100/100 solvable +
  same-seed-twice byte-identical** post-repair. Player is never handed an unsolvable map.

**Review + controller adjudication (recorded so the reasoning isn't lost):** both finders
independently flagged a **cross-module contract mismatch** — `repairSolvability` ring-scanned
the core box within `ceil(max(W,H)/4)` rings while the Phase-C cold open (`seedFoundingTown`
in sim-bootstrap.ts) scanned `max(W,H)` rings for the *same* box, so on a rare seed they could
anchor **different** boxes, and the tests mirrored the impl's `/4` constant rather than the
true cold-open contract. **Fix:** extracted ONE shared exported `findCoreBox` (+ `CORE_BOX_W/H`
constants + `coreBoxCenter`) that BOTH `terrain.ts` and `sim-bootstrap.ts` call — full-grid
scan, so the guarantee is a strict superset of what the cold open needs, and the carve targets
the center box (which `findCoreBox` then returns identically) → the two are now **provably
lockstep by construction**, and `seedFoundingTown`'s inline `seedClusterFits`+ring-loop is
gone (aliases the shared constants). A second (degenerate tiny-world only) finding was fixed:
the last-resort resource paint targeted the box *center* → now the box *corner*, keeping the
town center clear for the cold-open's storehouse/road spine. Determinism finder: **0 defects**
(river+lake stream provably undisturbed, all repair logic pure, DFS/BFS visit orders don't
affect the set-membership output).

**Gates:** sim-core **220/220** (terrain.test.ts grew 10→19: clustering >90%-connected
assertions, solvability across 50 seeds, repair determinism across 100 seeds), typecheck-clean
(@citadel/sim-core + @citadel/client), **determinism MATCH ×3** (0x1a2b3c4d / 0xc0ffee / 0x2a).
The grow scenario's scripted fixed-coordinate layout is unchanged (it samples only central
grass), so its economy baseline held at `pop 9/12, bread 10` — the terrain *generation* moved
(proven by the clustering/solvability tests + the byte-level water-identity check), which is
the intended re-baseline.

**Cozy-pivot status: A, B, C, D, G, H, I all done — the entire structural pivot has shipped.**
Only the *optional/later* phases remain: **E** (villager mood polish) and **F** (motivation:
emergent goals + diegetic recognition, no score/quests). Outstanding acceptance step: a
`playtest-citadel` in-browser eyeball of the cumulative cozy result (terrain clustering + the
A–H feel; WebGPU can't render headless here).

## [2026-07-01] shipped | Citadel cozy-pivot Phase H — economy under the downside rule (throttle-not-halt + single-slot)

Implemented the [cozy-pivot build order](todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md)
Phase H (decision #9 — *nothing ever fully stops; every problem is a throttle toward a
~60–70% floor, always recoverable*). Grounding the plan in the *current* code showed most
of the brief's H text had **already shipped in Phases B & G**, so H reduced to a focused
**2-file change** (done inline, not dispatched — below the plan-split-dispatch threshold):

**What shipped:**
- **Throttle-not-halt** ([production.ts](../games/citadel/sim-core/src/systems/production.ts)).
  The stockpile-pressure hard `continue` (a building whose local outputBuffer was full went
  *dark*) became a new pure `bufferThrottleFactor(buffer, cap)`: **full rate below a 60%
  fill knee**, then a **linear ramp down to the 0.6 productivity floor** as the buffer
  fills — **never 0**. So a chronically unserved building *trickles at the floor* (goods
  backing up at its door) instead of shutting down. Two safety rails preserved: a
  *genuinely full* buffer still hard-skips the cycle **before** the timer + input draw (so
  no converter consumes input it can't ship — the "nothing wasted" invariant), and a final
  `Math.min(amount, cap-buffer)` clamp means the buffer can never overflow the cap the old
  guard guaranteed.
- **Single-slot producers** ([building.ts](../games/citadel/sim-core/src/entities/building.ts)).
  `farm / woodcutter / quarry / mine` → `workerSlots: 2 → 1` (mill/bakery/sawmill/smith were
  already 1). Growth is now purely spatial — no dead 2nd mouth; the freed worker staffs
  another building.

**Controller adjudication (recorded so the reasoning isn't lost):** the brief said "bump
farm `outputPerCycle` 3→6 to compensate for the lost slot." **CUT — the premise was wrong.**
Production is a per-building, per-cycle emit gated on `workerCount>0`; it **never scaled with
worker *count*** (production.ts only tests `workerCount<=0`). Dropping the dead 2nd slot
leaves daily throughput unchanged, so bumping to 6 would have **doubled** farm output. Kept
`outputPerCycle: 3`. Verified by grep before deciding.

**Already-done sub-items (verified, not re-touched):** winter grain floor
(`seasons.ts` winter `0.0→0.5`) shipped with Phase B; the decree purge from **both**
production *and* needs-happiness shipped with Phase G. The only residual `activeDecrees`
reads are in the **frozen** ImmigrationSystem (tithe/rationing) + SiegeResolutionSystem
(conscription) — dead paths behind systems not registered in the cozy solo core (their pass
is later).

**Gates:** sim-core **212/212** (was 211; +1 `bufferThrottleFactor` unit test, + the
uncollected-producer test re-pointed from halt→throttle), typecheck-clean
(@citadel/sim-core + @citadel/client). Pre-existing @tool/world-preview / engine WebGPU
typecheck errors are unrelated (reproduce on clean HEAD). **Determinism MATCH ×3** (seeds
0x1a2b3c4d / 0xc0ffee / 0x2a, 40d, grow — byte-identical same-seed-twice). **Baseline moved
by design** (grow scenario `pop 5/12, bread 8` → `pop 9/12, bread 10`, `gameOver=false`):
the town now **survives all 40 days incl. winter** (grain trickles, never floors to 0) and
**self-recovers** from starvation dips (day 26 starve → day 29 immigrant) — the downside
rule is now a property of the math.

**Phases A, B, C, D, G, H done; E, F, I open.** Next in the pivot spine: **I** (terrain
clustering + solvability guarantee) — the last structural pass that moves the determinism
baseline. Not yet eyeballed in a real browser (WebGPU headless limit) — H's economy feel
wants a `playtest-citadel` pass alongside the outstanding A–G eyeball.

## [2026-07-01] shipped | Citadel cozy-pivot Phase G — autonomy pass (civic buildings + player-driven trading post)

Implemented the [cozy-pivot build order](todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md)
Phase G (decision #8 — the autonomy boundary): **the player sets placement +
economic intent; the town autonomously handles all behavior.** Built via
`plan-split-dispatch` (2 senior/opus + 4 junior/Sonnet chunks; 3 Sonnet+opus review
finders). **Determinism MATCH ×3** (seeds 0x1a2b3c4d / 0xc0ffee / 0x2a, 40d) — the
baseline moved by design (removing the `rng.fork("trader")` stream + the decree math),
reproducibility re-proved. Gates: sim-core **211/211**, client **387/387**,
typecheck-clean. New baseline (seed 0x1a2b3c4d, 40d grow): `pop 5/12, bread 8,
gameOver=false`.

**What shipped:**
- **Player-driven trading post (the sole economic-intent lever).** `TraderSystem` was
  an autonomous seeded caravan (`TRADER_INTERVAL_DAYS`, `rng.fork("trader")`, auto-barter
  offers); reframed to player-initiated: it now sets `traderPresent` = "owns a **staffed +
  connected** tradingpost" and rebuilds `traderOffers` (deterministic ≤3-offer menu, ranks
  goods by stock, plentiful→scarce at a fixed 5-for-3 rate, no RNG). The `barter` command
  became `trade` (`{offerIndex}`); the tithe-gated `RELIEF_BARTER_THRESHOLD` sweetener is
  retired. Client: the old DOM trader panel is gone; the tradingpost's **in-canvas
  InspectPanel** grows a tiny "Trade:" box (≤3 offer buttons, shown only when
  `traderPresent`). Removed `traderArrivalDay`/`traderDepartDay` from PlayerState.
- **`public-square` — net-new 2×2 civic building** (SERVICE_RADII 8, `workerSlots:0`,
  `BUILD_COST wood:8`). Sim: authored in BUILDING_DEFS/PRODUCTION_DEFS/SERVICE_RADII.
  Client: a `plaza()` iso sprite (open cobblestone diamond + dais + banner, EDG-only),
  a `Square` build-bar button (untiered, like other civic), a `festival`→`EDG.green`
  coverage ring, a building-info description. It **autonomously** lifts festival happiness
  (+15, spatial, folded into the ease TARGET) for homes in reach — replacing the
  `festival` **decree**.
- **Decree/policy lever fully purged from the cozy sim core.** Deleted the
  `logged("setDecree", …)` handler + `FESTIVAL_BREAD_COST`/`FESTIVAL_DAYS`/
  `CONSCRIPTION_THREAT_GATE`; deleted `_maintainDecrees` + the decree-penalty/stacking
  block + `festivalDaysLeft` (removed from PlayerState). Work-hours +30% decree →
  **automatic town-hall-coverage output lift (×1.2)** for producers in a town-hall's reach
  (production.ts). Conscription production-halt deleted. `activeDecrees` is **kept but
  always-empty** (two frozen/out-of-scope systems — `immigration` tithe/rationing,
  `siege-resolution` conscription — still read it; those get their pass later). Client
  decree checkboxes + `wireDecree` removed.
- **Territory + army frozen from the cozy/solo path (byte-identical, MP preserved).**
  `TerritorySystem` registration gated on the existing `enforceTerritory` (its output is
  read only by `canBuildAt`, itself gated on that flag → solo dropped a dead pass); new
  `enableArmy?` option (default true, round-trips save/load like `cozyThreats`) gates
  `ArmySystem`; the **solo worker passes `enableArmy:false`** (a no-op in solo → byte-
  identical). MP server unchanged; `army.test.ts` stays green unmodified (defaults true).

**Controller adjudications (recorded so the reasoning isn't lost):**
- A `cozy-threats.test.ts` disease test went red after the trader-RNG-fork removal shifted
  the seeded baseline (an 8→7 **morale-emigration** dip crossed a strict `>=`). Verified it
  was a baseline-shift casualty (not a regression, not pre-existing): the disease invariant
  ("never kills, recovers") still holds. **Re-pointed the test to its real invariant** —
  outbreak ends, `sickVillagers` returns to 0, and pop **recovers to ≥ pre-outbreak** — a
  stronger, faithful assertion, not a weakened one.
- Chunk "freeze territory/army" correctly escalated BLOCKED (gating a shared
  `bootstrapSim()` used by both solo AND MP is a public-API call); the controller made the
  design decision (gate on `enforceTerritory` + a new `enableArmy`) and re-dispatched.
- Review: 0 correctness/integration/determinism bugs across 3 scoped finders; 2 cleanup
  nits fixed inline (extracted a duplicated `manhattanDist` into `entities/building.ts`;
  commented the vestigial-but-retained `setDecree` command type) — re-verified byte-identical.

**Phases A, B, C, D, G done; E, F, H, I open.** Next in the pivot spine: **H** (economy
under the downside rule) then **I** (terrain clustering + solvability). Not yet eyeballed
in a real browser (WebGPU headless limitation) — the public-square placement + trade menu
+ autonomous festival/town-hall effects want a `playtest-citadel` pass.

## [2026-07-01] playtest | Citadel Phase C cold-open — VERIFIED live in a real browser

Ran `playtest-citadel` against the shipped Phase C. A focused `phaseC-verify.mjs`
probe (scratch, git-ignored; system Chrome + WebGPU, seed `0x1a2b3c4d`, NO driver
placements so the *seeded* town is what's observed) confirms the cold open works
end-to-end at both the data and visual layers:
- **Opening frame** (`00-opening.png`): camera centered + zoomed on the seeded core
  (not the empty whole-map) at Day 2 — the one-shot solo-only reframe onto the actual
  seed centroid works. Core renders diegetically (fenced farm, animated post-mill, two
  terracotta cottages, cobblestone road spine, a walking villager). HUD `Day 2, Pop
  1/6, Bread 5, Wood 40`.
- **Seed = spec:** 5 non-road buildings (storehouse/farm/mill/bakery/house) + 12 roads,
  ALL `connected:true` on the first snapshot. Villagers spawn + staff within ~2 days with
  ZERO player input; pop holds at the housing cap (6/6) through day 63 — never dies out
  (**founding deadlock structurally impossible, confirmed**). `Threat:0 / Fire:none /
  Disease:none`, `burning=0` every sample (defer gate holds at the 5-building seed).
- **Two non-regressions noted:** (1) pop oscillates at cap 6/6 (day-59 starve → day-60
  immigrant) — the *known pre-Phase-H economy* (one house caps popCap 6, one-bakery chain
  ~breaks even), which Phase H + the player extending the seed addresses; the cold open's
  job (hand the player a live, growable town) is done. (2) The `play.mjs` driver's
  DOM-scrape timeline is still null (the in-canvas-UI P2 staleness) — reconfirmed, the
  `__citadel` snapshot read-back is the working substitute.
- House mood held at neutral base 40 (the seed ships only the bread chain, no chapel/
  market in range → all needs lack → base-40, correct) — so the *thriving* warm-glow
  contrast still wasn't framed, but now for a benign reason. A follow-up placing services
  in range would show mood 40→80; low priority (the mechanism was proven in the Phase A
  data check). Full write-up folded into
  [the cozy-pivot playtest log todo](todos/closed/2026-07-01-citadel-phaseA-playtest-verification.md).

## [2026-07-01] build | Citadel cozy pivot Phase C — forgiving diegetic cold open (seeded alive core + threats deferred until grown)

Phase C of the [cozy-pivot build order](todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md)
shipped. Goal: the solo game **opens on a living town** instead of an empty map, the founding
deadlock is **structurally impossible**, and threats stay off through the forgiving opening —
teaching the diegetic loop by reward, not instruction. Built via `plan-split-dispatch`
(controller opus; 2 senior + 3 junior executor chunks on Sonnet 5 + a Sonnet fix chunk; two
Sonnet review finders). All opt-in behind flags that **default off**, so the headless
determinism baseline is **byte-identical** (verified: `sim:citadel` disease still fires day 14;
`seedTown:false`/`deferThreatsUntilBuildings:0` regression tests pin it).

- **Seeded alive core — `seedTown?: boolean` bootstrapSim option (default false).** When on,
  `bootstrapSim` pre-places a compact, road-connected bread chain + house at (near) map center
  **before the first tick**, via the same internal `placeOne(type,x,y,charge=false)` funnel as
  player commands ([sim-bootstrap.ts](../games/citadel/sim-core/src/sim-bootstrap.ts)
  `seedFoundingTown`). Layout: `storehouse`(3×2, the connectivity flood seed) + `farm`(3×3) +
  `mill`/`bakery`/`house`(2×2) hung off a 12-tile **road spine**, anchor found by a deterministic
  outward ring-search from center (skips a river through center). **= exactly 5 non-road
  buildings.** Placed as a **gift** (a new 4th `charge` param on `placeOne` bypasses only the cost
  debit — occupancy/roadGrid/buildingTiles/popCap still apply) and **NOT** logged to
  `commandLog` (it's not a player command — `loadFromSave` re-seeds by threading `seedTown` into
  the fresh bootstrap, so it can't double-apply on replay). The existing founding logic
  (anchored to day 0) then spawns + staffs the pioneer within ~1–2 days → the town is alive from
  tick 0 and the player **cannot strand themselves**.
- **Threats deferred until grown — `deferThreatsUntilBuildings?: number` (default 0 = off).**
  When N>0, fire ignition / disease onset / raid scheduling are suppressed for a player until
  they own **≥ N non-road buildings** (new shared `countNonRoadBuildings` helper in
  [tiers.ts](../games/citadel/sim-core/src/systems/tiers.ts), reusing the tier ladder's own
  `countsTowardTier` yardstick; `TierSystem` refactored onto it). Gate is strict `<` and
  **short-circuits before any RNG draw** when the threshold is 0 → no draw added/skipped/reordered
  → baseline safe (finder-A-verified across all three systems). Only *fresh* onset/ignition/
  scheduling is gated; an already-burning fire / active outbreak still progresses + recovers.
  Composes with the existing time-based founding grace. Solo passes **6** (seed is 5 → the first
  ~5-buildings' worth of play is threat-free; threats arm at the player's 6th building).
- **Solo wiring** ([sim-worker.ts](../games/citadel/client/src/worker/sim-worker.ts)): the solo
  `init` bootstrap now sets `seedTown:true` + `deferThreatsUntilBuildings:6` (alongside the
  existing `chargeBuildCost`/`cozyThreats`/`startingStock`). MP (server bootstrap) sets neither.
  Both new flags persisted in `CitadelSave` + restored in `loadFromSave` (absent ⇒ off) so
  save→replay stays identical.
- **Opening camera** ([main.ts](../games/citadel/client/src/main.ts)): a **one-shot, solo-only**
  reframe on the first snapshot that carries the seeded buildings centres the camera on the
  **actual seed centroid** (not geometric map center — the ring-search shifts the anchor per
  seed; a review finder caught that a fixed-center + MAX_ZOOM frame missed the town on ~¼ of
  seeds) at `MAX_ZOOM`, guarded by `inputReady` (async-camera race) + an `openingFramed` latch.
  MP keeps the renderer's default zoomed-out framing (unchanged).
- **Stale winter copy fixed** (a Phase-D-winter-floor leftover the review surfaced): the client
  `building-info.ts` tooltip/JSDoc/comment + `building-info.test.ts` said farms yield "0 grain/
  day / nothing" in winter — now `grainMultiplier("winter")=0.5` (half, never zero). Corrected to
  the floored-×0.5 reality.
- **Gates:** sim-core **218/218** (+8 seed-town, +5 defer-threats tests), client **381/381**
  (was 380/381 — the stale winter test now passes), typecheck clean on both. Headless baseline
  unmoved by design. **Review:** finder A (determinism/correctness) found **no bugs**; finder B
  (integration) found 3 real issues (camera-misses-seed, false MP-harmless claim, stale copy) —
  **all fixed** and re-gated.
- **⚠️ Not yet eyeballed in a real browser** (WebGPU can't render headless on this box — the
  standing Citadel limitation). The cozy *look* the cold open showcases (a calm, fed, fire-free
  glowing town) is now finally *reachable via legitimate play* — Phases A+B+C+D together clear the
  blockers the [Phase A playtest note](todos/closed/2026-07-01-citadel-phaseA-playtest-verification.md)
  flagged. **A `playtest-citadel` pass is the outstanding acceptance step.**

## [2026-07-01] build | Citadel cozy pivot Phase D — threats demoted to recoverable happiness dips (freeze the bite)

Phase D of the [cozy-pivot build order](todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md)
shipped (brief [2026-07-01-citadel-cozy-phaseD-threat-demotion](todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md)),
implementing the cozy contract (#4/#5/#6): threats no longer destroy/kill/sack — they
**dent local happiness** (which the Phase-B productivity floor turns into a visible
slowdown that self-recovers). The sharp path is **frozen, not deleted**.

- **Freeze mechanism = a `cozyThreats?: boolean` bootstrapSim option, default `true`**
  (sibling of `enforceTerritory`/`chargeBuildCost`), threaded into `FireSystem`/
  `DiseaseSystem`/`SiegeResolutionSystem` (`opts.cozy`). `false` reproduces today's
  destructive behavior **byte-identically** (verified line-by-line: the legacy code is
  gated, not rewritten, and rng draw-count is symmetric). The solo client already runs
  cozy by default; a future Challenge/MP mode passes `cozyThreats:false`. Persisted +
  restored via `CitadelSave` (defaults true for old saves).
- **Fire** ([fire-system.ts](../games/citadel/sim-core/src/systems/fire-system.ts)):
  smoulders (output suppressed while burning) then **EXTINGUISHES** at burn-out
  (`_extinguishBuilding`) — never `_destroyBuilding`, no popCap loss. A well in range
  speeds extinguish (extra deterministic decay). An active fire dents nearby houses'
  `mood` (`_dentNearbyMood`, radius = the well's coverage rect). **As-built:** the dent is
  a flat per-day subtraction from stored mood (fire runs `hazards`, after `needs` eases) —
  same dip-then-recover shape as a target-side dent, simpler, test-pinned.
- **Disease** ([disease-system.ts](../games/citadel/sim-core/src/systems/disease-system.ts)):
  sick villagers slow + always recover (a guaranteed integer recovery floor so an outbreak
  **always ends** in bounded time) — **never `removeOneVillager`**. Healer speeds recovery;
  a small daily happiness dip engages the floor.
- **Raids** ([siege-resolution.ts](../games/citadel/sim-core/src/systems/siege-resolution.ts)):
  a resolved raid **pilfers stockpile goods** (`applyCozyPilfer`: theft scales with raid
  strength, reduced monotonically by `1/(1+defenseRatio)`, seeded ±20% jitter, clamped to
  stock) + −8 happiness + leaves — **never `applyRaidDamage`/`keepSacked`/`gameOver`**.
  Defense investment still visibly matters (shrinks the theft).
- **Winter** ([seasons.ts](../games/citadel/sim-core/src/world/seasons.ts)):
  `grainMultiplier("winter")` `0.0 → 0.5` (unconditional — harmless in sharp mode; Phase H
  owns the broader retune). Food always trickles; winter alone no longer starves a working
  chain. Stale winter=0 comments in production/building/immigration corrected.
- **Emergent interaction noted:** with cozy default ON, the PvE `RaidSpawnSystem` pilfers
  goods from **any** player with a `keepPosition` — dormant in real solo play (solo
  town-halls don't anchor, no keep → no raids, per the Phase-G decouple), but it broke a
  PvP-army test's exact tool accounting; that test now boots `cozyThreats:false` (PvP is a
  Challenge/MP feature). Flag for whenever threat cadence/Phase G is revisited.
- **Tests:** new [cozy-threats.test.ts](../games/citadel/sim-core/src/systems/cozy-threats.test.ts)
  (fire recoverable + mood dent, disease never-kills + bounded recovery, raid pilfers-not-sacks,
  a `cozyThreats:false` regression guard that still sacks→gameOver, winter floor). Existing
  destructive-behavior tests (`phase45`/`phase4`/`army`) opted onto `cozyThreats:false`; the
  economy winter-starvation test **rewritten** to the new truth (survives winter). **Gates:
  sim-core 205/205, typecheck clean (citadel), determinism MATCH ×3** (0xc0ffee/0x1/0x2a,
  same-seed-twice byte-identical). Baseline moved by design (cozy path).
- **Process note (Sonnet 5 eval):** built via `plan-split-dispatch` with all 5 executor
  chunks on **Sonnet 5** (opus = controller/planner/verifier). Sonnet 5 did all 5 to spec
  first-try, 0 BLOCKED; two Sonnet review finders came back clean. It rewrote (not weakened)
  the falsified winter test and root-caused the PvE-pilfer cross-test bug on its own. One
  wobble: the winter chunk's *first* run missed two winter=0 test assertions that a re-run
  caught — thoroughness available but not first-try guaranteed on search-and-verify tasks,
  which is the argument for keeping the controller + hard gates.

## [2026-07-01] build | Citadel cozy pivot Phase B — happiness → productivity floor (the signal gets teeth)

Phase B of the [cozy-pivot build order](todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md)
shipped — makes the Phase A mood signal **mechanical**, implementing the downside
rule (#9): every problem is a *throttle toward a floor, never a cliff*. **Gated as a
single phase** (threat re-pointing → Phase D, decree purge + winter grain floor →
Phase H are explicitly deferred).

- **Stateful happiness drift** ([needs-happiness.ts](../games/citadel/sim-core/src/systems/needs-happiness.ts)):
  `_updateHappiness` and the per-house `mood` (Phase A) went from **stateless recompute**
  to a **stateful asymmetric ease** toward the (byte-identical) per-day target —
  `h += (target − h) × rate`, **recovery 0.45 / decay 0.30** (heals faster than it
  falls → every dip over-recovers → the floor is a property of the update rule). A
  typical ~20-pt dent recovers in ~2–3 in-game days. A deterministic last-≤1-point snap
  stops integer rounding from freezing one short of target. The mood signal now
  *breathes* instead of flickering, which is what makes the diegetic read legible.
- **Productivity floor** ([production.ts](../games/citadel/sim-core/src/systems/production.ts)):
  output × `productivityFactor(h)` = `lerp(0.6, 1.0, h/100)` — happiness 0 → 60% output,
  100 → 100%, **single tunable `PRODUCTIVITY_FLOOR = 0.6`**. Uses the **local** signal —
  the assigned worker's home-house mood (resolved via a `Map<workplaceTileKey, homeMood>`
  built once per pass), falling back to per-player happiness on a miss. **Controller fix
  during integration:** the naive `Math.floor(amount × factor)` floored a base-1 producer
  (smith → 1 tool, mine → 1 stone) to **0** below ~83 happiness — a cliff that violates
  the cozy contract and stalled the refine chain. Changed to **`Math.max(1, floor(…))`**
  so a building that would produce ≥1 always still produces ≥1 (throttle, never cliff).
  This also auto-fixed the two pre-existing tests the bug had broken (phase4 smith chain,
  phase3 rationing) — root cause was the floor-to-0, not stale assertions.
- **Determinism re-proved: MATCH ×3** (seeds `0xc0ffee` / `0x1` / `0x2a`, byte-identical
  across two runs each). **The numeric baseline moved by design** (happiness now lags;
  output now happiness-scaled) — the contract is *same seed reproduces itself*, not
  equality to old numbers. New baseline (default seed, grow, 40d): pop 5/12 Village,
  happiness steady ~50.
- **Built model-routed** (plan-split-dispatch): 2 senior (happiness drift, productivity
  floor) + 1 junior (determinism re-prove), serial. **Scoped 2-finder review** (happiness
  correctness/determinism + floor correctness/determinism) found **no defects** —
  determinism clean by static analysis, target math bit-for-bit unchanged, snap bounded
  (swept all 10,201 prior×target pairs), asymmetry not swapped, floor-vs-zero ordering
  correct (winter grain still 0, not floored up). Two cosmetic non-defects noted
  (`workHours` double-floor, a stale comment) left for Phase H, which purges that decree code.
- **Gates**: `@citadel/sim-core` 198/198, typecheck-clean.
- **Important — town is no longer spiraling but not yet cozy-calm.** Phase B stops the
  *death spiral* (floor holds, MATCH×3) but the baseline is still volatile (pop oscillates
  4–6, a disease outbreak still active at day 40). That's the correct in-between: the
  threats that destabilize it (fire/disease/raid/winter) aren't demoted until **Phase D**,
  and the economy floors land in **Phase H**. **Phase A's cozy *visual* still wants its
  in-browser eyeball after D** (a calm, fed, fire-free town). Per the user's gate, we
  **stop here for review before the next baseline-moving phase.**

## [2026-07-01] playtest | Citadel Phase A — per-house mood DATA verified live; VISUAL gated behind B/C/D

Playtested Phase A in the real WebGPU client (system Chrome, fixed seed `0x1a2b3c4d`).
**The data pipeline is confirmed correct end-to-end:** reading per-house
`{mood, lacksFaith, lacksSafety, lacksGoods}` straight off the live snapshot
(`window.__citadel.buildings()`), **served** houses (chapel-in-range) read `mood 60`
(`lacksFaith:false`) and up to `mood 80` (chapel+market+food → `lacksFaith/lacksGoods
false`), while **unserved** houses read the neutral `mood 40` / all-`lacks` true —
matching the needs-happiness math exactly. WebGPU renders; no page errors.
**The cozy *visual* (glow/dim/hearth-smoke) could NOT be cleanly eyeballed as a
contrast**, because it's gated behind unbuilt phases: fire still ignites (Phase D not
done) and pop starves to 0 within ~10–20 days (pre-cozy economy; Phase B/H not done),
so a stable content glowing district never persists long enough to frame, and the
constant-warm-v1 glow is subtle in daylight by design. This matches the build order's
own A→B→C spine and the skill's "thriving state isn't reachable pre-pivot" warning —
**re-do the Phase A visual eyeball after B/C/D land.** Also filed a **P2 tooling**
finding: the playtest driver `play.mjs` still scrapes the **DOM** HUD, which is empty
after the 2026-06-30 in-canvas-UI migration (`pop/happy/tier` log as null; road count
inflates `buildingCount`) — it should read state from `__citadel`/`currentSnapshot`
instead. Findings + acceptance in
[todos/closed/2026-07-01-citadel-phaseA-playtest-verification.md](todos/closed/2026-07-01-citadel-phaseA-playtest-verification.md).
Corpus-only entry (no code changed in this playtest).

## [2026-06-30] era | Citadel cozy pivot (design rounds 1–7 + Phases A–I) + all-GUI-in-canvas (@engine/ui) + 06-27 playtest fixes + 06-26 gameplay-depth/art + 06-19..22 iso-render foundation

Collapsed the 2026-06-19 → 2026-06-30 Citadel wave (≈75 full-prose entries). Per-brief detail lives in [todos/closed/](todos/closed/) (the `briefs/` tree was folded in on 2026-09-19) + [wiki/status.md](wiki/status.md); **git holds the trimmed prose** (`git log -p -- corpus/log.md`). Design of record for the cozy identity is [todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md](todos/closed/2026-06-28-citadel-cozy-pivot-BUILD-ORDER.md); synthesis in [wiki/citadel-overview.md](wiki/citadel-overview.md).

### The cozy pivot — design (2026-06-28, 7 grilling rounds, no code)
Resolved **what Citadel is for**: *a cozy placement puzzle you read by watching the town live* — not a pressure/survival sim, not a competitive RTS. Ten locked decisions (see the build order for the full list):
- **#1–4** cozy builder committed; two fused hearts (placement-puzzle + watch-it-live, made one act by diegetic feedback); **read town health by watching villagers/buildings** (mood/smoke/light), not a HUD; **cozy contract** — nothing you built is taken away, threats cost time/regenerating resources only.
- **#5 the one threat mechanic** — threats **dent local happiness** (radius ≈ the cure's reach); **happiness taxes productivity to a ~60–70% floor, never zero** → recovery is a property of the math (no death spiral). The per-house/villager mood signal is *simultaneously* the diegetic scoreboard AND the threat-consequence layer.
- **#7 motivation** = emergent goals + diegetic recognition, **no score, no quest list** (a visible "town quality" number was explicitly rejected as the un-cozy path).
- **#8 autonomy boundary** — the player sets **placement + economic intent**; the town autonomously handles all **behavior**. Decrees are demoted (not deleted) into **civic buildings with spatial reach** (town-hall = rations/work-hours; public-square = festivals, a **net-new building to author**). Trade is the SOLE economic-intent lever (the earlier "production choice" lever was cut — no referent in a fixed single-output chain).
- **#9 the downside rule** (generalizes #5 to the whole game) — *nothing ever fully stops; every problem is a throttle toward a ~60–70% floor, always recoverable, always shown in the world.* Winter grain floors ~×0.5 (never 0); stockpile-pressure = throttle not halt; **single-slot buildings** (a 2nd worker was a wasted mouth — the old death-spiral root), so growth = placing more buildings.
- **#10 terrain is the difficulty knob** — cluster resources into **groves/ore-veins you build toward** (not per-tile noise sprinkle), guaranteed-solvable but varied; trade is the safety valve that permits bolder terrain. Meta-finding: threats/economy/terrain all independently resolved to *"a guaranteed-safe floor + rich texture above it"* — emergent convergence = the spine is coherent.
- **#6** the sharp 2026-06-26 systems (siege variance, MP/PvP, territory/army) are **frozen not deleted** (off-spec for cozy core, re-wireable into a future Challenge mode). `territory`+`army` unregister from the cozy bootstrap.

### The cozy pivot — build (Phases A–I, shipped 2026-06-30 → 2026-07-01)
- **Phase A (keystone, 06-30)** — per-house diegetic mood/coverage signal. The sim already computed per-house `hasFaith/hasSafety/hasGoods` in `_computeNeedsFor` and **threw it away**; Phase A stops discarding it, writing `{lacksFaith,lacksSafety,lacksGoods,mood}` onto each house's `BuildingRuntimeState` + snapshot. Render expresses it diegetically: `EDG.gold` glow pool scaled by mood, mood-driven sprite-dim, mood-gated hearth-smoke wisp (`needs-happiness.ts`, `citadel-renderer.ts`, `citadel-fx.ts`). Determinism preserved (per-house write is a pure side effect; aggregate outputs byte-identical). Phases B/C/D/F/H shipped 2026-07-01 (full prose retained above for those).

### All-GUI-in-canvas — @engine/ui (2026-06-28 design round 7 → 06-30 build)
Grilled "all GUI in-game" into a first-class **cross-game engine subsystem** (not a Citadel task): build the UI layer first; the six Citadel UI panels are *consumers*; a **hidden DOM a11y mirror** is a required deliverable; new game-agnostic + render-backend-agnostic (**WebGPU + Canvas2D fallback**) **`@engine/ui`** package ([brief 17](todos/closed/17-engine-ui-framework.md)).
- **Framework** (`engine/ui/`): render seam (`RendererLike.beginUI/pushUI/endUI`), deterministic **5×7 bitmap font** (measure/layout/wrap/draw, EDG-tinted), retained-mode widgets (panel/box/label/button, later **slider/checkbox/toggle**), two-pass flex `computeLayout`, EDG32 theme, input dispatcher (hit-test/hover/focus/drag + a `consumed` intercept signal), scroll + injected-time tweens, `opacity` subtree channel, hidden-DOM a11y mirror.
- **Six Citadel consumers** all shipped: resource HUD (all-goods strip), building inspect+upgrade panel, villager-job panel (villagers tint by job; **placement ⊥ follow-cam**), resource-HUD goods, town-hall build button (+ **solo keep-anchor decouple**: `actsAsKeepAnchor()` — a town-hall is civic-only in solo so raids never start), **build-cost economy** (`BUILD_COST` per type + debit, opt-in `chargeBuildCost`/`startingStock` bootstrap flag so headless/tests stay free & determinism-baseline-identical; solo grants 40 wood).
- **DOM-overlay removal COMPLETE** (all 5 surfaces): event toasts, build bar (emoji→text labels — see the still-open [authored-typography todo](todos/closed/2026-06-30-engine-ui-authored-typography-and-icons.md)), occupancy badges (world-anchored via `tileToCanvasCss`), minimap (raw-quad draw), settings modal (fully modal). No DOM UI overlays remain over the Citadel world.

### 2026-06-27 playtest fixes (first live real-GPU passes)
- **Cold-start P0** — a solo game could never leave pop 0: the ~6-day founding window measured from sim day 0 had already closed during the ~15-day page/WebGPU boot. Fixed by anchoring the window **per-player to the first observed day they have a connected unstaffed production building** (`immigration.ts`); tick-0 builds anchor to baseline → headless/replay founding timing unchanged.
- **Fire P2** — density-driven ignition could burn a starter cluster before the player had agency. Added a per-player **founding grace** (`floor(daysPerYear/4)+2` days, temporal not population-gated); spread is unaffected (`fire-system.ts`).
- **Entity movement** — render-only `EntityInterpolator` (lerps prev↔cur snapshot tile at a render `alpha`; teleports/pause SNAP) + a springy walk-gait; units glide instead of tile-snapping. Zero sim impact.
- **Road-builder feedback** — disconnected-building marker (pulsing gold pip — the headline gap: `connected` was in every snapshot but never shown), drag-length readout, red/green legality tint. Then **freehand roads** (`extendTrail` follows the actual mouse path, gap-fills fast drags; **supersedes** the endpoint-A* `routeRoadPath`).
- **Villager↔population parity** — root cause: siege-resolution decremented `p.population` after a sacking **without despawning entities** → phantom villagers. Extracted one `removeOneVillager(state,p)` and routed all three loss paths (starvation/disease/raid) through it; per-tick invariant test (`ownedVillagers == population`).
- **Villagers-on-road-only-when-moving** + per-building **occupancy badges** (headcount chips over occupied buildings; `Σ occupancy + travelling == population` invariant). Well coverage became an **8×6 rectangle** (`SERVICE_RECTS`/`coversRect`, single source of truth).

### 2026-06-26 gameplay-depth + iso-art grounding
- **Gameplay depth** (the "sharp" systems later frozen by #6): **siege variance** (`resolveSiege` consumes its seeded fork into probability bands — also fixes the citadel-38 P3#14 dead-fork trap; per-raider `morale`), **raid counterplay** (scout warning, garrison interceptors −25%), **threat consequence** (drives raid cadence, decree gating, defense pressure), **interlocks** (raids can ignite wood; disease weakens conscription; burning suppresses neighbours), **decree counterplay** (one-shot festival + stacking penalty — *silent auto-expiry was tried and dropped*), **trader dynamic pricing** (offers from your surplus→scarcity gap). All deterministic via `state.rng.fork`; reproducible across seeds×scenarios (baseline moved **by design** — the contract is same-seed reproducibility, not equality to old numbers).
- **citadel-38 audit** — P0 MP server-authority (owner-guard demolish/upgrade; drop client-forged `setActivePlayer`; host-only pause/speed), P1#5 villager owner-filter, P2 tier-count excludes wall/gate + direction-aware messages + `SAFETY_PROVIDERS` + `isKeep`-based `keepPresent`, P3 cleanups.
- **Iso-art grounding pass** (SLYNYRD Pixelblog 41/54, PixelParmesan) applied in **shared primitives** so all 20 buildings benefit: **contact shadow** (`isoContactShadow` from `begin()`, footprint diamond pushed SE in `i` ink — the single biggest legibility lift), **AO seams** (wall-top eave band + near-corner mid-shade), **roof value separation** (`roofDark` `#`→`i`, never pure black). Extended to **units** (`footShadow` + 3-value body ramp so multiply-tinted figures read as volume) and **terrain** (`elevationFill` bands the base diamond by elevation → rolling land). The three 2026-06-19 sprite todos closed (2 superseded by the iso library, entity-legibility built: raider strength tiers + villager heading lean).

### 2026-06-19 → 2026-06-22 — the true-isometric render foundation
- **True-iso epic** (`render/iso.ts` = single source of truth): 2:1 dimetric `tileToIso` + the placement-critical inverse `isoToTile` (round-trip tested for all 9216 tiles) + `isoFootprintBox`/`isoSpriteDims`/`isoDepth`. Terrain bakes as **diamonds**; roads/walls/ghost draw via an `fx/diamond` frame; sprites re-authored true-iso (diamond base + two shaded wall faces + hip roof) at 32-based res. Sim/determinism/EDG32 untouched.
- **Per-building FORMS**: replaced the one-box-differing-by-colour set with distinct silhouettes — `cottage`/`postMill`/`openField`/`marketStalls`/`church`/`warehouse`/`fort`/`boxBuilding`, one iconic feature per type; **animated 8-frame mill** (`bld/mill@0..7` + `millFrameAt(clockMs)`, render-only). Authored at 4× briefly, then **reverted to 32-based** (`ISO_ART_SCALE=1`, 32 judged dense enough — this retired brief 94's upscale premise). Reference restyle (terracotta tile roofs + half-timber + ashlar coursing, EDG32 evocation of the user's packs → [brief 96](todos/closed/96-citadel-building-art-style-reference.md)); mill + well rebuilt (were the two weak forms); night light-pool fixed (soft `fx/diamond` ground pool below buildings, not an orange box over them).
- **Bridges**: a road dragged onto Water auto-converts to a non-overlapping `bridge` building (joins `roadGrid`, keeps the tile walkable).
- **playtest-citadel skill** added (`.claude/skills/`, Playwright + system Chrome WebGPU). Growth-deadlock root cause (P0): production is **per-building gated on `workerCount>0`** (2nd worker = wasted mouth) AND pure services were staffed **before the bread chain** → fixed with goods-before-services assignment + per-unstaffed-building founding + buffer-based immigration; `grow` now holds pop 10–11/12 through a full year. Coverage overlay + placement ring shipped (OpenTTD brief 1/3); minimap redrawn in iso world-px (viewport reads as a rectangle).

### Load-bearing facts from the 06-19..30 wave (do not re-derive)
- **Sprites anchor by CENTRE.** The engine sprite-batch draws `pos ± 0.5·size` (both backends); every Citadel iso helper returns a **top-left** rect. The up-left-offset/float bug = add half-extents at the two rect→sprite choke points (`quadToSprite`, `isoFlatSprite`) only — the pure iso math stays top-left. Sprite height must be `roofH + wallH + diaH/2` (the ground diamond centres on `yBotMid`, so only its lower half sits below the walls).
- **Citadel tiles bake FLAT.** A geometric elevation *lift* desynced roads/bridges/pick (all live at elevation 0) from lifted ground; terrain is baked flat and the elevation field only *tints* the dither (light highs / dark valleys). The pick can't cheaply account for per-tile height.
- **Real-GPU only.** WebGPU renders on this native-Windows dev box via **Playwright + system Chrome** (`channel:"chrome"`, `--enable-unsafe-webgpu`); the **Playwright-bundled Chromium cannot create a WebGPU device here** (`dxil.dll` error 87 — missing DXC DLLs). The "true-iso flat-box anomaly" (market/storehouse/bakery flat) was a **host-specific driver artifact — does not reproduce on real GPU**; sprite data proved byte-identical to a working house. WebGPU can't render **headless** at all — visual checks need the live client.
- **Determinism discipline.** Solo ownership-guards / gated-bootstrap-flags are no-ops by construction → byte-identical without a re-proof; where a mechanic genuinely moves numbers, the contract is **same-seed reproducibility re-proven across seeds×scenarios**, not equality to the old baseline. `EXPORT=json` byte-diff is the proof for behaviour-preserving refactors.
- **Playtest driver caveats.** Place buildings → verify against the snapshot → retry → *then* lay roads (a road carpet sent in the same burst claims tiles before buildings resolve). Vite HMR full-reloads the Worker sim to day 1 on any watched-file change mid-run (the driver re-bootstraps). Post-06-30 the driver's **DOM HUD scrape reads null** (UI moved in-canvas) — read state from `window.__citadel`/`currentSnapshot` instead.

## [2026-06-12] era | World-expansion + décor + animation + improvement-backlog wave

Shipped across 2026-06-12; per-brief detail in [todos/closed/](todos/closed/) + [wiki/status.md](wiki/status.md). Individual entries trimmed — git holds the prose.

- **Land foundations + consumers (world/render todo group COMPLETE):** grew the world **160→240** (uniform position-only `SCALE=1.5`: island `bounds` via `scaleB` keep size, gaps open ×1.5; on-island content locked to its island via `scaleAroundNearestIsland` so nothing drifts to ocean; coral derives from live isle bounds; one hand-tune: shrine +2x to keep the village↔shrine bridge; `DEFAULT_ZOOM` 2→3). The todo's "only one stray literal" estimate was wrong — the real blast radius was dozens of hardcoded 160-coords. Then: `RegionDef.theme` enum + `interior-decor.ts` `computeInteriorDecor` (per-theme blue-noise scatter inside themed regions, baked layer 2, forbidden-set from world queries dodges functional tiles + bridge mouths, deterministic per `WORLD_GEN_SEED`, **never read by sim**); bigger neutral islands (heritage/mushroom/ice/volcano/casino 8×8→12×12); 21 per-farm `ranch-N` islands hosting relocated livestock pens (tend now gated on being at the ranch → real daily AI traffic); casino open-air (building removed, dressed with 5 new gaming sprites as island-locked baked props) — which surfaced + fixed a grow regression (baked `BIG_STRUCTURES` forge/carpenter/weather/volcano had stale 160-coords baking in ocean post-grow; now island-locked, geometry.test guards it); 4-way `seasonalTreeFrame` (blossom/green/autumn/bare over tree/bush/fruit-tree/big-tree, instant swap) + new `big-tree` landmark island, and a latent fix (mature orchards rendered as saplings — nothing swapped the frame on maturity).
- **Improvement backlog (filed + shipped same day, one worktree branch per brief, Sonnet executors, merged individually, tests green each merge):** engine 10–16 + game 86–88. Detail in [wiki/status.md](wiki/status.md). Load-bearing facts kept below.
- **Animation (briefs 85 + 89, both later closed superseded):** reintroduced `@engine/core/animation` (`AnimationClip`/`Animator`, recovered from the deleted `0919cbc`) **with real consumers** (the ~7 inline wall-clock cyclers + a render-side action swing so working farmers/Pip move) — the brief-04 ghost rotted because nothing consumed it. Tier-A juice (engine easing module, **frame events on `AnimationClip`** — the architectural unlock, footstep dust, asymmetric idle bob, action scale-pop). Tier-B (`enumerateFarmerFrames` existence-guard test closing the silent-missing-frame gap; formalized facing vocabulary; deliberately NOT a stateful transition-FSM — the renderer is stateless per-frame, so a state→clip resolver is the right shape). Brief 89: detailed 24×24 locomotion (pipeline unified through one `generateFarmer()` loop; actions stayed 16px) + a render-side carried-tool overlay (Pip holds the selected hotbar tool, pixel-safe: per-facing sprites + `flipX`, no rotation, hand-anchor translation).

### Load-bearing facts from the 06-12 wave (do not re-derive)

- **Engine 10 — WASM pathfinder allocator fault:** the TS wrapper freed `gridPtr` before `outPtr`, but the AS **stub bump allocator only reclaims the most-recent allocation**, so ~25.6 KB leaked per `findPath` → heap exhausted at ~655 calls → `unreachable`. Fix = two-line free-order swap + an 800-call churn regression test (red pre-fix). The leak never bit short runs (3-day output byte-identical to pre-fix main; **fast diff MATCH ×6**, seeds 0xc0ffee/1/42 × ticks 20/1200, WASM pathfinder).
- **Engine 11 — WGSL validation:** `wgsl_reflect` 1.4.0 parse-validates every `*.wgsl` in tests (throw-fixtures prove it bites); the reserved-keyword regex is **kept** — the parser does NOT catch that class (the original black-screen incident). Quirk: the package `main` is CJS; a vitest `resolve.alias` redirects to its ESM entry. **Lesson: green tsc+vitest does NOT mean a shader compiles** — diagnose render-blackouts via the browser console (`CreateShaderModule` errors).
- **WebGPU 5-bug review (load-bearing render rules):** (1) **one `writeBuffer` per buffer per frame, always before encoding draws that read it** — `SpriteBatch` clobbered a shared GPU buffer per atlas group; the queue-timeline last-write-wins corrupted nearly all dynamic sprites. Fixed with a frame-packing protocol (`begin()→add()×→upload() once→drawRange()` with `firstInstance`). (2) WGSL `struct{vec3,f32}` packs the f32 at byte offset 12 (vec3 tail padding), not 16 → weather read 0 → invisible. (3) Canvas2D `pattern.setTransform(translate(+scroll))` shows texel `p−scroll`; the shader sampled `p+scroll` → water scrolled backwards. (4) shadows drawn on the 2D overlay sit above the GPU canvas → farmers' shadows darkened the farmers; moved to an in-pass instanced SDF ellipse batch (premultiplied source-over of black at alpha a ≡ canvas `multiply`). (5) Canvas2D drops the `tintRgba` alpha byte (`tint >>> 8`); GPU multiplied it in → tints rendered at the wrong alpha; GPU now drops it too.
- **Worktree-swarm lessons:** (a) symlinking the repo `node_modules` into a worktree breaks if the agent runs `npm install` (clobbers the symlink with a real dir); (b) `packages/wasm-modules/dist` is gitignored — symlink/copy it in; (c) in a worktree, farm-valley's `@engine/core` resolves through symlinked node_modules to MAIN's engine source — new cross-package engine APIs need a local structural type-guard; true integration is only proven by the post-merge test run on main; (d) run merges from the main repo cwd, never inside the worktree.
- **Brief 84 — FPS regression was a measurement artifact, NOT the game:** a user real-GPU `?profile` export (ANGLE / AMD Radeon) showed 99 fps / 5 ms JS; the old "15–30 fps" was headless-SwiftShader (CPU raster). **Lesson: never diagnose a raster/GPU regression from a headless SwiftShader profile.** Shipped a `?profile` export button + `window.__exportProfile()` + a WebGL GPU-identity probe (reusable). No GPU-overdraw work needed.

## [2026-07-22] ui | Farm right-column + inspect-card polish, dpr anchor fix, @engine/ui custom-draw node

Farm client HUD polish pass (inline, browser-verified via Playwright at dpr=1) plus the first slice of the engine-ui backlog. Durable bits:

- **Right-column row jitter (root cause).** The scroll-mirror `visibleRows` box in `observer-panel`/`slate-billboard`/`event-feed` inherited the theme's 6px padding, so `computeLayout` placed rows at `+6` on a changed frame while the manual `syncVisibleRows` translate placed them at `+0` on an unchanged frame — rows bounced ±6px as `refresh()` flipped changed/unchanged. Fix: `padding: 0` on `visibleRows` (both positioning paths must agree). event-feed also had a `visibleRows.layout = {…}` reassignment dropping `align`/`gap` — folded into one layout object.
- **World→screen `dpr` bug (load-bearing).** `worldToCanvasCss`/`screenToWorld` (+ camera drag, juice) multiplied the world↔CSS scale by `Math.min(devicePixelRatio,2)`. The renderer draws into a `clientWidth*dpr` backing store and the browser scales it back down by dpr, so a sprite's CSS position is `(w−left)/(worldUnitsX/clientWidth)` — **dpr cancels**. The stray `*dpr` shifted every world-anchored panel toward top-left by `1/dpr` (invisible at dpr=1; the "inspect card off-centre" report on a hi-DPI Windows display). Removed it from the whole family. Lesson: UISurface/computeLayout/mouse events are all CSS px; never reintroduce dpr into world↔screen.
- **Inspect card** now scales with zoom (`k = clamp(0.85·zoom/DEFAULT_ZOOM, 0.6, 1.2)`), anchors its head-gap in world units (hugs the sprite at every zoom), and only renders within 5% of `MAX_ZOOM`.
- **Right column merged behind one master "Panels" tab** (`PanelPrefs` key `"column"`, default collapsed) enclosing the three sub-sections in a single background `panel()` with flush (`gap:0`) tabs; sub-sections keep their own independent collapse.
- **engine-ui backlog item 1 (foundation + overlay + 4 consumers).** New `custom` node kind — the custom-draw escape hatch (draws during `renderTree` in tree order under inherited alpha; pass-through hit-test; inert a11y). Added `LayoutProps.overlay` — an out-of-flow child that fills the parent's inner box without consuming a slot/gap or shifting siblings — so an on-top overlay folds into a panel's tree instead of a post-`renderTree` pass. Folded in: `wealth-graph` (standalone node), `slate-billboard` (crop icons + bar fills), `hotbar` (icons + selected border + drag ghost), `inventory` (icons + border + ghost); their `drawIcons`/`drawGhost` methods + the host draw passes are gone. Left as-is on purpose: `minimap` (interactive click-to-recenter — a pass-through node would break it) and `pip-farm-marker` (world-space overlay — a fold is ceremony). Backlog item 3 done (villager-panel width 200→288 for the scale-2 job headline). See [todos/closed/2026-07-22-engine-ui-improvements.md](todos/closed/2026-07-22-engine-ui-improvements.md).

## [2026-06-11] era | Render-polish + pseudo-3D + brief-66→79 wave + wiki audit

Shipped 2026-06-11 (Opus-plan / Sonnet-execute, committed per-brief); per-brief one-liners in [wiki/status.md](wiki/status.md). Individual entries trimmed — git holds the prose. Highlights + durable lessons:

- **Briefs 66–79:** 66 tab-resync, 67 pixel-snap + camera smoothing (`expSmooth`/`pixelSnap`, bake byte-identical), 68 seeded ambient life, 69 named scheduler stages + same-stage bus audit (flattened order byte-identical), 70 startgold +30 (baseline moved), 71 per-asset atlas recipes + hash-cached per-sheet builds, 72 `RunRegistry` shared-run lobby (one `SimHost` per run-key, encode-once fan-out, owner-only control, late-join replay; determinism untouched), 73 travel-reachability guards (root cause: gather tiles pointed at OCEAN in the radial world; baseline moved), 74 weather-station island, 75 principled [economy.md](wiki/economy.md) model (1 AP = one basic-labour action; crop g/AP spread compressed 2.64×→1.59×; baseline moved by design), 76 loading screen, 77 3D buildings + per-farm cottages (premise correction: all 21 farms already had homes; 77 replaced them), 78 Pip-movement **not reproducible** (root cause: duplicate dev processes — a stale second socket attaches as spectator and input is swallowed), 79 click-to-target + action cursor.
- **Pseudo-3D arc (brief 81 + follow-ups):** engine `z` axis (dormant foundation — `screenY = y − z`, y-sort key stays ground `y`, nothing sets z yet); persistent camera-tracked `RainField` (root cause of "rain resets when walking" was a no-persistent-volume bug, not coordinates); rain splashes; x-ray occlusion pass (player-only); buildings moved to layer-50 dynamic occluders; inventory system (E opens, unified item grid, sim-authoritative layout via swap-slots); forageable berry-bushes + tree-chop seed bonus (forked rng, baseline moved).
- **Wiki audit (lint+compress):** fixed world-dimension drift (88×80 → 160×160 everywhere current); found the latent AI-fishing bug (`FISHING_CAST_TILES` pointed off-isle pre-reorg → AI fishing silently dead; fixed in brief 80 by deriving cast tiles from live isle bounds); re-pointed stale `todo/`→`done/` links; compressed open-questions 66→29 lines + rewrote status.md as a current-state snapshot.
- **⚠️ Incident (worktree lesson origin):** a brief-74 subagent ran `git reset --hard`, wiping uncommitted 66/67/68 edits (recovered). Lessons → **forbid destructive git in subagent prompts, commit per-brief, verify exit status directly.**
- **Maintenance:** stripped provenance/changelog/restating comments across ~450 TS files (kept only invariants/ordering/determinism/formula notes); extracted the scheduler-ordering rationale into [wiki/system-ordering.md](wiki/system-ordering.md) (now authoritative). Durable facts surfaced: WasmHeap view-after-grow invalidation; sprite queue trimmed to `queueLen` before sort; bilinear smoothing guard at zoom < 1; `permessage-deflate threshold:1024` ~70–80% wire reduction; pool slots must assign all optional fields on reuse; festival anchors (spring d13/summer d38/autumn d63/winter d88 at SEASON_LENGTH=25).

## Archive — 2026-05-26 → 2026-06-10 (older entries trimmed 2026-06-11)

Trimmed to keep this log minimal. **Full entry text is in git history** (`git log -p -- corpus/log.md`); every brief's detail lives in [todos/closed/](todos/closed/) and durable synthesis in [wiki/](wiki/). Era summary:

- **05-26 → 05-29 — Foundations.** Wiki adoption; engine briefs 02–08 (input, tests, spatial+anim, pathfinder-into-movement, determinism harness, baked tile layer, WASM expansion); game briefs through ~23 (personalities, weather/crops, market/shop/auctions, observer + spectator UI, regions+travel, seasons, mid-game shock).
- **06-03 → 06-04 — Long-day redesign + archipelago birth.** Briefs 24–35: complete auctions, day/night + seasonal grading, long days (ticksPerDay 1200) + AP rework + irrigation, rendering overhaul + world expansion, player activity. World rebuilt as an 88×80 island-per-zone archipelago; EDG32 enforced project-wide; Pip + interaction systems; fishing isles + bubbles.
- **06-05 → 06-06 — Spectator/story + gameplay-depth waves.** Briefs 36–48: end-of-run recap, rivalries/relationship matrix, drama scoring, wealth graph, thought bubbles; crop roster + quality (the spine), livestock + orchards, greenhouse + skills, working NPCs + tavern, festivals, harbor + contracts, atlas split (47), boats + coral fishing (48). Engine brief 09 perf pass; monolith→module-dir refactor; mining `Math.random` determinism fix.
- **06-08 → 06-09 — 21 farmers + organic procgen + more islands + radial reorg.** Service NPCs lightly deliberate; scaled to 21 farmers; brief 49 organic procgen (fBm + domain-warp, clustered features, open-water props; Simplex deferred); briefs 50–54 islands (shrine, heritage, waterfall, camping; 53 superseded); spectator-UX audit P1a–d; **the 160×160 radial map reorg.**
- **06-10 — Client/server split + polish + perf re-measure.** Briefs 55–58 (extract `@farm/sim-core` → Node WS server → renderer-as-WS-client → deploy); brief 59 peer-interaction fix (price-bug + `OFFER_CROP`); briefs 60–65 render-polish wave; brief 70 +30 startgold; brief 71 per-asset atlas recipes + cached builds; edge depth-sorting; perf re-measure; brief 09 closed; the FPS-regression triage that became performance.md Tier 0.
- **06-22 — Citadel HUD declutter.** Bottom bars were eating laptop vertical space and the HUD reflowed (canvas-shift) whenever an event appeared. Fixes: events → transient top-center toasts (`ui/toast.ts`, out-of-flow overlay); new top-right minimap drawn in tile-space with click-to-recenter (`ui/minimap.ts`); condensed icon-only build bar + `nowrap` HUD row; trader panel floated out of the HUD flex row. See [citadel-overview.md](wiki/citadel-overview.md) "HUD & overlays".

## [2026-09-06] change | The docs moved to `/game-engine/docs`, and gained an archify diagram

**The URL changed; nothing on disk did.** The estate adopted a `/<project>/docs`
convention, so these docs moved from `/game-engine-docs` to `/game-engine/docs`.
A clean cut — the old prefix is gone, not redirected. The served directory
(`/var/www/game-engine-docs`) is what the convention produces anyway.

This is one of only two docs sites in the estate with **no app route above it**
(the other being just-a-bot, which binds no port at all). The engine is a
library, and Farm Valley, Citadel and Hollow each route separately — so
`/game-engine/docs` is the only block under that prefix, and it names the thing
being documented rather than a deployment that does not exist. It is also one of
the two entries the estate's catch-all 404 still offers, since the hint now drops
any route nested under another.

**One archify diagram added** — the four-layer rule and the seam that enforces
it. It is drawn so the *absent* arrows are the point: nothing goes upward.
Engine never imports game, sim-core never imports the renderer, and a test
enforces both. The Farm transport is on it too, since "the sim runs in a Node
process and speaks WebSocket frames, and the in-browser Worker is gone" is the
detail most likely to be out of date in a reader's head.

Sources are typed JSON in `docs/diagrams/`, compiled and validated before they
ship; the artifact is committed because archify is a per-machine agent skill
rather than an npm dependency. Docs build clean: 26 pages.

## [2026-10-18] todo | Spec filed: the docs site moves from Starlight to Docusaurus

The owner's call (2026-10-18), one spec in every repo with a docs site. [The spec](todos/closed/2026-10-18-docs-site-on-docusaurus.md) ports the splash landing, LayerStack and the Starlight cards, badges and steps to React, keeps the sync's `DENY` cut and the URLs, and fixes one stale anchor into `citadel-decisions.md`. The deploy waits on vps-deploy brief 11.

## [2026-10-23] todo | Docs-site spec refreshed

The owner asked for a Docusaurus spec for this repo. [The 2026-10-18 spec](todos/closed/2026-10-18-docs-site-on-docusaurus.md) already covers it and still matches the site, so it was refreshed rather than duplicated: it now names the skill at v0.31.1, keeps the route baseline under `corpus/verify/` rather than `/tmp`, and says what changes in vps-deploy once it lands. game-engine is the last docs site on Starlight.

## [2026-10-27] todo | Three research specs filed: immediate mode, tiled textures, a portal

The owner asked for three research specs, to be grilled when work starts.
[MateQuest immediate mode](todos/closed/2026-10-27-mathquest-immediate-mode-research.md) names the two
readings: an immediate-mode UI in place of `@engine/ui`'s retained tree, or a sim with no loop,
which audit-03 already delivered apart from the Worker itself.
[Tiled textures](todos/closed/2026-10-27-tiled-textures-for-large-assets-research.md) starts from the
single static-layer texture (Farm's is 3840 px, under the 4096 most devices allow) and Citadel's
re-baking window, and compares a fixed grid of textures; the pieces need a name, since "chunk" and
"tile" are taken. [A games portal](todos/closed/2026-10-27-game-portal-research.md) researches a
Miniclip-style card grid that plays each deployed game in place; MateQuest has no deploy stack yet.
The index's "queue is empty" line was stale and now lists what is open.

## [2026-10-28] grill | The three research specs grilled

The owner settled each spec's opening questions.
[MateQuest immediate mode](todos/closed/2026-10-27-mathquest-immediate-mode-research.md): reading A, the
screens as an immediate-mode UI; the worker question (B) is not asked for.
[Tiled textures](todos/closed/2026-10-27-tiled-textures-for-large-assets-research.md): all three readings
(bigger worlds, large hand-drawn images, and Tiled the map editor, now steps 5 and 6); desktop is the
target and phones degrade; the pieces are **patches**, added to the glossary.
[A games portal](todos/closed/2026-10-27-game-portal-research.md): a `portal/` workspace served at `/games`,
each game in a frame inside the portal with its own path as the fallback, and all four games, so
MateQuest gets a deploy stack.

## [2026-10-28] decision | npm 11.19.1 is canonical; no budgets for the heavy Hollow tests

The owner answered the two questions the paused run left. The latest npm is the
canonical one: `packageManager` moves from `npm@11.4.2` to `npm@11.19.1`, the
version that already writes `package-lock.json` cleanly, so the lockfile stays as
it is (`docs/getting-started.md` follows). And the two Hollow sim-core tests that
cross vitest's 5 s default under load (`mortality-emergence`, `scarcity`) get no
declared budgets: computation-heavy tests are skipped on agent brief runs instead.

## [2026-10-28] decision | The immediate-mode prototype moves into @engine/ui

The owner did not approve deleting MateQuest's immediate-mode prototype. It moves into
`@engine/ui` as an optional feature; MateQuest keeps its retained UI. The follow-up spec
`2026-10-28-mathquest-retire-imgui-prototype.md` carries the note and needs its steps rewritten.

## [2026-10-31] maintenance | README and images checked; still current

A README refresh pass with the readme-docs standard. The README already met it. Since the images were taken on 2026-10-09 the only game and engine changes are a MateQuest prototype behind `?imgui`, a static-layer research prototype behind `staticPatchSize`, and two Citadel keyboard fixes, none of which changes a default screen; MateQuest's map today matched the GIF's first frame. Checked: `npm install` with Node 24 and npm 11.19.1, the README's `CHECK_DETERMINISM=1 MAX_DAYS=5 TICKS_PER_DAY=20 npm run sim` printed the same three lines, and `npm run mathquest` answered on port 5176. No image retaken, no README change.

## [2026-11-03] grill | The four open follow-ups grilled before building

The owner settled what the open specs left to decide. Patches: approved, with the
pre-cut painted image built now and Farm's map left at 240×240 (the twice-as-wide check uses a
world that exists only in tests). The Citadel boot fix folds into moving Citadel onto patches, with no stopgap
([decisions.md](wiki/decisions.md) → Renderer). MateQuest: the immediate layer moves into
`@engine/ui` and the `?imgui` combat screen is deleted, `?profile` stays
([decisions.md](wiki/decisions.md) → *UI — retained by default*). The portal: built, not researched further. A
game that isn't marked as playable on phones shows a warning page when the screen is under 1280×640. The
portal uses pixel style on EDG32, and the card art is composed from each game's sprites (Hollow's comes from a posed 3D
render). This run adds the portal and MateQuest stacks to vps-deploy. *Portal* and *card art* are added to the
glossary. Each answer is a note at the top of its spec.

## [2026-11-03] close | The static layer on patches, and the upside-down static layer fixed

[The engine spec](todos/closed/2026-10-28-engine-patched-static-layer.md) is built:
- A static layer past 4096 px or the device's limit is drawn as patches (2048 px), each baked from its own
  world rect when the view first touches it, one baked ahead per frame and the far ones freed.
- Painted images arrive pre-cut by the new `@tool/image-patches`.
- `createRenderer`'s `textureLimit` makes the renderer behave as a smaller device, and Farm reads it
  from `?textureLimit=` in dev.
- The 4096 px ceiling is new: without it a desktop holds a 7680 px world as one 225 MB texture.

Walking the patches in a browser showed an older bug. Every baked static layer had been drawn upside down
since the WebGL2 port, because canvas uploads set `UNPACK_FLIP_Y_WEBGL`. The flag flips canvases and is
ignored for ImageBitmaps (the atlases), so the terrain was mirrored under correct sprites. It shows
in the README's Farm image (2026-10-09), with houses in water. The flag is now off for every upload. Farm
was checked right way up, at its own limit and on 2048 px patches. Both calls are in [decisions.md](wiki/decisions.md),
and the record is [asset-pipeline.md](wiki/asset-pipeline.md) → *Patches as built*. Filed:
retake the README images (brief 01 since 2026-11-03).

## [2026-11-03] close | Citadel's terrain on patches; the re-baking window removed

[Citadel's terrain onto patches](todos/closed/2026-10-28-citadel-window-onto-patches.md) is built, and with it
[the boot bake over 4096](todos/closed/2026-10-28-citadel-boot-bake-over-4096.md). The terrain bakes once. At
192×192 the 6144 px iso world is 3×2 patches of 2048 px, and each patch paints only the diamonds that reach
it, in the whole-world order. The window controller and its `IncrementalQueue` (briefs 21/22) are deleted,
and `terrain-bake.test.ts` replaces their tests. At `?textureLimit=4096` (dev) Citadel boots, pans inside live
patches without baking, frees and re-bakes at the far corners, and shows no seam.

Found on the way: the client renders its own 192×192 terrain even under `?mp`, so the server's 256×256
world is never drawn. Online play is deprecated (Citadel decision #21), so nothing was changed. The
256×256 case is covered by the unit check only.

## [2026-11-03] close | The immediate-mode layer is in @engine/ui; MateQuest's ?imgui is gone

[The move spec](todos/closed/2026-10-28-mathquest-retire-imgui-prototype.md) is built, as the owner
decided on 2026-10-28 and 2026-11-03. `createImmediateUi` is now part of `@engine/ui`, with key eviction
(`evictAfter`, default 60 frames) and nine tests on a sample screen. It ships in the packed package
(pack-smoke passed). MateQuest keeps its retained combat screen. Its immediate copy, the `ui/imgui/`
folder and `?imgui` are deleted, and `?profile` stays. The `combat-screen.ts` helpers that only the
prototype used are private again. [engine-ui.md](wiki/engine-ui.md) has an *Immediate mode* section,
and [mathquest-ui.md](wiki/mathquest-ui.md) says where the layer went.

## [2026-11-03] close | The games portal at /games

[The portal spec](todos/closed/2026-11-03-games-portal.md) is built, in four steps:
1. The `portal/` workspace: a grid of four cards, a play page per game framing its own path with Fullscreen,
   and the owner's warning page under 1280×640. It uses EDG32 with UNSCII headings, imports no game,
   and is scanned by the guards.
2. The frame check from one origin (`serve-all.mjs`): all four games play in their frames, Farm's
   socket goes through the proxy, and the phone viewport shows the warning page.
3. vps-deploy's `mathquest` and `games-portal` stacks.
4. The card art: a DEV-only `?card` scene per game, captured and mapped onto its palette by
   `npm run cards`.

MateQuest's battle backdrop is now `drawBattle`, which `drawScene` calls unchanged.

Hollow framed ran 50 ms per frame against 33 ms direct, on SwiftShader under load. It stays framed
until the owner measures it on a real GPU. [routing.md](routing.md) now lists the portal as the second
HTML/CSS surface. Record: [portal.md](wiki/portal.md).

## [2026-11-03] todo | Brief 01, and briefs/ is the work queue again

brief-board reads each project's `corpus/briefs/`, so this corpus has one again: `briefs/todo/`,
`done/` and `superseded/`, numbered from 01. The todo to retake the README's Farm and Citadel images
after the upside-down fix is now
[briefs/todo/01-retake-readme-images-after-the-flip-fix.md](briefs/done/01-retake-readme-images-after-the-flip-fix.md),
promoted in an estate-wide grill with the owner; the todo is deleted. [CLAUDE.md](CLAUDE.md) and
[index.md](index.md) say where new specs go; `todos/closed/` stays the archive of everything before.

## [2026-11-04] todo | Brief 02: the Farm Valley server runs built JavaScript, started by node

From the owner's memory review of the VPS (vps-deploy's `memory-on-the-box` research): the
farm-valley-sim container starts through two `npm` processes and tsx. The owner decided the apps on
the box run built JavaScript and start with `node` directly.

## [2026-11-04] close | Brief 02: the Farm Valley server runs built JavaScript, started by node

[Brief 02](briefs/done/02-the-farm-server-runs-built-javascript.md) is built. `npm run build -w
@farm/server` bundles the server, the workspace packages it imports and `ws` into one ES module with
Vite (`vite.build.config.ts`). It uses Vite rather than `tsc` because the packages export raw `.ts`
with extensionless imports. The image's new `build` stage runs it, and the `prod` stage is
`node:24-alpine` with the bundle and the wasm, started by `CMD ["node",
"games/farm/server/dist/index.mjs"]`. Locally, idle memory fell from 188 to 27 MiB, the process tree
from five processes to one `node`, and the image from 720 to 171 MB. The built server's snapshot
stream was byte-identical to the tsx container's for the same seed. The revisit is recorded in the
Dockerfile header, [`infrastructure/README.md`](../infrastructure/README.md),
[decisions.md](wiki/decisions.md) (Prod hosting), [status.md](wiki/status.md) and
[architecture.md](wiki/architecture.md). Dev stays on tsx. vps-deploy needs no change; the deploy
is the owner's step.

## [2026-11-07] close | Brief 01: the README's Farm and Citadel images retaken after the flip fix

[Brief 01](briefs/done/01-retake-readme-images-after-the-flip-fix.md) is done, at the owner's
request. `four-games.webp` and `farm-farmers-panel.webp` come from a local production build of
`main` served with `serve-all`: Farm's houses stand on land and its bridges join banks, and
Citadel's terrain agrees with its minimap. All four grid tiles were retaken from that build.
`docs/images/shots.md` dates the two rows 2026-11-07 and records the local build, Farm's capture
tick and Citadel's layout in tiles. Found, not changed: the first day now reads "Day 0", where the
2026-10-09 capture read "Day 1", so the README's alt text "midday on day 1" fits the old label.
Commit `8d555bf`.

## [2026-11-09] remove | Hollow's prebuilt ImbatranimOS copy is gone

ImbatranimOS retired its prebuilt, sandboxed install-from-URL path (its brief 82): a version 1
`imbatranim.json` is now refused at the check. `games/hollow/os-app/` was the only such manifest in
the owner's repos and a second way in beside the catalog, which builds Hollow natively from
`npm run build:os -w @hollow/client` at a pinned commit. Deleted: `games/hollow/os-app/` (the
manifest, its README and the committed `dist/`), `scripts/sync-os-app.mjs`, the `build:os-app`
script and the `.gitignore` exception for that `dist/`. [status.md](wiki/status.md),
[hollow-overview.md](wiki/hollow-overview.md), `docs/games.md` and `docs/getting-started.md` no
longer point at it. `build:os` is unchanged.

## [2026-11-11] close | Brief 03: the house style and the quality harness

[Brief 03](briefs/done/03-the-house-style-harness.md) is done, and `npm run check` exits 0. The house-style
1.1.0 copy is vendored; Prettier runs at 120 columns in one reformat commit (954 files, none differs under
the esbuild comparison, and the sims' `EXPORT=json` hashes and the Citadel and Hollow output are unchanged
through every step). `erasableSyntaxOnly`, `noUnusedLocals` and `verbatimModuleSyntax` are on: 168
parameter properties became fields (declared first, which is where TypeScript already emitted them),
`TerrainType` an `as const` object, 75 unused locals gone. ESLint runs the six typed rules through
`projectService`; `!` is a warning under a ceiling of 3,574 that only goes down. dependency-cruiser is in
`check:conventions` with `no-circular` (37) a dated warning; knip is not wired. The atlas manifests'
`inputsHash` changed with the recipe sources, twice. [decisions.md](wiki/decisions.md) has the entry, and
[routing.md](routing.md)'s stale deviations table is fixed.

## [2026-11-11] fix | Citadel's MP client ignores the social layer on purpose

Brief 03 left a dated warning on `games/citadel/client/src/worker/server-client.ts`, whose switch
skipped `ready`, `roster`, `presence` and `emote`. Multiplayer is deprecated (decision #21), so
the controller answered the owner question: not a gap. The switch now names the four kinds and
ignores them, as the solo client does; the warn block is gone and the lint ceiling is 3,573.

## [2026-11-13] close | Brief 04: knip in the gate

[Brief 04](briefs/done/04-knip-in-the-gate.md) is done. `knip.config.js` spreads the house preset with entries for the probes, tools, demos, smoke scripts and AssemblyScript sources, and knip runs first in `check:conventions`. Two dead scratch scripts in `tools/world-preview` went; a short ignore list (jsdom, tsx, ws and others) is explained in the config and the outcome note. Unused exports stay warnings.

## [2026-11-20] research | sprite-gen as an art tool

[Research](todos/closed/2026-11-20-sprite-gen-research.md). Of sprite-gen's parts only `pixel-draw` fits. Claude
writes a keyed character grid in a fixed palette, the shape of our `PixelRecipe`. The image and video
pipelines make raster art and would reopen the art-as-source and fixed-palette decisions. Coding agents
already write our recipes (48 of 97 recipe and template commits carry a Claude co-author line), so the
proposed trial pits `pixel-draw` against an agent writing the recipe directly. If the trial is lost, its
gates for stray pixels, floor row and safe area are still worth copying as recipe tests. MateQuest's combat
art would gain most, but MateQuest has no sprite atlas and the atlas builder is Farm-only, so that needs a
brief whichever way the recipes get written. Resurrect 64 is over `pixel-draw`'s 62-colour cap, and the 32
`MATE_PAL` colours fit. Nothing was installed or run. The trial waits for the owner, see
[open-questions.md](wiki/open-questions.md).

## [2026-11-20] plan | Holding 60 fps: ten briefs and eight todos

The owner asked for at least 60 fps in every game, built to industry practice, with old decisions
reverted where that helps. The plan is [frame-budget.md](wiki/frame-budget.md).

- **Measure first.** No game has a real-GPU reading since the WebGL2 migration. Briefs 05 to 07
  build one profiler for all four games, a seeded bench scene in each and the owner's sitting on the
  AMD laptop and the Android phone. Builders gate on GPU-independent counters, and the owner reads
  frame times.
- **Three reverts.** Farm's six sheets become one runtime page (brief 10; the probe's 49 draw groups
  should drop to 1). The atlas cook serves every game (brief 09). Farm renders on
  `requestAnimationFrame` instead of brief 84's uncapped timer (brief 08).
- **Art.** Recipes and fixed palettes stay. sprite-gen's checks become recipe tests (brief 11).
  MateQuest's creatures move onto an atlas (brief 12). A blind trial of `pixel-draw` against an agent
  (brief 13) picks the method for redrawing them (brief 14).
- **Todos.** Eight measure-first todos, each with the number that promotes it: static layer as tile
  chunks, sort on change, ghost scan, worker snapshot transfer, Hollow 3D culling, allocation-free
  frames, animation tags, recipe and PNG round trip.
- **Dropped after checking.** Particle caps (already in `particles.ts`), texture compression and
  mipmaps (wrong for pixel art), and a binary codec for Farm (measured not worth it on 2026-06-10).

The sprite-gen research moved to `todos/closed/`, and its open question was closed into brief 13.

## [2026-11-21] done | Brief 05: one frame profiler in every game

Every game has one `?profile` now, in production builds too: the engine's `FrameProfile` reports the frame
interval from display ticks (p50, p95, p99, the share over 16.7 ms and 33.3 ms), frames drawn and their CPU
time, the GPU's own time where `EXT_disjoint_timer_query_webgl2` is exposed, the JS heap where Chrome shows
it, named timers and GL counters, in one export, `game-engine-profile/1`. Without `?profile` nothing is
created. Headless Chromium exports for all four games are in `verify/2026-11-21-frame-profiler/`, and their
counters are on [performance-measurements.md](wiki/performance-measurements.md), whose "Measuring" section
describes the export. The texture counter found Farm re-uploading a full-canvas light overlay every frame,
filed as a measure-first todo with its trigger on [frame-budget.md](wiki/frame-budget.md). The bar is now a
"Frame budget" entry in [decisions.md](wiki/decisions.md). `npm run check` and `npm run gates` pass.

## [2026-11-21] done | Brief 06: a bench scene in every game

`?bench` on any game's URL (production builds too) runs that game's fixed scene: a fixed seed, menus
skipped, a 3 s warm-up, 30 s sampled, then `window.__benchResult` (the `game-engine-profile/1` export plus
the scene name) and a Save button for phones. Farm pans at the default and widest zoom with its panels
open, Citadel circles the town close and at the whole map, Hollow orbits its town at 1x with the
chronicle open, and MateQuest plays the map, answered combat turns and loot in a loop. `npm run bench --
<folder>` runs all four headless and stamps frame times `"gpu-not-real"` on SwiftShader. Two cold runs
agree on the counters (Farm's draw groups within 0.5%, the rest exactly); MateQuest needed its run to end
on a whole screen first, since its map draws ten times the quads of its other screens. The portal passes
`bench` and `profile` into its frame. The scenes, how to run them and the two runs' numbers are on a new
page, [bench-scenes.md](wiki/bench-scenes.md); evidence in
`verify/2026-11-21-bench-scenes/`.

## [2026-11-21] done | Brief 08: Farm renders on requestAnimationFrame

Farm's draw loop is display-paced now: `animationFrameLoop` in `render-loop.ts` draws one frame per
`requestAnimationFrame` callback with its timestamp, and replaces brief 84's `setTimeout(renderFrame, 0)`.
That reverts brief 84's call, recorded under Renderer on [decisions.md](wiki/decisions.md) and beside brief
84's note on [performance.md](wiki/performance.md). A fake-rAF test shows one frame per callback and none
between; in headless Chromium frames drawn now equal rAF callbacks (398 of 398 at 480×300). On SwiftShader
the timer loop had drawn fewer frames than rAF fired, not more, because a frame there costs more than a
refresh; the discarded-frames case shows on real hardware. After a home-to-game switch, twice, only the game
loop's callbacks run.

## [2026-11-21] done | Brief 09: the atlas cook serves every game

`tools/atlas-builder` takes a per-game `AtlasConfig` (recipes, sheets, swatches and palette, hashed files,
output) instead of Farm's values written into its code. `npm run atlas` cooks every registered game and
`npm run atlas -- farm` one. Farm's config moved to `@farm/atlas-recipes/atlas` and cooks byte for byte as
before, `inputsHash` included. A swatch outside a config's palette fails the cook naming the recipe and the
character. How to add a game is on [asset-pipeline.md](wiki/asset-pipeline.md); the Assets entry of
[decisions.md](wiki/decisions.md) records one cook for every game, still with no external art pipeline.

## [2026-11-21] done | Brief 10: one runtime atlas page per game

The cook packs each game's sheets as whole blocks into power-of-two runtime pages (Farm: one 512×1024
page) and lists them in `index.json`; the loader gives every sheet on a page the page's bitmap with offset
frames, the GL store uploads one texture per bitmap, and the renderer groups by texture. Farm's world went
from 49 draw groups to 1 in the probe, and from 47.8 to 1 a frame in the bench scene; boot creates 6
textures instead of 11. The card scene and the world preview are byte for byte the same. The sheets stay
the authoring and cache units, which reverts "don't merge" at run time only (Assets on
[decisions.md](wiki/decisions.md)). The cook's record moved to a new page, [atlas-cook.md](wiki/atlas-cook.md),
to keep [asset-pipeline.md](wiki/asset-pipeline.md) under the size cap.

## [2026-11-21] done | Brief 11: recipe checks as tests

Every recipe of every game the cook knows is now checked in `npm run test` for three pixel-art habits
borrowed from sprite-gen: no lone opaque pixel, clear corners (tiles exempt for both), and one floor row and
height per set of frames of one size. Farm's 263 findings are all on its allowlist under 38 entries with
reasons, two marked "to review"; a stale entry fails the test. The rules and how to allow a frame are on
[asset-pipeline.md](wiki/asset-pipeline.md); every finding is in `verify/2026-11-21-recipe-checks/`.

## [2026-11-22] done | Brief 12: MateQuest draws its combat sprites from an atlas

Făt-Frumos and the six enemies are pixel recipes now, in a new `@mathquest/atlas-recipes` package, ported
from their shape drawings at one pixel per unit and cooked by the shared cook into a `combat` sheet. The
combat screen draws each as one quad at a whole-number scale, so the creatures look the same but crisper,
and its UI quads fell by 30 to 127 a frame per enemy. The layering test lets the cook alone import every
game's recipe package. Before and after screenshots of all six enemies are in
`verify/2026-11-22-mathquest-combat-atlas/`; the record is on [mathquest-ui.md](wiki/mathquest-ui.md).

## [2026-11-23] progress | Brief 07: the laptop half of the real-GPU reading

The session drove Windows Chrome on the laptop's AMD iGPU from WSL (`tools/bench-win.mjs` in
`verify/2026-11-23-real-gpu-baseline/`): two passes of the four bench scenes, Hollow framed and direct,
a third Citadel pass after a one-off stall, a CPU-profiled Farm run and an emulated-phone pass. Production
matched main except MateQuest, which ran from a local build. Citadel, Hollow and MateQuest meet the 60 fps
bar with room to spare. Farm meets it at its edge: about 13% of its frames take two 120 Hz refreshes, so
its p95 is exactly 16.7 ms, and it is CPU-bound at 6.1–6.3 ms a frame against 2.6–2.7 ms of GPU. All three
Farm runs also show a 150–675 ms hitch early in the sweep, outside JavaScript (GPU process or compositor),
not yet placed. `compareSprite` alone costs it 1.07 ms
a frame, so the sprite sort todo became brief 15. The ghost check (about 0 ms) and the light overlay's CPU
side (0.16 ms) did not fire. Hollow framed and direct agree, which closes the 2026-11-03 check: the gap was
SwiftShader. Counter budgets per scene are on [frame-budget.md](wiki/frame-budget.md), and the readings on
the new [real-gpu-readings.md](wiki/real-gpu-readings.md). The owner's Hollow export from the same morning
was a partial profiler export, not a bench result, and is not used. The phone half is left.

## [2026-11-23] done | Brief 07: the real-GPU readings, on the laptop alone

The owner decided the Android phone is estimated from the laptop, not measured ([decisions.md](wiki/decisions.md)
→ Frame budget, revisited), so the brief closed on the laptop. The estimate on
[real-gpu-readings.md](wiki/real-gpu-readings.md) assumes a phone 4× slower: the CPU side from the emulated
pass at a phone viewport, the GPU side from the laptop's GPU headroom. Farm misses by far on the CPU,
Citadel's and Hollow's GPU straddle 4×, and MateQuest fits. It informs but never fires a todo.
CPU-profiled runs of Hollow and MateQuest measured the worker snapshot row as far as a profile reaches:
storing a snapshot costs about 0 ms, Hollow's handler time is its chronicle's DOM append (0.60 ms a frame),
and the structured-clone copy needs a named timer. Under a 4× CPU slowdown Hollow's main thread is busy
15 ms a frame, mostly DOM and native work outside its 3D frame. Some Windows runs between about 10:45 and
11:10 drew no frames; a rerun that failed the same way reported the page as hidden, and Citadel's profiled
run then went through normally (its snapshot handling: 0.005 ms a frame). The 4× factor and the rule that an
estimate never fires a todo are the session's choices, recorded for the owner to overrule.

## [2026-11-23] promote | The eight measure-first todos become briefs 16–23

The owner: "Optimizations are cool and we should do it if it's not too heavy, complex or refactors too
many components." That replaces the 2026-11-20 rule that nothing only helping speed is built before a
number asks for it ([decisions.md](wiki/decisions.md) → Frame budget). Each todo became a brief scoped to a
contained first step: 16 the light overlay on the GPU, 17 the ghost check on a grid (after 15), 18 snapshot
timers in the three worker games and typed-array transfer in the costliest one, 19 frustum culling in
Hollow (merging static geometry is left for later), 20 the top allocation sites in Farm and MateQuest (after
15 and 16), 21 a tile-chunk ground spike in Farm behind `?tilechunks` (adoption is a later brief), 22
animations declared with the recipes with one Farm clip moved, and 23 recipe export to PNG and import back.
Every todo's status line names its brief, and [frame-budget.md](wiki/frame-budget.md) lists the briefs in
order.

## [2026-11-23] done | Brief 15: the sprite sort under 1 ms

`WebGl2Renderer` sorts its queue with `SpriteSorter` (`engine/core/src/render/sprite-sort.ts`): keys captured
in `push`, a stable float32 byte radix sort, an exact insertion fixup. The order equals the stable
`compareSprite` sort, ties included, pinned by tests. Farm's headless `render.sort` p95 went from 1.9 ms to
0.6 ms (mean 0.67 to 0.17). Draw groups, UI quads and texture bytes are unchanged. The laptop reading is an
owner step.

## [2026-11-23] done | Brief 16: the light overlay drawn on the GPU

[Brief](briefs/done/16-the-light-overlay-drawn-on-the-gpu.md), evidence in
[verify/2026-11-23-light-overlay/](verify/2026-11-23-light-overlay/). Farm's night light pools are instanced
quads with a shader falloff; `OverlayFn` became `LightOverlay`. Headless texture bytes a frame at 1280x800:
4,096,000 to 0. Updated [frame-budget.md](wiki/frame-budget.md), [real-gpu-readings.md](wiki/real-gpu-readings.md)
and the [todo](todos/closed/2026-11-21-light-overlay-full-canvas-upload.md)'s status line.

## [2026-11-23] done | Brief 17: the ghost check on a grid

[Brief](briefs/done/17-the-ghost-check-on-a-grid.md). `_ghostCovered` tests a ghost candidate against the sprites
in the cells its rectangle touches when the plain scan would take 20,000 tests or more (else it scans, as before) (`GhostGrid`, `engine/core/src/render/webgl2/ghost-grid.ts`) instead of every
later sprite; the answers equal the old scan's on random scenes. Worst case (300 occluders, 4,000 sprites) 100.9 ms
to 2.4 ms. Farm's ghost pass: old scan 0.003 ms, grid only 0.78 ms, hybrid 0.007 ms. `lastDrawStats.ghostMs` and Farm's `render.ghost` time the ghost pass. Updated
[frame-budget.md](wiki/frame-budget.md) and the [todo](todos/closed/2026-11-20-ghost-pass-scan.md)'s status line.

## [2026-11-23] done | Brief 20: fewer allocations per frame

[Brief](briefs/done/20-fewer-allocations-per-frame.md). Farm 2.75 to 1.54 MB a frame (heap drops 15 to 8): static and pooled bridge sprites, a text layout cache, pooled UI quads, no tuples in the pack loops. MateQuest's map screen uses one keyline painter and cached sorted props (about -80% per map frame). Counters unchanged. Farm's JSON decode left as the wire format. Profiler and numbers in `verify/2026-11-23-allocations/`. Updated [frame-budget.md](wiki/frame-budget.md), [real-gpu-readings.md](wiki/real-gpu-readings.md) and the [todo](todos/closed/2026-11-20-allocation-free-frames.md).

## [2026-11-23] done | Brief 18: worker snapshots timed, and transferred in one game

[Brief](briefs/done/18-worker-snapshots-timed-and-transferred.md). `snapshot.post`, `snapshot.read` and `snapshot.apply` are in the frame profile of Citadel, Hollow and MateQuest. Hollow costs most (read mean 0.30 ms, p95 0.6; Citadel 0.09 and 0.2), so its agent positions were moved into a transferred `Float32Array` (`ee7c3502`). `snapshot.read` did not fall, because the cost is the per-agent objects, not the numbers, so the closeout dropped the conversion and only the timers ship. Sims untouched, `sim:citadel` and `sim:hollow` unchanged. Updated [frame-budget.md](wiki/frame-budget.md), [real-gpu-readings.md](wiki/real-gpu-readings.md) and the [todo](todos/closed/2026-11-20-worker-snapshot-transfer.md).

## [2026-11-23] research | The Super Mario 64 decompilation: briefs 24-27

[Research page](wiki/research-sm64-decomp.md): n64decomp/sm64 read at `9921382` for techniques only (decompiled
Nintendo code, so nothing copied). Most of what it does well the engine already does (ids that never repeat,
despawn-safe iteration, frame-rate-independent camera smoothing, named random forks). Four small gaps became
briefs: [24](briefs/done/24-hollow-builds-its-static-draws-once.md) Hollow builds its static draws once,
[25](briefs/done/25-farm-finds-tile-features-by-cell.md) Farm finds tile features by cell,
[26](briefs/done/26-the-state-machine-keeps-its-entry-tick.md) the state machine keeps its entry tick,
[27](briefs/done/27-hollow-walks-by-the-ground-covered.md) Hollow walks by the ground covered. Side findings not
briefed (camera world-edge clamp, explicit spawn ids and an id lookup) are on the page.

## [2026-11-23] done | Brief 19: Hollow culls what the camera cannot see

[Brief](briefs/done/19-hollow-culls-what-the-camera-cannot-see.md). `SceneRenderer3D.render` extracts six frustum planes per frame and uploads and draws only the instances whose transformed bounding sphere (one per mesh, computed at `uploadMesh`; radius times the instance's largest axis scale) is inside or crossing them. Bench `drawInstances` mean 98.46 to 95.63, GL calls 35.40 to 35.57: the default camera frames almost the whole town. Screenshots in `verify/2026-11-23-hollow-culling/`. Updated [frame-budget.md](wiki/frame-budget.md) and the [todo](todos/closed/2026-11-20-hollow-3d-culling.md).

## [2026-11-23] done | Brief 22: animations declared with the recipes

[Brief](briefs/done/22-animations-declared-with-the-recipes.md). A recipe set can declare animations; the cook checks them and writes them into the sheet's manifest; `clipFromDeclaration` builds a clip. Farm's forge fire clip is built from its declaration (`@farm/atlas-recipes/animations`), same frames and timing, PNGs and `npm run sim` unchanged. The other eight clips are left for a follow-up. Pages: [atlas-cook.md](wiki/atlas-cook.md), [animation.md](wiki/animation.md).


## [2026-11-23] done | Brief 23: recipes to PNG and back

`tools/recipe-export` writes a recipe as an indexed PNG in the game's swatch table; `tools/recipe-import` maps an edited PNG back by exact colour, refuses off-palette pixels by position and colour, and rewrites only the pixel rows of the recipe file (the file is the template), so all 239 Farm and 7 MateQuest recipe files round-trip byte-identical. The 143 frames Farm generates in code have no file and cannot be imported. How to edit a sprite in a pixel editor is on [asset-pipeline.md](wiki/asset-pipeline.md); outcome in [the brief](briefs/done/23-recipes-to-png-and-back.md).


## [2026-11-23] briefs | 28 and 29 from the sm64 side findings; 27 settled

Grilled with the owner on the Super Mario 64 research. [Brief 28](briefs/done/28-an-entity-found-by-its-id.md):
`World` gets an id map and `get(id)`, an explicit id moves `nextId` past it, and Farm's `findById` reads the map.
[Brief 29](briefs/done/29-the-camera-centre-stays-on-the-map.md): the camera's centre stays on the map in Farm,
Citadel and Hollow (the owner's pick: half a screen of off-map at most). Brief 27's two calls are settled: a 4 Hz
gait cap at 8×, and a paused walker holds mid-stride.

## [2026-11-23] done | Brief 24: Hollow builds its static draws once

Hollow's territory and ground instances are packed when the territory changes, agent bounds reuse the mesh's local
bounds (the top site, 112 K of a frame's 451 K), and `separateCircles` keeps one hash across its passes. Bytes
allocated a frame fell 40% (451 K to 269 K); GL draw calls and `drawInstances` are unchanged within the run-to-run
noise of the old code. The bench's heap `drops` did not fall (a 1 Hz reading can't count scavenges). Evidence in
[2026-11-23-hollow-allocations](verify/2026-11-23-hollow-allocations/README.md); outcome in [the brief](briefs/done/24-hollow-builds-its-static-draws-once.md).

## [2026-11-23] done | Brief 25: Farm finds tile features by cell, not by scan

`Query` gets a `version` counter, and Farm's `FeatureCells` index (first tile feature per tile, solid tiles) rebuilds
only when a feature or solid joins or leaves. `FeatureCollisionSystem` restamps the grid only after a rebuild, and
Pip's `featureAt`, `bushAt` and axe/pickaxe intents read one cell. Per tick: the stamp 0.023 to 0.001 ms, Pip's
system 0.044 to 0.021 ms; the index rebuilt on 22 of 3600 ticks. Three-seed export diff is byte-identical.
Outcome in [the brief](briefs/done/25-farm-finds-tile-features-by-cell.md).

## [2026-11-24] done | Brief 26: The state machine keeps its entry tick

`enterState(fsm, next, tick)` is the one writer of `FsmState`; `enteredTick` moves only on a real change and the
fields are readonly. The 15 direct writes in the engine, Farm and Hollow go through it, with the same states at
the same ticks. Three-seed exports for Farm and Hollow are byte-identical before and after, and both determinism
checks pass. Outcome in [the brief](briefs/done/26-the-state-machine-keeps-its-entry-tick.md).

## [2026-11-24] done | Brief 28: an entity found by its id

`World` keeps an id map and `World.get(id)`; an explicit id moves `nextId` past itself, and a second object with a
live entity's id throws. Farm's `findById` reads the map with the query's component test, so its callers are
unchanged. Three-seed Farm exports byte-identical, Citadel and Hollow sims identical, determinism check passed.
Five other by-id scans in Farm are listed in [the brief](briefs/done/28-an-entity-found-by-its-id.md), not changed.
Ready for deploy: `node cli.ts farm-valley deploy`.

## [2026-11-24] done | Brief 27: Hollow walks by the ground covered

The gait phase now advances by the interpolated ground each agent covers (`STRIDE_TILES` 15.4, capped at 4 Hz),
and a paused walker holds mid-stride. The stride was re-measured with jumps excluded: mean 1.234 tiles a tick,
no jumps in the data, so 15.4 stays. Captures at 1x, 8x and paused are in
[verify/2026-11-24-hollow-gait](verify/2026-11-24-hollow-gait/README.md). Render only. Outcome in
[the brief](briefs/done/27-hollow-walks-by-the-ground-covered.md). Ready for deploy: `node cli.ts hollow deploy`.

## [2026-11-24] done | Brief 29: the camera's centre stays on the map

Farm, Citadel and Hollow no longer let the view's centre leave the world (half a screen of off-map at most). Farm
clamps its pan offset and re-anchors the drag, Citadel clamps in tile space, `OrbitCamera` gets optional
`targetBounds` and pans along the ground plane when they are set (the controller's call: vertical drags used to
lift the target off the ground). Captures in [verify/2026-11-24-camera-edge](verify/2026-11-24-camera-edge/README.md).
Outcome in [the brief](briefs/done/29-the-camera-centre-stays-on-the-map.md). Ready for deploy:
`node cli.ts farm-valley deploy`, `node cli.ts citadel deploy`, `node cli.ts hollow deploy`.

## [2026-11-24] done | Brief 21: a tile-chunk ground spike in Farm

`?tilechunks` draws Farm's ground from the atlas as 32×32-tile chunks (`TileChunkPass`, one renderer hook),
with the bake's decorators as shader terms. Headless: texture bytes 61,176,324 to 2,193,924 plus 1,637,328 of
instance buffers, ground draws 1 to 64 at the widest zoom, the pass about 0.06 ms of CPU a frame, the ground
build 0.4-0.5 s cheaper. Without the flag the counters are unchanged. Recommendation: adopt for Farm if a
real-GPU reading agrees, not for Citadel. Screens and numbers in
[verify/2026-11-24-tile-chunk-spike](verify/2026-11-24-tile-chunk-spike/README.md); outcome in
[the brief](briefs/done/21-a-tile-chunk-ground-spike-in-farm.md). Ready for test: the owner judges the
side-by-side images.

## [2026-11-24] briefs | 30 from the infra review of 2026-11-24

Filed from the estate's infra review. Brief 30: the sim image's `deps` stage installs only `@farm/server`'s
closure (about 457 MB less build cache per cold build on the box), both bases are pinned to
`node:24.22.1-alpine`, and the syntax line to an exact frontend version. The image that runs doesn't change.
Ships with `node cli.ts farm-valley server`.

## [2026-11-24] brief | 30 The sim image's build stage installs only the server

Built. `deps` runs `npm ci -w @farm/server --include-workspace-root` (720 → 265 MB of `node_modules`; the
`deps` stage image 1.41 GB → 836 MB), both stages are on `node:24.22.1-alpine`, and the syntax line pins
`docker/dockerfile:1.20.0`, the first stable frontend with `COPY --parents` (1.19.0 rejects it). The final
image is 173 MB (171 before), stays up and takes a WebSocket. Ready for deploy: `node cli.ts farm-valley server`.
See [briefs/done/30-the-sim-images-build-stage-installs-only-the-server.md](briefs/done/30-the-sim-images-build-stage-installs-only-the-server.md).

## [2026-11-26] promote | The measure-first todos closed; briefs 31 and 32 for what was left

The owner asked to promote game-engine's backlog and work on it. Seven of the nine todos in `todos/` had their briefs
built and moved to [todos/closed/](todos/closed/): allocation-free frames (20), the ghost pass scan (17), the recipe
and PNG round trip (23), the sprite sort (15), the static layer as tile chunks (21), the light overlay upload (16)
and the worker snapshot transfer (18). Two carry a top note. The snapshot todo closed without its typed-array
snapshot: brief 18 measured the copy at about 0.3 ms against the 2 ms trigger, and only moving the per-agent records
would pay, which is not light. The tile-chunk todo closed on its spike; adoption waits on the owner's laptop reading.
Links into the moved files (done briefs, this log, two wiki pages) were re-pointed.

The two with a step left became briefs, To Do under the owner's rule of 2026-11-23:
[31](briefs/done/31-hollow-merges-its-static-geometry.md), Hollow merges its static geometry (Opus: the first
`releaseMesh` in `SceneRenderer3D`, territory colours as eight materials, two merged meshes, a stop rule), and
[32](briefs/done/32-farms-other-clips-declared-with-the-recipes.md), Farm's other clips declared with the recipes
(Sonnet). Brief 22 counted nine clips; the code has eight `loopClip` calls, so seven remained, not eight. Brief 32
moves the six that name whole frames and two hand-rolled cycles in `ambient.ts`; the walk and the action swing stay
in code by default, an owner question on [open-questions.md](wiki/open-questions.md). Both todos stay in `todos/`
with a status line naming their brief, as the promoted todos of 2026-11-23 did, and each brief's closeout moves its
todo to `todos/closed/`. brief-board wasn't available in this session, so the board doesn't show briefs 31 and 32
until the next `brief-board sync`.

## [2026-11-26] done | Brief 32: Farm's other clips declared with the recipes

Six whole-frame clips (`foam`, `forge-smoke`, `waterfall-fall`, `campfire`, `weather-beacon`, `fishing-spot`) and the
bird flap are declared in `@farm/atlas-recipes/animations` beside the forge fire and built with
`clipFromDeclaration`; the smoke wisps and birds in `ambient.ts` sample the clips instead of their own arithmetic.
The seven `*_FRAMES` lists nothing read any more are deleted. The walk cycle and the action swing stay in code (the
brief's default: their frame names are built from a farmer's base, facing and pose at run time). Every cooked PNG has
the same sha256, `terrain.json`, `buildings.json` and `props.json` gain only `animations`, and the headless sim
output is identical; a table test pins each clip against its old `loopClip` every 10 ms over two loops. The Farm
bench was not run (`agent-browser` is not in this container). The animation tags todo moved to `todos/closed/`.
[Brief](briefs/done/32-farms-other-clips-declared-with-the-recipes.md), [animation.md](wiki/animation.md). brief-board
was not updated because brief-board was not available in this session.

## [2026-11-26] done | Brief 31: Hollow merges its static geometry

Hollow's ground, hearth and graveyard are one merged mesh, built from the first snapshot; its territory tiles and
homes are a second, rebuilt when the territory or the homes change (`StaticMeshes` in `static-draws.ts`). A rebuild
uploads the new mesh and frees the old one with `SceneRenderer3D.releaseMesh`, the renderer's first free; drawing a
released handle throws. The territory colour moved from an instance tint into eight `territory.<role>` materials.
`draw.static` read 5 before (not under the stop rule's 5), 2 after. Bench GL calls 35.70 and 35.87 to 32.82 and
32.79 (p95 41 to 38), `drawInstances` 96 to 63: the mean fell 2.98, and a per-kind count shows the static draws fell
by exactly 3 a frame while the agents' draws moved by 0.1 between runs. Rebuilds cost 0.003 ms a frame. At a fixed
tick the territory tiles render pixel for pixel the same; 5 house-edge pixels moved. The culling todo moved to
[todos/closed/](todos/closed/2026-11-20-hollow-3d-culling.md). The Farm bench that brief 32 could not run ran in this
session, at `ec8f341` and `6096ffc`: draw groups, texture bytes and UI quads did not move.
[Brief](briefs/done/31-hollow-merges-its-static-geometry.md), [evidence](verify/2026-11-26-hollow-static-merge/README.md),
[frame-budget.md](wiki/frame-budget.md). brief-board was not updated because brief-board was not available in this
session.

## [2026-11-28] done | Brief 13: the sprite-gen pixel-draw trial

The owner picked on the blind sheet in the 2026-11-28 grill: Strigoi A, apple icon B. Unsealed, A was the agent
and B was `pixel-draw` for both subjects, so each method won one: the agent's 32 px strigoi and `pixel-draw`'s
16 px apple. Brief 14 redraws seven 32 or 48 px combat creatures, the strigoi's kind of subject, so an agent writes
its recipes and no owner run of sprite-gen is needed; `pixel-draw` stays an option for small icons. The verify
README's Result is filled in and its agent-side wording corrected (the agent drafted with throwaway painter
scripts and revised by eye from renders). Brief 14 now carries the 11× scale note. [Brief](briefs/done/13-the-sprite-gen-pixel-draw-trial.md),
[evidence](verify/2026-11-20-pixel-draw-trial/README.md), [frame-budget.md](wiki/frame-budget.md).

## [2026-11-28] done | Brief 14: MateQuest's combat sprites as pixel art

Seven 32 px recipes, lit from the top-left with three shades per material; the Strigoi is the blind trial's pick.
Each frame draws at `frameScale`, the largest whole scale within its old height in scene units, so the art stands
as tall as before. Before/after shots at 1280x800 and 390x844 from the game's own `drawBattle`. e8817c91. Waits on the
owner's look, then `node cli.ts mathquest deploy`. [Brief](briefs/done/14-mathquest-combat-sprites-as-pixel-art.md),
[shots](verify/2026-11-28-mathquest-creatures/README.md), [mathquest-ui.md](wiki/mathquest-ui.md).

## [2026-11-28] todo | Brief 33: Farm's static art redrawn with pixel-draw

The owner asked for sprite-gen to draw a new atlas for Farm Valley and chose the scope: all static art, 190 recipes
(165 at 16x16), not the tiles or the farmers. The owner runs pixel-draw in four batches; the builder imports, derives
animated clips' later frames, touches up and checks. [Brief](briefs/done/33-farms-static-art-redrawn-with-pixel-draw.md).

## [2026-11-29] todo | Briefs 34-35: Farm's ground as a tile grid; canvas clicks that act at once

Filed from the owner's reports of 2026-11-29. 34: the 4.8 MB `static-layer` message arrives 2.2 s after Start (measured live), so the islands show late; it becomes a tile grid and the loading screen waits for the bake. 35: clicks in Citadel and MateQuest show but don't act, and lag; a repro loop first, then pointer events and same-frame feedback.

## [2026-11-30] done | Brief 33: Farm's static art redrawn with pixel-draw

[Brief](briefs/done/33-farms-static-art-redrawn-with-pixel-draw.md), evidence in
[the verify folder](verify/2026-11-29-farm-pixel-draw/README.md). The owner ran four batches of sprite-gen's
`pixel-draw` (163 drawings); all 190 static recipes outside `tile/` and `debug/` are imported (155 as drawn, 8
touched up), derived (20 later clip frames, inside today's boxes) or kept (7: the 64 px trees and antenna, the
health bar fills). Three stale allowlist entries removed. Finding filed on
[asset-pipeline.md](wiki/asset-pipeline.md): EDG32's `#ff0044` has no Farm swatch key. Ready for deploy; the owner
looks at batch 4's compare sheet.

## [2026-11-30] done | Brief 34: Farm's ground arrives as a tile grid

[Brief](briefs/done/34-farms-ground-arrives-as-a-tile-grid.md), evidence in
[the verify folder](verify/2026-11-30-farm-static-layer-grid/README.md). The `static-layer` message for seed 0xc0ffee
went from 4,817.7 to 251.9 KiB: a frame table of looks, one `Uint16` per ground tile and (tx, ty, look) triples for the
tiles above it, base64 in the JSON, decoded on the client to the exact sprite list; the season re-send and the late
joiner's copy use the same form. The owner's "buildings on bare water" was the game's render loop drawing over the
loading screen from Start; it now starts on the first bake. Start to the first baked frame at "Fast 4G", median of
three on the local build: 6,771 ms before, 1,768 ms after. The bake alone is still about 630 ms here, so it is a
[todo](todos/2026-11-30-farm-static-layer-bake-takes-over-200-ms.md). Line on
[architecture.md](wiki/architecture.md). brief-board was not available in this session.


## [2026-12-01] incident | Brief 35 done: a click on the canvas acts, and acts at once

[Brief](briefs/done/35-a-click-on-the-canvas-acts-at-once.md), evidence in
[the verify folder](verify/2026-12-01-click-acts-at-once/README.md). Symptom (the owner, 2026-11-29): a click shows
but does nothing (Citadel doesn't place, MateQuest doesn't take the input) and clicks lag. The loop,
[loop.mjs](verify/2026-12-01-click-acts-at-once/loop.mjs) on the built games in headless Chromium, failed on `33a0b5d`:
a press, a 2 px move and a release on any in-canvas button (Citadel's build bar, MateQuest's Atacă and keypad, Farm's
Randomize) pressed it and did nothing. Root cause: `@engine/ui`'s dispatcher defaulted its drag threshold to 0, so any
movement made the press a drag. Fix: the click slop (`CLICK_SLOP_PX` 5 px, `TOUCH_SLOP_PX` 10 px) as the default and per
press (16533b4). Citadel's lag was its placement easing in from nothing after the sim's snapshot; a see-through stamp now
shows on the release's frame (first changed frame 3.5 to 0, 4e9a933). Citadel, MateQuest (cf06445) and Farm (00be698)
moved to pointer events with capture and `touch-action: none`; Hollow's orbit camera moves only past the slop
(78e37fd). The gestures are kept as unit tests against a real dispatcher in each game's suite. Lines on
[engine-ui.md](wiki/engine-ui.md) (which retires sweep-03's rejection of pointer capture),
[citadel-controls.md](wiki/citadel-controls.md) and [status.md](wiki/status.md). brief-board was not available in this
session.

## [2026-12-01] todo | Task 36: Find the AI tells in the games' UI text

Filed from the owner's ask of 2026-12-01 to unslop the UIs, one research brief per project with an interface. It reads the UI text against the unslop skill's patterns, presents the findings in `wiki/ui-text.md`, and puts the proposed changes in a todo for the owner's go. No code changes. See [briefs/done/36-find-the-ai-tells-in-the-ui-text.md](briefs/done/36-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] todo | Task 36 widened to the look

The owner asked for the look as well as the words. The brief now also runs impeccable's detector over the UI source and reads the main screens against its product slop test; a change to an approved look is an Owner call. Its output moves to `wiki/ai-tells.md` and `todos/unslop-the-ui.md`. See [briefs/done/36-find-the-ai-tells-in-the-ui-text.md](briefs/done/36-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] wiki | Scheduler order, moved out of the code comments

The no-comments pass (house style rule 24) took the notes out of the four games' `sim-bootstrap.ts`, and they said
why each system sits where it does. [wiki/scheduler-order.md](wiki/scheduler-order.md) now holds them, one per registration,
word for word from the code before the pass. `.claude/rules/engine.md` and `CLAUDE.md` point there, and `CLAUDE.md`'s
`any` rule names the `eslint-disable` reason instead of a comment.

## [2026-12-01] research | AI tells in the games' text and look

[Brief 36](briefs/done/36-find-the-ai-tells-in-the-ui-text.md), findings on [ai-tells.md](wiki/ai-tells.md), Change rows in [the todo](todos/unslop-the-ui.md). Words: 48 Change, 7 Owner, 24 Keep, plus 55 Change rows in sim-core text that reaches the screen. Look: detector 0 hits on the look paths, 1 in the DOM panels (Hollow's chronicle stripe). Nothing outside `corpus/` changed.

## [2026-12-02] spec | MateQuest borrows from Dead Cells and Slay the Spire (research first)

The owner asked MateQuest to take some of Dead Cells' or Slay the Spire's designs, after a short research.
[Brief 37](briefs/done/37-research-what-matequest-can-borrow-from-dead-cells-and-slay-the-spire.md) researches 5 to 8
patterns, judges each against MateQuest's pillar and its grades I-IV players, marks what is already built, and files
the follow-up briefs. No code changes.

## [2026-12-02] research | What MateQuest can borrow from Dead Cells and Slay the Spire

[Brief 37](briefs/done/37-research-what-matequest-can-borrow-from-dead-cells-and-slay-the-spire.md), findings on
[research-dead-cells-and-slay-the-spire.md](wiki/research-dead-cells-and-slay-the-spire.md). MateQuest already has the
telegraph, the branching map, the pick of three and soft death, each thinly: hits are 5 to 8 against a Shield of 8, so
the telegraph never changes the right move; loot differs only in size; every run climbs to a class IV boss; unlocks
happen silently; and every visit starts on seed 1. Eight patterns judged, each filed as a brief with a ticket:
[38](briefs/done/38-mathquest-starts-each-visit-on-a-new-seed.md) a new seed per visit,
[39](briefs/done/39-mathquest-hits-that-land.md) hits that land,
[40](briefs/done/40-mathquest-shows-what-a-run-unlocked.md) the unlock you see,
[41](briefs/done/41-mathquest-rest-or-train.md) rest or train,
[42](briefs/done/42-mathquest-a-simulated-player-measures-balance.md) a simulated player for balance,
[43](briefs/done/43-mathquest-enemies-telegraph-three-kinds-of-move.md) three kinds of move,
[44](briefs/done/44-mathquest-charms-that-trigger-on-a-right-answer.md) charms that fire on solving,
[45](briefs/done/45-mathquest-the-player-picks-the-runs-class.md) the run's class picked at the start. Not taken:
timed doors, real-time combat, text events, losing what you carry, shops, mutations, biome choice. No code changed.

## [2026-12-04] brief | MateQuest starts each visit on a new seed (brief 38)

[Brief](briefs/done/38-mathquest-starts-each-visit-on-a-new-seed.md). `pickSeed` in the client draws a seed per page load; `?seed=N` replays one, `?bench` keeps 1, a language switch keeps the page's seed. The README shot steps now open the page with `?seed=1`. Commit `db0f0f66`.

## [2026-12-04] brief | MateQuest's hits land (brief 39)

[Brief](briefs/done/39-mathquest-hits-that-land.md), a section on [mathquest-ui.md](wiki/mathquest-ui.md). On a landed
Atacă the hero lunges. The struck sprite steps back and holds a salmon tint. Hits of 8 or more shake the scene a little,
and the numbers rise in palette colours. Under reduced motion only the tint and the numbers stay. `RunView.lastFight`
keeps the killing blow, and the last scene holds for 700 ms (any click or key skips it). The browser look found two
faults, fixed before closing: overlapping numbers, and sky-blue numbers on the sky. Commits `2ee6c4e9` to `3bbb4e04`.

## [2026-12-04] brief | MateQuest shows what a run unlocked (brief 40)

[Brief](briefs/done/40-mathquest-shows-what-a-run-unlocked.md). `RunView.unlocks` and `RunView.nextUnlock` come from the
store kept at run start. The run-over screen names the blueprints and the elite fights the run unlocked, and the nearest
next blueprint ("Încă 3 adunări corecte: Sabie de maestru"). Commit `0b9a3b36`.

## [2026-12-04] brief | MateQuest's rest node asks: rest or train (brief 41)

[Brief](briefs/done/41-mathquest-rest-or-train.md). A rest node enters a new `rest` run mode (`{ mode: "rest"; run; heal }`);
`chooseRest("heal" | "train")` (worker message `choose-rest`) heals or queues one level-up through `proceed()`. New
`rest-screen.ts` card in both locales; the map legend now reads `Odihnă` / `Rest`.

## [2026-12-04] brief | A simulated player measures MateQuest's balance (brief 42)

[Brief](briefs/done/42-mathquest-a-simulated-player-measures-balance.md). `sim-core/src/balance/simulated-player.ts`
plays seeded runs with a chance of a right answer per class and reports wins and the row each run ended on;
`npm run balance -w @mathquest/sim-core` prints the 200-seed table, now on
[mathquest-balance.md](wiki/mathquest-balance.md). Today: classIVChild + careful wins 67.0%, classIIChild and
classIChild win 0%. No game code changed.

## [2026-12-05] brief | MateQuest's creatures telegraph a strike, a heavy hit or a guard (brief 43)

[Brief](briefs/done/43-mathquest-enemies-telegraph-three-kinds-of-move.md). Each creature steps through a learnable
cycle of `†` strike, `★` heavy hit (6 more) and `◆` guard (6 block an Atacă goes through first), shown in every
phase. The brief's numbers failed its own balance bar (classIVChild + careful 67.0% to 7.5%); on the owner's call
every creature's strike base dropped from 5 to 3. After: careful 63.0%, the new intentAware policy 74.0%
([mathquest-balance.md](wiki/mathquest-balance.md)).

## [2026-12-05] brief | MateQuest's charms trigger on a right answer (brief 44)

[Brief](briefs/done/44-mathquest-charms-that-trigger-on-a-right-answer.md). Five charms from Romanian folk tradition
last the run and fire on solving: Ban de argint doubles every 4th right answer, Mărțișor and Apă vie add 4, Fir de
busuioc and Fir roșu heal. Elite loot always offers one the player doesn't own, common loot one time in five. With
`careful`, classIVChild went 63.0% to 61.5% ([mathquest-balance.md](wiki/mathquest-balance.md)), inside the bar.

## [2026-12-05] brief | MateQuest: the player picks the run's class (brief 45)

[Brief](briefs/done/45-mathquest-the-player-picks-the-runs-class.md). A class card before each run picks the run's
top class (I to IV, all open, a `★` per class won, stored under `mathquest.classes.v1`); the map's rows are capped at
it and the boss sits at it. Class IV is the old ladder draw for draw, and the sim without a record (the bench) is
unchanged. classIChild at class I now wins 57.0% ([mathquest-balance.md](wiki/mathquest-balance.md)). The overview's
Audience and Map rows say what the game does.

## [2026-12-05] brief | The WebSocket hosts take their settings from a config.ts (brief 46)

[Brief](briefs/done/46-the-websocket-hosts-take-their-settings-from-config.md), promoted from the third item of
[the lowered rules todo](todos/the-rules-and-flags-left-lowered-for-now.md) on the owner's ask to take work from the
backlog. The Farm and Citadel servers each read `PORT` (Farm also `NODE_ENV`) in a `config.ts` with `readConfig`; a
bad `PORT` now stops the host at start with the value named. The `game-engine/process-env-warns` block is gone, so
`n/no-process-env` is an error in both hosts again, and the lint ceiling is 3 lower.

## [2026-12-05] brief | Unslop the games' text and look (briefs 47 and 48; 49 filed)

[Brief 47](briefs/done/47-unslop-the-games-text-and-look.md) built [the unslop todo](todos/unslop-the-ui.md) on the
owner's approval, with each owner call's recommendation: 103 text rows across the portal, the four clients and the sim
cores (Farm's JSON exports identical for three seeds, Citadel's reports differ only in event text), the capitals out of
three alert labels, Citadel's HUD saying `Villagers N/M`, Farm's tooltip heads in sentence case, and Hollow's chronicle
marking a category with a dot instead of a side stripe. [Brief 48](briefs/done/48-mathquest-shows-a-topics-mastery-as-treapta.md)
shows a topic's mastery tier as `Treapta N`, so `Nivel` means only the hero's level ([glossary.md](wiki/glossary.md)).
[Brief 49](briefs/done/49-the-games-draw-no-emoji.md) is filed for call 3, the emoji Hollow and Farm draw as icons.
[ai-tells.md](wiki/ai-tells.md), [portal.md](wiki/portal.md) and [status.md](wiki/status.md) follow.

## [2026-12-09] brief | The games draw no emoji (brief 49)

[Brief](briefs/done/49-the-games-draw-no-emoji.md), owner call 3 of the unslop pass. Hollow's action glyphs and the
grave-digger's job cue are `@engine/ui` icons on a `HOLLOW_PAL` ramp, baked once onto a Canvas2D sheet by the overlay;
the icon set gains ten recipes (gift, people, hand, book, scales, mask, burst, speech, swords, spade), and Hollow's client
now depends on `@engine/ui`. Farm's festival-win pop reads `Won`. [ai-tells.md](wiki/ai-tells.md),
[engine-ui.md](wiki/engine-ui.md), [architecture.md](wiki/architecture.md) and [status.md](wiki/status.md) follow.

## [2026-12-09] brief | The icon atlas wraps into rows under WebGL2's 2048 px (brief 50)

[Brief](briefs/done/50-the-icon-atlas-wraps-into-rows-under-webgl2s-2048-px.md). Brief 49's ten icons took the shared
icon atlas to 2112 px in one row, past WebGL2's guaranteed 2048. It now wraps into rows (2048 x 32), and `addAtlas`
refuses an oversized atlas by name and size. Only Citadel bakes the shared atlas.

## [2026-12-11] done | Task 51: dependency install scripts run only when approved

e9ab6752. house-style 1.7.0: `npm ci` fails on an install script `package.json` has not reviewed. root: denied `@swc/core`, `core-js`, `esbuild`. See [the brief](briefs/done/51-house-style-1-7-0-install-scripts-run-only-when-approved.md).

## [2026-12-11] hold | Task 59: the block number reads against the sky

Built as written, looked at, and not kept: the ink outline fills the holes of a black digit, so the number reads worse than today's. The choice goes back to the owner. See [the brief](briefs/done/59-the-block-number-reads-against-the-sky.md).

## [2026-12-11] done | Task 52: Farm loses its cycles and its client and server assertions

d43d0c8a. 19 import cycles and 65 source assertions gone, the lint cap down from 3553 to 3488, and the sim output byte-identical. See [the brief](briefs/done/52-farm-loses-its-import-cycles-and-its-client-and-server-assertions.md).

## [2026-12-11] done | Task 53: Farm's sim loses its non-null assertions

76f46199. 159 source assertions gone, the lint cap down from 3488 to 3324, and a 100-day run byte-identical to the old code. See [the brief](briefs/done/53-farms-sim-loses-its-non-null-assertions.md).

## [2026-12-11] done | Task 54: Citadel loses its import cycles and its source assertions

380d1050, d484efc9. 6 import cycles and 84 source assertions gone, the lint cap down from 3324 to 3240, and the sim output byte-identical over six scenarios and three seeds. See [the brief](briefs/done/54-citadel-loses-its-import-cycles-and-its-source-assertions.md).

## [2026-12-11] done | Task 55: Hollow loses its import cycles and its source assertions

2c1a5020. 11 import cycles and 81 source assertions gone, the lint cap down from 3240 to 3159, and the research runs byte-identical in three rationalizer modes. See [the brief](briefs/done/55-hollow-loses-its-import-cycles-and-its-source-assertions.md).

## [2026-12-11] done | Task 56: MateQuest loses its import cycles and its source assertions

02e11969. 3 import cycles and 53 source assertions gone, the lint cap down from 3159 to 3106, and seeded runs, maps and screens hash the same as before. See [the brief](briefs/done/56-mathquest-loses-its-import-cycles-and-its-source-assertions.md).

## [2026-12-11] done | Task 57: The engine, the tools and the portal lose their source assertions

55635ac5. 107 source assertions gone from the engine, the tools and the portal, the lint cap down from 3106 to 2999, and all four games' runs byte-identical before and after. See [the brief](briefs/done/57-the-engine-the-tools-and-the-portal-lose-their-source-assertions.md).

## [2026-12-11] done | Task 58: no-circular and no-non-null-assertion are errors again

989bad20. Both rules are back to the house defaults (errors), the assertion rule is off for tests, and `npm run lint` allows no warning; a probe proved each rule fails the gate. See [the brief](briefs/done/58-no-circular-and-no-non-null-assertion-are-errors-again.md).

## [2026-12-11] done | Task 59: The block number reads against the sky

c6f8b478. The block number is white with its ink outline, from `BLOCK_NUMBER_COLOR` in `combat-fx.ts`. Black (the best contrast against the sky) was tried first and held back because the outline filled the holes of an 8 or 6; the owner picked white. See [the brief](briefs/done/59-the-block-number-reads-against-the-sky.md).

## [2026-12-12] todo | Tasks 60 and 61 filed: Citadel's follow camera, Farm's ground

[60](briefs/done/60-citadels-camera-follows-the-villager.md) sends the follow camera through the projection. [61](briefs/todo/61-farms-ground-drawn-as-tile-chunks-if-the-laptop-agrees.md) takes the one laptop reading the tile-chunk spike waited for, and switches Farm's ground to chunks if it holds 60 fps; that also removes the 0.6 s bake.

## [2026-12-12] todo | Task 62 filed: security updates: the game servers' connection, Node 24.24.0 and the docs build

The owner asked for an audit of every dependency, not only npm's, with upgrades where there is a known fault, the end of support or a fix we need. Farm Valley and Citadel keep a WebSocket open for each player, and the `ws` version they run lets one client use up the server's memory. [Task 62](briefs/done/62-security-updates-the-game-servers-connection-node-24-24-0-and-the-docs-build.md) has the versions, the reasons and the checks. The new versions were only resolved in a copy of the lockfile; nothing was installed or changed here.

## [2026-12-12] todo | Task 63 filed: Node 26.15.0 and npm 11.21.3

The owner asked to move every repo to Node 26, and npm with it. [Task 63](briefs/done/63-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md) has the files and the versions; it comes after Task 62. npm 11.21.3 comes with Node 26, and npm 12 waits for Node 27. In a trial run in a container, 1 web test failed over Node's own `localStorage`; the brief has the cure. No code or version changed here.

## [2026-12-14] done | Task 60: Citadel's camera follows the villager it was told to follow

The follow camera was sent to the Citadel villager's flat-map position while the world is drawn isometric. `followTarget` in `follow.ts` now goes through `iso.tileCenterToIso` (and the map clamp), and a test pins it to the sprite's drawn point within a pixel. Walked in the browser at 1x and 4x: the villager stays at the centre of the screen to within one tile. The map-edge walk was skipped (no Citadel villager came near an edge). See [the brief](briefs/done/60-citadels-camera-follows-the-villager.md).

## [2026-12-14] todo | A Citadel villager standing on a building can't be followed

Seen while walking Task 60: a click on a Citadel villager who stands on a building opens the building's inspect panel
first. Filed as [todos/2026-12-14-citadel-villager-on-a-building-cannot-be-followed.md](todos/2026-12-14-citadel-villager-on-a-building-cannot-be-followed.md).

## [2026-12-14] done | Task 62: ws 8.23.2, the docs build's overrides and Node 24.24.0

`npm audit` went from 50 findings to 0 with `ws` 8.23.2 in both game servers, five overrides for the docs build and `npm audit fix` (no `--force`). House-style 1.9.0 came first, with eslint 10.17.0 and typescript-eslint 8.75.0. The image's Node is 24.24.0 in the Dockerfile and the two documents that named it. The full check passes (456 test files, 4868 tests), the docs build has no broken link, and a two-client session worked in Farm (an owner and an attached viewer, which left and came back) and in Citadel's `?mp`. The image build is the controller's. See [the brief](briefs/done/62-security-updates-the-game-servers-connection-node-24-24-0-and-the-docs-build.md).

## [2026-12-14] done | Task 63: Node 26.15.0 and npm 11.21.3

`.nvmrc` (26.15.0), the image (`node:26.15.0-alpine`), `engines` (node >=26, npm >=11.21.3 at the root), `packageManager` (npm@11.21.3) and `@types/node` 26.6.12 moved together. On Node 26 `engine/ui/src/state/storage.test.ts` failed until `engine/ui/vitest.config.ts` turned Node's own `localStorage` off with `execArgv: ["--no-experimental-webstorage"]`. The full check, `npm ci` and the docs build pass on Node 26 with the same test count as Task 62 (456 files, 4868 tests), and the build still passes on Node 24. The README, getting-started, the infrastructure README and the status page name the new versions. The image build is the controller's. See [the brief](briefs/done/63-node-26-15-0-and-npm-11-21-3-in-the-image-and-locally.md).

## [2026-12-15] research | Farm's first load on a weak machine; Tasks 64-67 filed

The owner found Farm slow and heavy to load the first time on a lower-spec laptop. Cold loads in headless Chromium
at 4× CPU ([verify/2026-12-15-farm-first-load/](verify/2026-12-15-farm-first-load/README.md), synthesis on
[first-load.md](wiki/first-load.md)) put the time in five places. Importing the world takes a 2-2.6 s task before the
home screen. The ground bake takes 2.5 s, which is brief 61's. The first frame's open-water scan takes 1.3-1.6 s. The
first tool cursor blocks for 5-8 s, and 9-16 s unthrottled. Steady play forces about four page layouts a frame.
The download is small (395 KB) and the server never sleeps. Filed: [64](briefs/done/64-farms-tool-cursors-are-cooked-files.md)
(cursors as cooked files), [65](briefs/done/65-farm-looks-up-regions-and-walkability-in-a-grid.md) (region and
walkability lookups from a grid), [66](briefs/done/66-a-frame-forces-at-most-one-page-layout.md) (one layout a frame;
the mirror stops moving nodes) and [67](briefs/done/67-farm-culls-a-snapshot-sprite-before-preparing-it.md) (cull
before preparing a snapshot sprite). Brief 61 still waits for the owner's laptop reading. No code changed.

## [2026-12-15] todo | Task 68 filed: a click on a drawn Citadel villager follows them, even over a building

Promoted from the todo of 2026-12-14. Asked which wins when a click lands on a Citadel villager drawn over a building, the owner chose the villager (rejected: the building always wins, a small menu). The click tests the box the renderer draws, from one function both share; a Citadel villager at work isn't drawn, so their building still opens. See [the brief](briefs/done/68-a-click-on-a-drawn-citadel-villager-follows-them.md).

## [2026-12-15] todo | Task 69 filed: a building's panel follows the Citadel villagers working inside

Task 68's click reaches only drawn Citadel villagers, and the one in the todo was at work inside a farm, where nobody is drawn. Asked whether following them once they walk out was enough, the owner chose a Follow in the building's panel. The inspect panel lists the Citadel villagers at work inside (`fsm` `work`, standing on the workplace's centre tile, so the snapshot already says who) under `Inside now:`, one `Follow villager #N` button each; Follow closes the building's panel and starts the follow. Task 68's decision now points to it. See [the brief](briefs/done/69-a-buildings-panel-follows-the-citadel-villagers-working-inside.md).

## [2026-12-15] brief | Task 68 done: a click inside a drawn Citadel villager's sprite follows them

`villagerDrawBox` is the one place the drawn box is computed; the renderer and the click's `drawnVillagerAt` both call it, so a click inside a drawn villager's sprite follows them even over a building, and a click elsewhere on the tile opens the building. Walked in the browser. The shared gate's `format:check` fails on five Farm first-load scripts from another change. See [the brief](briefs/done/68-a-click-on-a-drawn-citadel-villager-follows-them.md).

## [2026-12-15] brief | Task 69 done: a building's panel follows the Citadel villagers working inside

The Citadel inspect panel lists the villagers at work inside the selected building under `Inside now:`, one `Follow villager #N` button each (`villagersInside` in `ui/selection.ts`, a pool as large as the biggest `workerSlots`). Follow closes the panel and starts the follow; the camera stays on them when they walk out. Walked on the todo's first farm. See [the brief](briefs/done/69-a-buildings-panel-follows-the-citadel-villagers-working-inside.md).

## [2026-12-16] brief | Task 64 done: Farm's tool cursors are cooked files

The atlas cook writes one 2× PNG per hotbar item frame to `games/farm/client/public/cursors/` (30 files, an optional
`cursors` entry in a game's `AtlasConfig`), and `applyToolCursor` points the CSS cursor at the file under the
deployed base; `sprite-icon.ts` and its `toDataURL` are gone. The files match the atlas page pixel for pixel, the
coverage test fails on any hotbar frame without a file, and every slot's cursor loads in the browser. The 5-16 s block
of 2026-12-15 did not reproduce on this session's machine, with the old code either, so its removal and the memory
it held are still unread there; [first-load.md](wiki/first-load.md) says how to read them. Seen in passing:
MateQuest's committed atlas hashes are stale (`npm run atlas` rewrites them with no pixel change). Numbers in
[verify/2026-12-16-farm-first-load-fixes/](verify/2026-12-16-farm-first-load-fixes/README.md); see
[the brief](briefs/done/64-farms-tool-cursors-are-cooked-files.md).

## [2026-12-16] brief | Task 65 done: Farm looks up regions and walkability in a grid

`setActiveWorld` builds one grid per world (`world/region-grid.ts`): per tile, the first region whose mask holds it
and whether it is walkable. `regionAt` and `isWalkable` read one cell inside the world and keep the old scan outside
it, so every answer is the same (an equality test over three worlds and a ring outside them), and three sim exports
and the world preview are byte-identical. At 4× CPU the long task before Farm's home screen fell from 1.7-1.8 s to
0.39-0.47 s and the first game frame's from 0.64 s to 0.28-0.29 s; the home screen comes in under a second. The
server gains little, since it never imported the render systems that scanned every tile. Synthesis on
[world-generation.md](wiki/world-generation.md) and [first-load.md](wiki/first-load.md); see
[the brief](briefs/done/65-farm-looks-up-regions-and-walkability-in-a-grid.md).

## [2026-12-16] brief | Task 66 done: a frame forces at most one page layout

The accessibility mirror (`@engine/ui`) now moves an element only when it is not already at its place, so an unchanged
tree touches no DOM. Farm reads the canvas's size and position once at the top of each frame and of the home and
loading loops, and passes that reading on. Two reads outside the brief's list had to change too: the 2D overlay
read the size again at the end of the frame (the renderer now hands it the size from `beginFrame`), and the
renderer's `beginFrame` ran after juice positioned its popups (it now runs before). Steady play went from 3.4 to
1.00 layouts a frame, 1.00 with popups on screen too, and the bench's `panels` at 4× from 6.9 to 3.0-3.5 ms. Farm's
Tab never moved through the mirror (Farm cancels it and binds it to the leaderboard), before or after. Synthesis on
[first-load.md](wiki/first-load.md) and [engine-ui.md](wiki/engine-ui.md); see
[the brief](briefs/done/66-a-frame-forces-at-most-one-page-layout.md).

## [2026-12-16] brief | Task 67 done: Farm culls a snapshot sprite before preparing it

`pushSnapshotSprites` takes the frame's view rect and skips a sprite before resolving its frame when its position lies
more than two tiles plus the renderer's 32 px outside it. A test over every sprite kind, 1 px bands across each cull
edge and nine views (with juice's shake) shows the renderer's survivors unchanged, in order. The bench's `pushSprites`
mean at 4× fell from 3.0 to 2.1 ms. The bridges (3,222 pushes a frame), the big structures and the occluders still
prepare before the renderer culls: the lead for a later brief. Synthesis on [first-load.md](wiki/first-load.md); see
[the brief](briefs/done/67-farm-culls-a-snapshot-sprite-before-preparing-it.md).

## [2026-12-20] todo | Task 70 filed: MateQuest's atlas hashes match the cook, and a test keeps them so

Promoted from the todo of 2026-12-16 in the backlog grill. Checked on a clean tree: `npm run atlas` changes only `inputsHash` in `combat.json` and `pagesHash` in `index.json`, with both PNGs byte-identical. The cause is a4cbc871 (2026-12-01), which took comments out of recipe sources the hash covers. The brief commits the fresh manifests and adds a test, like the wasm drift guard, that fails when a committed manifest's hash no longer matches its sources. See [the brief](briefs/done/70-matequests-atlas-hashes-match-the-cook-and-a-test-keeps-them.md).

## [2026-12-20] brief | Task 70 done: MateQuest's atlas hashes match the cook, and a test keeps them so

The cook's fresh `combat.json` and `index.json` are committed (only the two hash lines moved; both PNGs are
byte-identical), and `npm run atlas` now reports MateQuest cached with a clean tree. `committed-hashes.test.ts` in
`tools/atlas-builder` recomputes every committed sheet's `inputsHash` and each game's `pagesHash` with the cook's own
functions (`pagesHashOf` is now exported) and names `npm run atlas` and the files to commit when one is stale; a
comment added to a MateQuest recipe source makes it fail. Synthesis on [atlas-cook.md](wiki/atlas-cook.md); see
[the brief](briefs/done/70-matequests-atlas-hashes-match-the-cook-and-a-test-keeps-them.md).

## [2026-12-21] brief | Task 71 done: house-style 1.10.0, the vendored fast check

`vendor/house-style/` is 1.10.0; `check:fast` runs the typecheck then `vendor/house-style/bin/check-fast.mjs`, and the
repo's own `scripts/check-fast.mjs` is gone. The gate's steps and rules are unchanged; see
[the brief](briefs/done/71-house-style-1-10-0-the-vendored-fast-check.md).

## [2026-12-22] security | Vite 8.3.8

From 8.3.5. GHSA-p4f5-76q4-ffq7 (critical): a dev server reachable from the network could be made to run code. Only the dev server and the build use Vite, so nothing needs a deploy. The checks and the build pass. In the full `npm run check` one test of `@farm/sim-core` ran past its 5 seconds while the machine was busy; run alone, all 955 of that package pass and it takes 4 seconds.

## [2026-12-22] todo | Tasks 72 to 73 filed: an improvements sweep

Agents read this repo on 2026-12-22 for faults, dead code and structure, and each finding was read again in the code
before it became a brief. Nothing was built.

- [Task 72](briefs/done/72-a-loaded-citadel-town-is-the-saved-one.md), A loaded Citadel town is the saved one: loading
  ran one tick more than was saved.
- [Task 73](briefs/done/73-exports-nobody-uses-go.md), Exports nobody uses go: thirteen names that appear in no other
  place.

## [2026-12-22] done | Dependencies: faulty packages moved

From a dependency audit. `parse5` 7.3.0 and 8.0.1 to 8.1.1 (GHSA-wp8c-jm64-5g84, docs build and tests), with a root override because `cheerio` and others still ask for 7; its `entities` goes to 9.0.0, and the override goes once they ask for 8. `semver` 6.3.1 to 6.3.2 (GHSA-rfgr-cjwv-66j6). Typecheck, lint, format and the convention checks pass. In `npm run test`, `station-inbox-clear` and `sim-bootstrap.scarcity` hit the 5 s limit on a loaded machine (load above 20) and the other tests passed; both files passed alone later, 4 and 5 tests. The five web clients and the docs build. Build and test tools only, so no deploy.

## [2026-12-22] todo | Tasks 74 to 81 filed: a deeper improvements sweep

An agent read this repo and ran it on made-up data, and each finding was checked again in the code before it became a
brief. Nothing was built.

- [Task 74](briefs/done/74-a-citadel-building-put-up-in-the-same-pause-gets-its-workers.md), A Citadel building put up
  in the same pause gets its workers: replacing a building while paused gives the new one its workers, and a burning
  building that is gone stops counting as a fire.
- [Task 75](briefs/done/75-a-running-game-survives-a-smaller-window.md), A running game survives a smaller window in
  the portal: making the window smaller for a moment no longer throws away the game in the portal.
- [Task 76](briefs/done/76-citadel-says-when-a-file-cant-be-loaded.md), Citadel says when a file can't be loaded, and
  a loaded town stays: Citadel tells the player when a save can't be loaded, and loading closes the start dialog.
- [Task 77](briefs/done/77-farms-skip-stops-at-the-next-highlight.md), Farm's Skip stops at the next highlight, and is
  faster than 4x: Skip stops at every highlight of the run, ends on Pause and runs faster than 4x.
- [Task 78](briefs/done/78-farms-page-finds-its-run-again.md), Farm's page finds its run again, and says why a run
  didn't start: a Farm page whose connection drops joins its run again, and a run that can't start says why.
- [Task 79](briefs/done/79-panels-sit-whole-in-the-window.md), Farm's and Citadel's panels sit whole in the window:
  panels in Farm and Citadel are sharp, follow the window when it changes size, and Farm's end panel fits a small
  laptop.
- [Task 80](briefs/done/80-the-keys-do-what-the-games-say.md), Farm names the keys that work, and MateQuest leaves
  browser shortcuts alone: Farm's help names the real keys, and Ctrl+L no longer ends a MateQuest run.
- [Task 81](briefs/done/81-hollows-chronicle-has-words-for-every-event.md), Hollow's chronicle has words for every
  event: Hollow's chronicle tells its elections, fines, feuds, illness and jobs in words.

## [2026-12-22] brief | Task 72 done: a loaded Citadel town is the saved one

`currentTick` in a Citadel save is the number of ticks run. `loadFromSave` replays exactly those, then applies the
commands given in the pause with the command and road systems only. The worker builds the new town before it stops the
clock, so a save that can't be replayed leaves the running town going. A worker test saves and loads twice and compares
whole snapshots. The save's format is unchanged and old files load. Noted on
[scheduler-order.md](wiki/scheduler-order.md); see [the brief](briefs/done/72-a-loaded-citadel-town-is-the-saved-one.md).

## [2026-12-22] brief | Task 76 done: Citadel says when a file can't be loaded, and a loaded town stays

The worker answers a load with `loaded` or `load-failed`. The page says which of three things is wrong with a file,
shows "Loading the town…" until the answer, and closes the start dialog over a loaded town. Save is off until a town
exists. Toasts are drawn over the start dialog, and `ToastManager.hold` keeps one until it is released. Noted on
[citadel-hud-and-overlays.md](wiki/citadel-hud-and-overlays.md); see
[the brief](briefs/done/76-citadel-says-when-a-file-cant-be-loaded.md).

## [2026-12-22] brief | Task 74 done: a Citadel building put up in the same pause gets its workers

The villager and fire caches follow the building query's `version`, not the number of buildings. A building that is
demolished, razed by a raid or burned down takes its fire entry with it. Old saves replay under the fixed rule; see
[the brief](briefs/done/74-a-citadel-building-put-up-in-the-same-pause-gets-its-workers.md).

## [2026-12-22] brief | Task 75 done: a running game survives a smaller window in the portal

A game that has started keeps its frame for as long as its page is open. Under 1280×640 the warning lies over it and
the frame is `inert`. A page opened small loads no game until the window fits. Noted on [portal.md](wiki/portal.md);
see [the brief](briefs/done/75-a-running-game-survives-a-smaller-window.md).

## [2026-12-22] repair | What tasks 74 and 75 left, and the slow Farm tests' limits

A building an army razes takes its fire entry with it, the fourth way a building leaves the town. The portal's
Fullscreen button is off while the size warning lies over the frame. Farm's hooks get 30 seconds, as its tests have, and
three slow simulation tests get larger limits of their own; no assertion changed.

## [2026-12-22] brief | Task 77 done: Farm's Skip stops at the next highlight, and is faster than 4x

The event feed counts every event it ever took, and Skip asks that count, not the feed's length, so it also stops once
the feed is full. Pause, Step and a speed button end a skip. One snapshot goes out per slice: on a busy laptop (load
average 36) Skip ran 91.5 ticks a second and 4x 78.7, measured in turns in one run. Before, they were 54.6 and 57.0 at
load 29. Noted on [architecture.md](wiki/architecture.md); see
[the brief](briefs/done/77-farms-skip-stops-at-the-next-highlight.md).

## [2026-12-22] done | Farm's and Citadel's panels sit whole in the window (brief 79)

A panel's start is a whole pixel (`panelStart` in `@engine/ui`), Farm places its panels again when the window changes,
the end panel has two columns and fits 640, and a long item name wraps in the bag. Outcome:
[task 79](briefs/done/79-panels-sit-whole-in-the-window.md).

## [2026-12-22] done | Farm names the keys that work, and MateQuest leaves browser shortcuts alone (brief 80)

Farm's words say right click for the tool and E for the bag, and the help lists Tab, J and M. MateQuest ignores keys
held with Ctrl, Alt or the command key. Outcome: [task 80](briefs/done/80-the-keys-do-what-the-games-say.md).

## [2026-12-22] done | Hollow's chronicle has words for every event (brief 81)

Governance, mortality, feuds and job changes read as sentences, select their people and filter as the brief says, and a
test walks every protocol ontology. Outcome:
[task 81](briefs/done/81-hollows-chronicle-has-words-for-every-event.md).

## [2026-12-23] todo | Tasks 82 to 86, from the owner's answers

Sound off is remembered, the frame counter is hidden and Farm's picture holds still with reduced motion
([82](briefs/done/82-sound-off-is-remembered-and-the-counter-is-hidden.md)). Farm's end panel gets "New run", and a run waits
two minutes for its player ([83](briefs/done/83-farms-end-panel-starts-a-new-run.md), after 78 and 82). Citadel says when an old
save plays out differently ([84](briefs/done/84-citadel-says-when-an-old-save-plays-out-differently.md)) and keeps the last town
([85](briefs/done/85-citadel-keeps-the-last-town.md), whose drawing the owner approved the same day). MateQuest's L works on
the map only, and two tabs keep each other's progress ([86](briefs/done/86-matequests-l-key-and-two-tabs.md)).

## [2026-12-23] done | Farm's help panel fits the smallest window, and a resize leaves the portal's page where it was

The help panel was higher than the window, so its last rows couldn't be seen. That is fixed: the keys are in one column
and the tools, personalities and farmer states in another, and it fits 1280x640. The portal moves focus to its warning
and back to the game without scrolling the page.

## [2026-12-23] done | Exports nobody uses are gone (brief 73)

Thirteen names that appeared only in their own file are deleted, and the glyph generator no longer writes the width and
height constants. Outcome: [task 73](briefs/done/73-exports-nobody-uses-go.md).

## [2026-12-23] done | The portal never scrolls when a game gets the focus, and three dead sprite helpers are gone

The game's frame also takes the focus when it has loaded and after Fullscreen; both now leave the page where the player
scrolled it. `makeBuilding`, `chimney` and `banner` in Citadel's `recipes/draw.ts` had no caller left and are deleted.

## [2026-12-23] done | Farm's page finds its run again, and says why a run didn't start (brief 78)

A lost connection comes back by itself to the same run, and Pip can be steered again. A run the server no longer has can be
started again with one button, and a refused start shows its reason. A seed out of range starts nothing. Outcome:
[task 78](briefs/done/78-farms-page-finds-its-run-again.md).

## [2026-12-23] done | Sound off is remembered, the frame counter is hidden, Farm can hold still (brief 82)

Farm and Citadel start muted when the player left them muted. Farm and Hollow no longer show the frame counter to players,
and Farm doesn't shake the picture for someone who asked the system for less motion. Outcome:
[task 82](briefs/done/82-sound-off-is-remembered-and-the-counter-is-hidden.md).

## [2026-12-23] done | Citadel says when an old save plays out differently (brief 84)

A save records how many people and buildings the town had. When a later version of the game replays it into another town,
the page says so with both pairs of numbers, and the town still loads. Outcome:
[task 84](briefs/done/84-citadel-says-when-an-old-save-plays-out-differently.md).

## [2026-12-23] done | Farm's end panel starts a new run, and a run waits two minutes (brief 83)

"New run" on the end panel opens the home screen, and the server keeps a run without its player for 120 seconds. Cuts of
up to 118 seconds found the run again in the browser, 122 did not.
[Outcome](briefs/done/83-farms-end-panel-starts-a-new-run.md).

## [2026-12-23] done | MateQuest's L works on the map only, and two tabs keep each other's progress (brief 86)

L no longer ends a fight, and a save joins what another tab stored: per topic the higher number, and every class star.
[Outcome](briefs/done/86-matequests-l-key-and-two-tabs.md).

## [2026-12-23] done | Farm's end panel says 1 day, and a tie is neck and neck

A run of one day read "after 1 days", and two leaders with the same gold were "separated by 0.0%".

## [2026-12-23] done | Citadel keeps the last town, and a lost one offers a new start (brief 85)

A closed tab costs ten seconds at most: the start dialog offers "Continue". A Challenge town that is lost pauses, and
"Start again" goes back to the two rulesets. Outcome:
[task 85](briefs/done/85-citadel-keeps-the-last-town.md).

## [2026-12-24] todo | The raw HTML parser is one patch behind

`hast-util-raw` 9.1.0 beside the forced `parse5` 8 drops the text that ends a raw HTML block; no page has one today.
[Todo](todos/the-raw-html-parser-is-one-patch-behind.md).

## [2026-12-24] todo | Task 87 filed: the docs build takes `domutils` 4.1 through a small layer of our own

Six advisories name `domutils` up to 4.0.2 and no package above it takes the fix. The owner chose to replace it. A
29-line layer over the fixed 4.1.2, tried in copies of two docs builds, leaves both audits clean and every built file
the same. [Task 87](briefs/done/87-the-docs-build-takes-domutils-through-a-layer-of-our-own.md).

## [2026-12-24] done | The docs build takes the fixed `domutils` (brief 87)

`npm audit` goes from 33 high to 0, with and without dev packages, and all 103 files of the docs site are the same byte for
byte. The layer is in `vendor/domutils-compat/`; why, and the day it goes, are on
[decisions.md](wiki/decisions.md). Outcome:
[task 87](briefs/done/87-the-docs-build-takes-domutils-through-a-layer-of-our-own.md).

## [2026-12-24] todo | Task 88 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-24 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 88](briefs/done/88-the-raw-html-parser-moves-to-9-2-2.md), The raw HTML parser moves to 9.2.2: hast-util-raw
  moves to 9.2.2, which reads raw HTML with the forced parse5 8.

## [2026-12-25] fix | The status page says MateQuest and the portal are live

[status.md](wiki/status.md) still called both not deployed. `/mathquest/` and `/games/` answer, each with a build of
2026-12-22.

## [2026-12-25] done | The docs site keeps the text that ends a raw HTML block (brief 88)

`hast-util-raw` goes from 9.1.0 to 9.2.2, which is written for the `parse5` 8 this repo forces. Two scratch pages with
`<div>y` lost the `y` before and keep it now. The old pair also moved the line breaks inside a table to the front of it;
the 24 pages with a table lose those blank lines in their source and look the same. Outcome:
[task 88](briefs/done/88-the-raw-html-parser-moves-to-9-2-2.md).
