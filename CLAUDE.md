# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A **four-game monorepo on one shared TypeScript ECS engine**:

- **Farm Valley** — 21 farmers (20 BDI AI personalities + the playable **Pip**) compete over 100 in-game days. Mostly a watch-it-play sim.
- **Citadel** — a settlement/RTS sim (economy, raids, sieges, fire/disease) on the same engine.
- **Hollow** — a generational social-emergence sim / research instrument: needs, relationships, lineage, governance, mortality; the only game with a **3D** layer (`@engine/core/render3d`).
- **MateQuest** — a Romanian-curriculum (**grades I–IV**) math roguelike where solving a problem *is* the combat action. UI defaults to Romanian. *(The design was drawn against the curriculum's full I–VIII ladder; the game implements the primary band. Narrowed to match the code 2026-09-19 — see [mathquest-overview.md](corpus/wiki/mathquest-overview.md) → Scope decision.)*

See [README.md](README.md) for the player-facing pitch and [corpus/](corpus/) for the project's living design wiki.

## Read the corpus first

`corpus/` is an LLM-maintained wiki and the source of truth for design intent — prefer it over scattered notes, and fold durable, reusable findings back into it (a wiki page + a `log.md` entry) instead of leaving them in chat or personal memory. Before non-trivial work:
- Start at [corpus/index.md](corpus/index.md), then drill into [corpus/wiki/architecture.md](corpus/wiki/architecture.md), [corpus/wiki/decisions.md](corpus/wiki/decisions.md), and [corpus/wiki/status.md](corpus/wiki/status.md).
- **Use the project's words.** [corpus/wiki/glossary.md](corpus/wiki/glossary.md) is the vocabulary of record — one name per concept plus the synonyms it displaces (a *tick* is not a *frame*; new work is a *spec* in `corpus/todos/`, not a *brief*; `villager` always gets qualified with the game). A term used against its definition is a finding, not a typo.
- [corpus/routing.md](corpus/routing.md) says which layer answers which question and how work routes here — including where the personal skills' paths differ from this repo's (work specs go to `corpus/briefs/todo/`, captured ideas to `corpus/todos/`).
- For player-facing / interaction systems (the playable farmer **Pip**, hotbar, hover tooltips, feature collision, bridges, plot layout, world widening), see [corpus/wiki/player-and-interaction.md](corpus/wiki/player-and-interaction.md).
- Each game has one design-of-record page: [citadel-overview.md](corpus/wiki/citadel-overview.md), [hollow-overview.md](corpus/wiki/hollow-overview.md), [mathquest-overview.md](corpus/wiki/mathquest-overview.md) (Farm's is [overview.md](corpus/wiki/overview.md)).
- [corpus/CLAUDE.md](corpus/CLAUDE.md) explains the brief/wiki workflow and the source-of-truth ordering (actual code > a `done/` brief > wiki > prototype README).
- Wiki pages may have drifted — verify any path/function/commit a page names before acting on it.

## Repository layout

npm workspaces, grouped by the dependency seam (`engine/*`, `games/*/*`, `tools/*`):

```
engine/
  core            @engine/core          generic ECS engine (subpath exports: /ecs /render /sim /runtime /input …)
  ui              @engine/ui            shared in-canvas UI toolkit (text/icons/widgets/layout/theme), used by Farm, Citadel, MateQuest and Hollow (Hollow's overlay draws its action icons from it)
  wasm-modules    @engine/wasm-modules  AssemblyScript kernels (pathfinder, noise, rng, floodfill)
games/
  farm/
    sim-core      @farm/sim-core        Farm Valley sim: systems, agents, world, protocols, economy
    client        @farm/client          browser client (Vite) — talks to the sim server over WebSocket
    server        @farm/server          Node WebSocket sim host (the Farm sim runs here)
    atlas-recipes @farm/atlas-recipes   per-asset pixel recipes the atlas-builder bakes
  citadel/
    sim-core      @citadel/sim-core      Citadel sim logic
    client        @citadel/client        browser client (Vite) — runs the sim in an in-browser Web Worker
    server        @citadel/server        Node WebSocket sim host for Citadel online MP (solo runs in a Worker)
  hollow/
    sim-core      @hollow/sim-core       Hollow sim: needs, relationships, lineage, jobs, governance, mortality
    client        @hollow/client         browser client (Vite) — Web Worker sim + a 3D scene + research surfaces
  mathquest/
    sim-core      @mathquest/sim-core     MateQuest sim: combat resolve, problem generators, map/runs, mastery
    client        @mathquest/client       browser client (Vite) — runs the sim in an in-browser Web Worker
tools/
  run-sim         @tool/run-sim          headless deterministic Farm sim (no browser, no server)
  world-preview   @tool/world-preview    renders the Farm world/atlas to a PNG
  atlas-builder   @tool/atlas-builder    builds the sprite atlas from pixel recipes
  citadel-sim     @tool/citadel-sim      headless Citadel sim
  hollow-sim      @tool/hollow-sim       headless Hollow sim (+ metrics/chronicle export)
  image-patches   @tool/image-patches    cuts a painted image into static-layer patches; `npm run harness` is a dev page for the patched static layer
portal            @game-engine/portal    the games portal at /games: a card per game, each played in a frame (imports no game)
```

**Dependency rule (enforced):** `@engine/wasm-modules` → `@engine/core` → `{@farm/sim-core, @citadel/sim-core, @hollow/sim-core, @mathquest/sim-core}` → the matching clients/servers. The engine is generic and never imports a game; **no game imports another game.**

## Commands

Run from the repo root:

```bash
npm install
npm run build-wasm     # NOT required after clone — wasm artifacts are committed
npm run dev            # Farm Valley: sim server + browser client together (vite :5173)
npm run server         # just the Farm sim server (WebSocket :8787)
npm run citadel        # Citadel: sim server (:8788) + client (vite :5174) together; open ?mp for online MP (solo runs in a Web Worker, no server)
npm run hollow         # Hollow client (vite :5175) — sim runs in an in-browser Web Worker, no server
npm run mathquest      # MateQuest client (vite :5176) — sim runs in an in-browser Web Worker, no server
npm run portal         # the games portal (vite :5177); `npm run serve-all -w @game-engine/portal` serves it with the four built games from one origin
npm run build          # production build of the Farm client
npm run typecheck      # tsc --noEmit across all workspaces — run before committing
npm run check          # typecheck, lint, format:check, check:conventions, test — run before every hand-back. It keeps going after a
                        # failing step and prints one line per step, then the end of each failure. The whole output stays in
                        # node_modules/.cache/check/last.log, so read that log rather than running the gate again. While you
                        # work, `npm run check:fast` and any test file you touched are enough; run the full gate once, after
                        # your last change.
npm run check:fast     # typecheck, then ESLint on the files changed against HEAD (what the Stop hook runs)
npm run lint           # eslint . --max-warnings <ceiling>; the ceiling only goes down
npm run format         # Prettier at 120 columns over the code files (format:check just checks)
npm run gates          # the FULL gate sequence: typecheck -> lint -> format:check -> conventions -> test -> build -> four startup smokes
                        # (sim, sim:citadel, sim:hollow, preview) -> pack-smoke. There is NO hosted
                        # CI — the GitHub Actions workflow was removed 2026-09-19 — so nothing runs
                        # this for you. The smokes are the point: typecheck and tests both stayed
                        # green through a .glsl import break that threw on every real entry point.
npm run test           # vitest run across all workspaces
npm run sim            # headless deterministic Farm sim (no browser, no server, no Worker)
npm run sim:citadel    # headless Citadel sim
npm run sim:hollow     # headless Hollow sim (+ metrics / chronicle export)
npm run preview        # render the Farm world to a PNG (world-preview)
npm run atlas          # rebuild the sprite atlas
npm run build-engine   # build @engine/core's dist/ (for npm pack/publish; not needed for in-repo dev)
npm run build-ui       # build @engine/ui's dist/ (for npm pack/publish; not needed for in-repo dev)
npm run pack-smoke     # npm-pack @engine/core + @engine/ui + @engine/wasm-modules, install the tarballs
                        # into examples/library-consumer (outside the workspaces, so it resolves from
                        # tarballs, not source) and run its Node smoke — proves the publish contract, not
                        # just that `npm pack` exits 0. ~7-12s; also the last step of `npm run gates`.
```

Single test / single workspace (tests live in the package that owns the code):

```bash
npm run test -w @engine/core                                  # one workspace
npm run test -w @farm/sim-core -- src/systems/economy/market.test.ts  # one file (sim systems live in @farm/sim-core)
npm run test -w @farm/sim-core -- -t "name of test"           # by test name
```

Headless sim knobs (env vars on `npm run sim`): `SEED`, `TICKS_PER_DAY` (default 1200), `MAX_DAYS` (default 100), `EXPORT=csv|json`, `EXPORT_FILE`, and `CHECK_DETERMINISM=1` (or `npm run check-determinism -w @tool/run-sim`) to run the same seed twice and assert byte-identical results.

## Locked conventions (do not relitigate — see decisions.md)

- **No `.js` import suffixes.** TypeScript-style extensionless imports throughout.
- **Pinned versions.** No `^`/`~` in any `package.json` — reproducibility wins.
- **Prettier at 120 columns; the house style is vendored.** The reformat commit is in `.git-blame-ignore-revs` (`git config blame.ignoreRevsFile .git-blame-ignore-revs`); `vendor/house-style/` is a generated copy (`npm run house-style:sync`), never hand-edited; `!` has a lint ceiling that only goes down.
- **TypeScript strict**, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` (see [tsconfig.base.json](tsconfig.base.json)). No `any`; an unavoidable one carries an `eslint-disable` with its reason.
- **A fixed palette is enforced per game.** Every color (sprites, tiles, particles, day/night wash, HTML/canvas UI) must come from named palette-role constants, never a raw hex literal. **Engine + Farm use EDG32** (`EDG.*` in [palette.ts](engine/core/src/render/palette.ts)); **Citadel and Hollow use Apollo-46** (`CITADEL_PAL.*` in [citadel-palette.ts](games/citadel/client/src/render/citadel-palette.ts), imported as `CITADEL_PAL as EDG` so role names are shared; `HOLLOW_PAL` in [hollow-palette.ts](games/hollow/client/src/render/hollow-palette.ts)); **MateQuest uses Resurrect-64** (`MATE_PAL` in [mate-palette.ts](games/mathquest/client/src/render/mate-palette.ts)). The guard test ([palette.test.ts](engine/core/src/render/palette.test.ts)) is **per-scope by path**: `games/citadel/` and `games/hollow/` are validated against Apollo, `games/mathquest/` against Resurrect-64, everything else against EDG32. The engine never imports a game, so each non-EDG swatch list is inlined in the engine-side scan and pinned to its game's module by a colocated test there. (Decision 2026-07-13; see corpus citadel-decisions #28.)
- **WebGL2 is the only render backend.** Canvas2D and WebGPU were both deleted 2026-08-18; `createRenderer` takes no `backend` option. Shaders are **GLSL ES 3.00** (`#version 300 es`, a `precision` qualifier in fragment shaders, no colour literals) and a per-directory `glsl-lint.test.ts` enforces it. Hollow's 3D layer lives in `engine/core/src/render3d/webgl2/`. See corpus [decisions.md](corpus/wiki/decisions.md) (Renderer).
- **Engine never imports a game; no game imports another game.** `@engine/core` is generic; it is consumed by four independent stacks — Farm (`@farm/sim-core` → `@farm/client`/`@farm/server`), Citadel (`@citadel/sim-core` → `@citadel/client`/`@citadel/server`), Hollow (`@hollow/sim-core` → `@hollow/client`) and MateQuest (`@mathquest/sim-core` → `@mathquest/client`). Enforced repo-wide by [engine/core/src/layering.test.ts](engine/core/src/layering.test.ts), which scans every game and tool source root by path.

## Architecture essentials

**Layering** (`@engine/wasm-modules` → `@engine/core` → game sim-cores → game clients/server). The engine exposes subpath exports (`@engine/core/ecs`, `/render`, `/sim`, `/input`, …) from TS source directly — no build step for the engine.

**Determinism is load-bearing.** All randomness flows through the seeded mulberry32 [`Rng`](engine/core/src/runtime/rng.ts) with named `fork(label)` derivation. **Never** use `Math.random()` or `Date.now()` in sim code — the host's `setInterval` is wall-clock *pacing only*; a tick's output depends solely on the tick count. Prove behavior-preserving refactors with multi-seed `EXPORT=json` diffs, not just a determinism check (which only proves reproducibility).

**ECS** ([engine/core/src/ecs/world.ts](engine/core/src/ecs/world.ts)) is in-house (replaced miniplex). `world.spawn/query/despawn`; queries are cached by sorted component-key set and kept live as components are added/removed. Iterating a query takes a pooled private copy, so despawning mid-loop is safe.

**Sim ↔ render boundary (the big one).** The ECS world + scheduler always run *somewhere off the render path*, behind a snapshot stream — but the transport differs per game:
- **Farm Valley** runs the sim **server-side** in [@farm/server](games/farm/server/) ([sim-host.ts](games/farm/server/src/sim-host.ts)). The browser client ([@farm/client](games/farm/client/), [net/sim-client/](games/farm/client/src/net/sim-client/)) opens a **WebSocket** to it, receives one `RenderSnapshot` per tick (during a Skip, one per slice of ticks), and interpolates between the latest two using `alpha`. `npm run dev` starts both via [scripts/dev.mjs](scripts/dev.mjs).
- **Citadel, Hollow and MateQuest** run the sim in an **in-browser Web Worker** ([citadel](games/citadel/client/src/worker/sim-worker.ts), [hollow](games/hollow/client/src/worker/sim-worker.ts), [mathquest](games/mathquest/client/src/worker/sim-worker.ts)) and post snapshots over `postMessage`. Citadel additionally has a server for online MP.
- **Headless [run-sim](tools/run-sim/) / [citadel-sim](tools/citadel-sim/) / [hollow-sim](tools/hollow-sim/) and all tests** drive the scheduler directly on the main thread — no server, no Worker.

So `bootstrapSim()` (in [@farm/sim-core](games/farm/sim-core/src/sim-bootstrap.ts)) must stay transport-agnostic; anything server- or Worker-only lives in the server / client packages.

**Scheduler order matters.** [sim-bootstrap.ts](games/farm/sim-core/src/sim-bootstrap.ts) registers systems in a deliberate sequence (e.g. EncounterSystem → EncounterTradeSystem → PerceiveSystem, which clears inboxes; EventFeed must snoop messages before PerceiveSystem clears and MarketSystem drains them). Read the game's section of [corpus/wiki/scheduler-order.md](corpus/wiki/scheduler-order.md) before reordering — the ordering encodes real data dependencies.

**Agents are BDI components + a per-tick FSM.** Each farmer carries `Beliefs`/`Desires`/`Intentions`/`FsmState`/`Personality` (component types defined in [@engine/core/ecs](engine/core/src/ecs/components.ts), used by Farm). The FSM cycles PERCEIVE → ACT (and WAIT_DAY/night phases). [DeliberateSystem](games/farm/sim-core/src/systems/cognition/deliberate.ts) dispatches by `personality.kind` through a registry ([agents/registry.ts](games/farm/sim-core/src/agents/registry.ts)); each personality file (`agents/conservative.ts`, etc.) self-registers via a side-effecting import in `sim-bootstrap.ts`. Personalities compose shared `deliberate*` helpers (`agents/watering.ts`, `bean-valuation.ts`) into a prioritized intention queue.

**Message bus** ([engine/core/src/sim/message-bus.ts](engine/core/src/sim/message-bus.ts)) is generic pub/sub with FIPA-ACL-style `performative` + `ontology` + body (mirrors the Python SPADE prototype). `send` queues inflight; `flush()` (called by InboxDispatchSystem inside the tick) swaps inflight→deliverable; `notifySubscribers()` (called by the sim host after each tick) dispatches to ontology subscribers. Protocol definitions live in [games/farm/sim-core/src/protocols/](games/farm/sim-core/src/protocols/).

**WASM modules** (AssemblyScript in [engine/wasm-modules/](engine/wasm-modules/)) provide the pathfinder + noise/rng/floodfill kernels. Compiled artifacts are committed in **both** [engine/wasm-modules/dist/](engine/wasm-modules/dist/) (canonical — it's what the package's own `exports` map resolves, and what the Farm server, `@tool/run-sim`, and their tests read) and [games/farm/client/public/wasm/](games/farm/client/public/wasm/) (a Vite public-dir URL contract the browser client loads at runtime), so a fresh clone needs no wasm build step. The host instantiates the pathfinder from bytes; the headless runner can fall back to the pure-JS [js-pathfinder.ts](games/farm/sim-core/src/world/js-pathfinder.ts) (both satisfy `PathfinderLike`). Re-run `npm run build-wasm` and commit the artifacts in both locations when you change AssemblyScript sources — `npm run test -w @engine/wasm-modules` (the drift guard) fails if a source changed without a rebuild.

## Tests

Vitest, `node` env for `@engine/core`, `jsdom` env for the browser clients (UI/DOM). Tests live beside their source as `*.test.ts`. System and agent tests live in `@farm/sim-core` and drive `bootstrapSim()` directly — the canonical way to exercise sim behavior without a browser or server.

**A workspace with no `test` script is silently skipped** by `npm run test` — turbo only runs the task where it is declared, with no warning. One is deliberately test-less, and this is the record of that choice:

- **`@tool/world-preview`** — a thin PNG renderer over `@farm/sim-core`; its logic is covered where it lives, and its output is judged by eye.

`@engine/wasm-modules` **does** declare `test` — `node build/check-drift.mjs` (audit-29), a fast, toolchain-free sha256 comparison that fails if a `src/*.ts` kernel was edited without a rebuild, or if the two committed artifact locations (`dist/` vs `games/farm/client/public/wasm/`) have drifted apart. It is not a behavioral test of the kernels themselves — that coverage is still consumer-side, via `engine/core/src/wasm/pathfinder.test.ts` (uses the compiled `.wasm`) and `npm run typecheck -w @engine/wasm-modules` (type-checks all four AssemblyScript sources).

Every other workspace declares `test`. If you add one, declare a `test` script even if the suite starts thin, or it will not be gated. Tests in `@tool/run-sim` / `@tool/citadel-sim` must stay unit-scoped — **no test in those packages may boot a sim** (constrained hardware).

## brief-board

Brief progress goes on brief-board. Run `brief-board guide` before you
start or resume a brief, and follow it.
