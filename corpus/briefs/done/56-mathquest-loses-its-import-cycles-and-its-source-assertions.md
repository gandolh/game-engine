# Task 56: MateQuest loses its import cycles and its source assertions

**Depends on:** Nothing. Build in number order: the cap number is shared. [Brief 59](../todo/59-the-block-number-reads-against-the-sky.md) edits one client file this brief may touch (`ui/combat-fx.ts`); either order works.

**Builder:** Sonnet. Three small cycles and 53 mechanical edits.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Why

The two rules are warnings since 2026-11-11 ([the todo](../../todos/the-rules-and-flags-left-lowered-for-now.md)):
`@typescript-eslint/no-non-null-assertion` (`eslint.config.js`, the `game-engine/non-null-warns` block) and dependency-cruiser's
`no-circular` (`.dependency-cruiser.cjs`). The controller proposed leaving both. the owner, 2026-12-11 chose "Both, split by area": one
brief per game, plus one for the engine, the tools and the portal, and a last one that turns the rules back to error
([brief 58](../todo/58-no-circular-and-no-non-null-assertion-are-errors-again.md)). `npm run lint` caps the warnings
(`--max-warnings 3553` today), so the number can only go down; each brief lowers it by what it removed.

This brief is MateQuest's: its 3 cycles and its 53 source assertions.

## What MateQuest has

Assertions in source: `games/mathquest/client` 31, `games/mathquest/sim-core` 22 (53). The largest: `client/src/ui/combat-screen.ts`
15, `sim-core/src/run/map.ts` 14, `client/src/ui/map-screen.ts` 13, `sim-core/src/combat/generators.ts` 3,
`sim-core/src/snapshot-builder.ts` 3.

Cycles, 3, all in sim-core:

- `run/charms.ts:1` imports `type { Item, LootTier }` from `loot.ts`, which imports `CHARM_CHANCE, CHARM_ITEMS, type
  CharmId` from `charms.ts` (`loot.ts:3`). Fix: the item and tier types move to a leaf module, or `charms.ts` stops needing
  them.
- `run/enemies.ts:3` imports `type { Zone }` from `map.ts`, which imports `BOSS_GRADE` from `enemies.ts` (`map.ts:3`). Fix:
  `Zone` or `BOSS_GRADE` moves to a leaf module (a constant used by both is the simpler move).
- `sim-bootstrap.ts:14` imports `buildGameSnapshot` from `snapshot-builder.ts`, which imports `type { GameSnapshot, RunMode,
  RunView }` from `sim-bootstrap.ts` (`snapshot-builder.ts:17`). Fix: the three types move to a leaf module; `sim-bootstrap.ts`
  re-exports them if `index.ts` or a client imports them from there.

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

`run/map.ts` generates the run's map from the seed: a guard there must not skip a draw (`run/map.test.ts:27` pins the draws).

## Determinism, before and after

MateQuest has no headless tool, so its checks are the tests and one throwaway script:

- `games/mathquest/sim-core/src/sim-bootstrap.test.ts:546`, "the SAME seed + the SAME command script -> an IDENTICAL
  GameSnapshot sequence", and `:582` (across a rest node and `newRun`); the M4a, M4b and M4c determinism guards at `:825`,
  `:1038` and `:1191`; `run/map.test.ts:27`.
- A baseline the tests cannot give: a script, kept out of the repo, that plays the same scripted run as the test at `:546`
  for seeds 1, 2 and 777 and prints a hash of each `JSON.stringify` snapshot sequence. Run it before the first edit and
  after; the hashes must be equal.

## What to do

1. Run `npm test -w @mathquest/sim-core` and the hash script; save the hashes.
2. Untangle the 3 cycles; run `npx depcruise "games/mathquest/*/src" --config .dependency-cruiser.cjs`.
3. Remove the 22 sim-core assertions, then the 31 client ones (`combat-screen.ts` and `map-screen.ts` index slot arrays
   of buttons and nodes: iterate with `entries()` or check once above the loop).
