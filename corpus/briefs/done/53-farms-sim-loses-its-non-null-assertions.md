# Task 53: Farm's sim loses its non-null assertions

**Depends on:** [Brief 52](52-farm-loses-its-import-cycles-and-its-client-and-server-assertions.md) (same package, and it moves types in files this brief edits).

**Builder:** Sonnet. 159 edits in a deterministic sim, guarded by the determinism checks; no design in them.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Why

The two rules are warnings since 2026-11-11 ([the todo](../../todos/the-rules-and-flags-left-lowered-for-now.md)):
`@typescript-eslint/no-non-null-assertion` (`eslint.config.js`, the `game-engine/non-null-warns` block) and dependency-cruiser's
`no-circular` (`.dependency-cruiser.cjs`). The controller proposed leaving both. the owner, 2026-12-11 chose "Both, split by area": one
brief per game, plus one for the engine, the tools and the portal, and a last one that turns the rules back to error
([brief 58](../todo/58-no-circular-and-no-non-null-assertion-are-errors-again.md)). `npm run lint` caps the warnings
(`--max-warnings 3553` today), so the number can only go down; each brief lowers it by what it removed.

This is the second Farm brief. It takes the assertions in `games/farm/sim-core/src`.

## What Farm's sim has

159 assertions in source across `games/farm/sim-core/src`; the largest files, from the 2026-12-11 run:
`systems/act/handlers/farming.ts` 14, `render-systems/geometry.ts` 10, `systems/travel/path.ts` 10,
`systems/world-time/tile-features.ts` 10, `world/bridge-graph.ts` 9, `world/island-placement.ts` 6,
`agents/watering/port.ts` 5, `agents/watering/water.ts` 5. Its cycles are gone after brief 52.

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

Farm's sim is the repo's strictest determinism case (21 farmers, seeded `Rng`, 100 days): the sim's decisions are made in
fixed order, so a guard that skips a farmer, a tile or a draw changes every later tick. In `path.ts` and
`tile-features.ts` an absent neighbour or tile is usually a real case (the map's edge): there a guard or a default
that keeps the old result is right. In `farming.ts` and the handlers an absent plot or farmer is a bug: throw, with the id.

## Determinism, before and after

- `npm run check-determinism -w @tool/run-sim` (same seeds twice, byte-identical; `tools/run-sim/package.json`).
- `npm test -w @farm/sim-core -- snapshot-builder`: `games/farm/sim-core/src/snapshot-builder.test.ts:179`, "determinism,
  same seed produces identical observer + leaderboard".
- A baseline of one real run: `SEED=7 MAX_DAYS=10 npm run sim`, output saved to a scratch file before you start and diffed
  after; the result lines must be byte-identical (ignore a line that prints elapsed time).

A passing two-runs-equal check cannot see a behaviour change that is the same in both runs, which is why the baseline diff
is part of this brief. Run all three before the first edit and before you commit.

## What to do

1. Run the determinism checks and save the baseline.
2. Remove the 159 assertions, a folder at a time (`systems/act`, `systems/travel`, `systems/world-time`, `world`, `agents`,
   `render-systems`, the rest); run `npm test -w @farm/sim-core` after each folder.
3. Lower the cap.
4. Run the determinism checks again and diff the baseline.

## Files you own

- `games/farm/sim-core/src/` (non-test files; a test only where a changed signature needs it).
- Root `package.json` (the `--max-warnings` number only).
- Corpus: the outcome, [log.md](../../log.md) (one entry, as the done briefs do), and [status.md](../../wiki/status.md) only if a line there names the warning count.

## Acceptance

- [ ] `npx eslint games/farm/sim-core` reports no `no-non-null-assertion` on a non-test file; the change added no `as` cast, `eslint-disable` or `@ts-expect-error`.
- [ ] `--max-warnings` equals the warning count `npm run lint` prints.
- [ ] The three determinism checks give the same result before and after, and the baseline diff is empty.
- [ ] `npm run check` exits 0 (it keeps going after a failure; read the whole output), and `bash corpus/lint.sh` passes.
- [ ] The outcome in the brief says: the assertions removed per folder, the cycles removed, the cap before and after, the before and after of the determinism checks, and any line that kept an old behaviour inside a new check.

## Owner steps

None. Nothing changes in the games' behaviour, so these ride along with the next deploy of each game.

## Outcome (2026-12-11)

Built in 76f46199. No behaviour changed, so it rides along with Farm's next deploy.

| Folder under `sim-core/src` | Assertions removed |
|---|---|
| `agents` | 30 |
| `world` | 29 |
| `systems/act` | 20 |
| `systems/world-time` | 15 |
| `render-systems` | 11 |
| `systems/travel` | 10 |
| `systems/social` | 7 |
| `snapshot-builder`, `systems/economy` | 6 each |
| `systems/combat`, `systems/player-control`, `systems/rivalry` | 4 each |
| `run-recap`, `systems/auction`, `systems/encounter-trade`, `systems/festival` | 2 each |
| `protocols`, `sim-bootstrap.ts`, `systems/cognition`, `systems/messaging`, `systems/skills.ts` | 1 each |
| **All** | **159** |

`--max-warnings` went from 3488 to 3324: the 159, and five in `skill-valuation.test.ts` that the new `TEMPERAMENT` type
made needless. No cycle came back (`npx depcruise` for Farm: 0).

- **How most went: the type says it.** Lists that are never empty are typed so (`readonly [T, ...T[]]`: reefs, ports, fish
  kinds, seasons), lookup tables are keyed by their union instead of `string`, and handlers take the entity the query
  gave them (`With<GameEntity, "plot">`). Search queues loop with `for...of` over the list they grow.
- **Determinism, before and after.** `npm run check-determinism`: MATCH, 100 days, 21 farmers. `snapshot-builder`: 51
  passed. `SEED=7 MAX_DAYS=10 npm run sim`: byte-identical. On top of the task's checks, a 100-day run at seed 11 (40,835
  lines) is byte-identical between the old and the new code, 67 s against 72 s.
- **No `Rng` draw moved, and no line kept an old behaviour inside a check.** Five places throw by name where a missing value
  used to be a bare `TypeError`: a work NPC's station, an empty animation clip, an isle with no edge tile, a player with
  no state machine, and empty weather weights.
