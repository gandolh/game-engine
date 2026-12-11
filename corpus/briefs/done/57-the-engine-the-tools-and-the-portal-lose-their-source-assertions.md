# Task 57: The engine, the tools and the portal lose their source assertions

**Depends on:** Nothing. Build in number order: the cap number is shared.

**Builder:** Sonnet. Mechanical edits; the engine ones are run against all four games.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Why

The two rules are warnings since 2026-11-11 ([the todo](../../todos/the-rules-and-flags-left-lowered-for-now.md)):
`@typescript-eslint/no-non-null-assertion` (`eslint.config.js`, the `game-engine/non-null-warns` block) and dependency-cruiser's
`no-circular` (`.dependency-cruiser.cjs`). The controller proposed leaving both. the owner, 2026-12-11 chose "Both, split by area": one
brief per game, plus one for the engine, the tools and the portal, and a last one that turns the rules back to error
([brief 58](../todo/58-no-circular-and-no-non-null-assertion-are-errors-again.md)). `npm run lint` caps the warnings
(`--max-warnings 3553` today), so the number can only go down; each brief lowers it by what it removed.

This brief is the shared code's: the engine (`@engine/core`, `@engine/ui`), the tools and the portal. They have no cycles today (the tally of 39 has none outside the games).

## What there is

Assertions in source, 107 in all:

- `engine/core/src` 33 and `engine/ui/src` 19. The largest: `render/webgl2/renderer.ts` 7, `render/webgl2/water-pass.ts` 6,
  `agent/deliberate-system.ts` 3, `animation/clip.ts` 3, `debug/profiler.ts` 3, `icon/bake.ts` 3 (ui), `input/dispatcher.ts` 3
  (ui), `layout/layout.ts` 3 (ui), `input/hit-test.ts` 1 (ui).
- `tools/` 45: `world-preview` 10 (`src/index.ts`), `run-sim` 21 (probes: `probe-festival.ts` 7, `probe-70.ts` 4,
  `probe-59.ts` 3), `citadel-sim` 10 (`scenarios/helpers.ts` 3, `run-core.ts` 2, `scenarios/sack.ts` 2), `image-patches` 4.