4. Lower the cap.
5. Run the tests and the hash script again, `npm test -w @mathquest/client`, and open the game once in the dev server to
   play a fight and see the map.

## Files you own

- `games/mathquest/*/src` (non-test files).
- Root `package.json` (the `--max-warnings` number only).
- Corpus: the outcome, [log.md](../../log.md) (one entry, as the done briefs do), and [status.md](../../wiki/status.md) only if a line there names the warning count.

## Acceptance

- [ ] `npx depcruise "games/mathquest/*/src" --config .dependency-cruiser.cjs` lists no `no-circular` violation.
- [ ] `npx eslint games/mathquest` reports no `no-non-null-assertion` on a non-test file; the change added no `as` cast, `eslint-disable` or `@ts-expect-error`.
- [ ] `--max-warnings` equals the warning count `npm run lint` prints.
- [ ] The determinism tests pass and the snapshot hashes are equal before and after.
- [ ] `npm run check` exits 0 (it keeps going after a failure; read the whole output), and `bash corpus/lint.sh` passes.
- [ ] The outcome in the brief says: the assertions removed per folder, the cycles removed, the cap before and after, the before and after of the determinism checks, and any line that kept an old behaviour inside a new check.

## Owner steps

None. Nothing changes in the games' behaviour, so these ride along with the next deploy of each game.

## Outcome (2026-12-11)

Built in 02e11969. No behaviour changed, so it rides along with MateQuest's next deploy.

| File | Assertions removed |
|---|---|
| `client/src/ui/combat-screen.ts` | 15 |
| `client/src/ui/map-screen.ts` | 13 |
| `client/src/ui/levelup-screen.ts`, `loot-screen.ts`, `run-over-screen.ts` | 1 each |
| `sim-core/src/run/map.ts` | 14 |
| `sim-core/src/combat/generators.ts`, `snapshot-builder.ts` | 3 each |
| `sim-core/src/run/progression.ts` | 2 |
| **All** (client 31, sim-core 22) | **53** |

All 3 cycles are gone (`npx depcruise "games/mathquest/*/src"`: no violation). `--max-warnings` went from 3159 to 3106.

- **The cycles.** `Item`, `LootTier` and `CharmId` are in `run/item.ts`; `BOSS_GRADE` moved from `enemies.ts` to
  `run/constants.ts`; `RunMode`, `RunView` and `GameSnapshot` are in `game-snapshot.ts`, which `sim-bootstrap.ts`
  re-exports. The barrel exports what it did. Two tests import `CharmId`, `Item` and `LootTier` from `./item` now; their
  assertions are unchanged.
- **The shapes.** `generateMap` builds its rows as lists of draft nodes and links them by position. The three copies of
  the same shuffle (map, problem generators, upgrade offers) are one `shuffled(items, rng)` in `shuffle.ts`, drawing in the
  same order. The combat keypad is built row by row, the choice buttons and the map's columns are walked with `entries()`,
  and the run-over labels sit in a `Map` keyed by topic.
- **Determinism, before and after, all identical.** The sim-core determinism tests pass. A hash script outside the repo:
  the scripted run from the test at `sim-bootstrap.test.ts:546` for seeds 1, 2 and 777, 40 mixed playthroughs, 8,000
  generated maps, 10,000 upgrade rolls, and the client's map frames and every screen in Romanian and English.
- **No `Rng` draw moved, and no line kept an old behaviour inside a check.** Four places throw by name where a missing
  value used to pass on as `undefined`: a snapshot in combat, level-up or loot mode without its fight or its offers, and a
  map screen with no zones.
- **In the browser** (dev server, seed 1, grade II): five fights with typed and comparison problems, two level-ups, the loot
  screen and the map after each node. No console error. One older glitch shows: a ground tile at the map's bottom-left edge
  takes the mountain colours, because `zoneAtX` falls back to the last zone for a point left of the first. The frames before
  the change show it too, so it stays as it was.