- `portal` 10, all in `portal/scripts/cards.ts` (the portal's `src` has none).

## How to do it

Counts below are from one ESLint JSON run and one dependency-cruiser run on 2026-12-11 at commit `caf29641`
(`nice -n 10 npx eslint . -f json`, and `npx depcruise "engine/*/src" "games/*/*/src" "tools/*/src" portal/src` with
the repo's config). "Source" is every file the house style does not count as a test: not `*.test.*`, `*.spec.*`,
`*-spec.*`, nor a file in a `test`, `tests`, `__tests__`, `testing` or `e2e` folder. Tests keep their assertions: brief 58
sets the rule off for them. Re-run `npx eslint <your folders> -f json` for the exact lines.

**Removing an assertion.** Replace each `!` on source with a real check, whichever fits the line:

- a guard, when the missing case is legitimate and the code has a sensible way on (`if (x === undefined) continue;`);
- an early return, when nothing is left to do;
- a default (`?? 0`, `?? []`), when the absent value means "none" in the domain;
- a thrown `Error` with a reason naming the thing and its id (`throw new Error(\`farmer ${{id}} has no home\`)`), when
  absence means the sim state is corrupt and carrying on would hide it.

Never swap it for a different `!`, an `as` cast, a `// eslint-disable`, or a `@ts-expect-error`. Prefer changing the shape
(iterate with `for...of` or `entries()`, destructure with a default, narrow once above a loop) over a check per use.
Write the checks inline: the repo has no shared `invariant` helper and this brief does not add one.

**A guard must not move an `Rng` draw or a tick.** If the value is always there, the new branch never runs and the draw
order is the same. If you find a case where the value can be absent and a draw happens after it, stop on that line,
keep the old behaviour in the new check, and write the case up in the outcome.

**Untangling a cycle.** Read the edge list below, not the whole graph. Where the edge is `import type`, move the type (or
the constant) both files need into a new module that imports neither, and import it from both; keep the public barrel's
exports as they are. Where a value import closes the loop, pass the dependency in as an argument or move the function to the
lower of the two files. A cycle is gone when `npx depcruise` for the area lists none, not when a rule is silenced. No
behaviour change: the files only move code around.

**Lowering the cap.** After your change, run `npm run lint` and set `--max-warnings` in the root `package.json`'s `lint`
script to the warning count it prints. Briefs 52 to 57 run in number order, so read the current value; do not assume 3553.

Engine code runs in every game, so a wrong guard here moves all four sims. In the renderer (`renderer.ts`, `water-pass.ts`) a
missing GL object, uniform or attribute is a setup failure: throw with the name of the thing (`shader program "water"
has no uniform "uTime"`), outside the per-frame path where you can, and add no allocation to a per-frame loop. The tools
and the portal's `cards.ts` are scripts: a thrown error with a reason is the right answer almost everywhere.

## Determinism, before and after

The engine feeds every game, so run all four games' checks (each is named in briefs 52 to 56):

- `npm run check-determinism -w @tool/run-sim` and `npm test -w @farm/sim-core -- snapshot-builder` (Farm).
- `npm test -w @citadel/sim-core` and, if brief 54 is done, its `determinism.test.ts` (Citadel).
- `npm run check-determinism -w @tool/hollow-sim` (Hollow).
- `npm test -w @mathquest/sim-core`, whose determinism tests are at `sim-bootstrap.test.ts:546` and after (MateQuest).
- `npm test -w @engine/core`, including `runtime/rng.test.ts:6`.
- Baselines: `SEED=7 MAX_DAYS=10 npm run sim`, `npm run sim:citadel` and `npm run sim:hollow` output, saved before the
  first edit and diffed after (ignore a line that prints elapsed time).

## What to do

1. Run the checks; save the baselines.
2. Remove the engine assertions (core, then ui), running `npm test -w @engine/core -w @engine/ui` after each package.
3. Remove the tools' and the portal's.
4. Lower the cap.
5. Run every check again and diff the baselines. The tools: run `npm test -w @tool/run-sim -w @tool/citadel-sim -w
   @tool/image-patches` and the portal's tests; run `npm run preview` (the world-preview smoke `npm run gates` names) once.

## Files you own

- `engine/core/src`, `engine/ui/src`, `tools/*/src`, `portal/scripts/cards.ts` (non-test files).
- Root `package.json` (the `--max-warnings` number only).
- Corpus: the outcome, [log.md](../../log.md) (one entry, as the done briefs do), and [status.md](../../wiki/status.md) only if a line there names the warning count.

## Acceptance

- [ ] `npx eslint engine tools portal` reports no `no-non-null-assertion` on a non-test file; the change added no `as` cast, `eslint-disable` or `@ts-expect-error`.
- [ ] `--max-warnings` equals the warning count `npm run lint` prints.
- [ ] Every determinism check passes and the three baseline diffs are empty.
- [ ] No per-frame allocation was added in the WebGL renderer (name in the outcome how each guard there stays outside the frame loop or allocates nothing).
- [ ] `npm run check` exits 0 (it keeps going after a failure; read the whole output), and `bash corpus/lint.sh` passes.
- [ ] The outcome in the brief says: the assertions removed per folder, the cycles removed, the cap before and after, the before and after of the determinism checks, and any line that kept an old behaviour inside a new check.

## Owner steps

None. Nothing changes in the games' behaviour, so these ride along with the next deploy of each game.

## Outcome (2026-12-11)

Built in 55635ac5. No behaviour changed, so it rides along with the next deploy of each game.

| Folder | Assertions removed |
|---|---|
| `engine/core/src` | 33 |
| `engine/ui/src` and `engine/ui/tools/hex-to-glyphs.ts` | 17 + 2 |
| `tools/run-sim` | 21 |
| `tools/world-preview` | 10 |
| `tools/citadel-sim` | 10 |
| `tools/image-patches` | 4 |
| `portal/scripts/cards.ts` | 10 |
| **All** | **107** |

No cycles to remove: there were none outside the games. `--max-warnings` went from 3106 to 2999.

- **The shapes.** The ECS query iterator fills its pooled buffer with `push` and stops at the first empty slot; an animation clip
  keeps its first and last frame from the constructor's empty check; needs decay walks `Object.values`; the profiler copies the
  ring with `set` and sums the copy; the a11y mirror hands the checkbox's `<input>` to its listener; focus cycling picks the
  next node in one index expression, which also covers the empty list; layout reads a child's measured size through one
  local `measuredSize` that names the node. `Rng.pick` now takes only arrays whose items are never `undefined`
  (`T extends NonNullable<unknown> | null`): every caller in the four games already did, and `npm run typecheck` proves it.
  The tools read PNG bytes with `Buffer.readUInt8`, which throws on a bad offset.
- **The WebGL renderer adds no per-frame allocation.** `renderer.ts`: the UI-quad loop checks the slot and throws by name; the
  check allocates nothing unless it throws. The hex helpers in `renderer.ts` and `water-pass.ts` do the same six-character
  concatenation as before, with `charAt` in place of the index (water-pass's runs once at module load; the renderer's runs per
  frame on six-digit palette colours, where the three-digit branch never runs).
- **Named throws where a value was assumed:** an agent in the deliberation query without its fsm, personality or intentions; a
  path waypoint past the coordinates WebAssembly returned; a picked item that reads back `undefined`; a UI-queue slot that is
  empty; a checkbox entry without its `<input>`; an icon without a recipe; a font without its fallback glyph; a node arranged
  before it was measured; in the scripts, a reported run without an event log, a probe's missing seed or festival day, and a
  palette with no swatch.
- **No `Rng` draw moved, and no line kept an old behaviour inside a check.** `Rng.pick` still checks for an empty array before
  it draws.
- **Determinism, before and after, all identical** (the outputs were saved before the first edit):
  - Farm: `check-determinism` passed; `SEED=7 MAX_DAYS=10 npm run sim` and a 60-day run at seed 3 print the same.
  - Citadel: 18 `sim:citadel` reports (6 scenarios × 3 seeds), the state-hash script and the client render hashes.
  - Hollow: 9 research runs (3 seeds × off, stub, contrarian) with their exports, `check-determinism` passed, the snapshot and
    client hashes.
  - MateQuest: the seeded runs, maps, upgrade rolls and screens hash the same.
  - `npm test -w @engine/core` (817 tests, `runtime/rng.test.ts` among them) and `-w @engine/ui` (232) pass.
  - `npm run preview` writes a byte-identical `world-preview.png`.
- The tools' tests (run-sim 27, citadel-sim 8, image-patches 3) and the portal's 12 pass.
- `npm run check`: typecheck, lint, conventions and tests passed on the first run; format:check flagged three files Prettier
  wanted rewrapped. After `prettier --write` on them, `npm run format:check` passes.
