# Task 55: Hollow loses its import cycles and its source assertions

**Depends on:** Nothing. Build in number order: the cap number is shared.

**Builder:** Sonnet. The cycle knot in `rationalize/` is the one real design step; the rest is mechanical.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Why

The two rules are warnings since 2026-11-11 ([the todo](../../todos/the-rules-and-flags-left-lowered-for-now.md)):
`@typescript-eslint/no-non-null-assertion` (`eslint.config.js`, the `game-engine/non-null-warns` block) and dependency-cruiser's
`no-circular` (`.dependency-cruiser.cjs`). The controller proposed leaving both. the owner, 2026-12-11 chose "Both, split by area": one
brief per game, plus one for the engine, the tools and the portal, and a last one that turns the rules back to error
([brief 58](../todo/58-no-circular-and-no-non-null-assertion-are-errors-again.md)). `npm run lint` caps the warnings
(`--max-warnings 3553` today), so the number can only go down; each brief lowers it by what it removed.

This brief is Hollow's: its 11 cycles and its 81 source assertions.

## What Hollow has

Assertions in source: `games/hollow/sim-core` 61, `games/hollow/client` 20 (81). The largest in sim-core:
`community/crystallize-system.ts` 10, `agents/villager.ts` 9, `mortality/care-act-system.ts` 9, `sim-bootstrap.ts` 9,
`community/trust-accrual-system.ts` 6, `community/trust.ts` 5.

Cycles, 11, all in sim-core, in two knots:

- **The rationalizer seam, 9.** One loop runs through `agents/registry.ts`, `agents/social-verbs.ts` and four files
  under `rationalize/`: `registry.ts:8` imports `type { RationalizerSeam }` from `rationalize/seam.ts`; `seam.ts` imports
  `HollowDeliberationContext` from `agents/registry.ts` (`seam.ts:2`) and `ScoredChoice` from `agents/social-verbs.ts`
  (`seam.ts:1`), and `social-verbs.ts:3` imports `HollowDeliberationContext, NeighborView` from `./registry`;
  `rationalize/types.ts:1`, `validate.ts:1`, `policy.ts:1` and `request.ts:3` import `ScoredChoice` from
  `social-verbs.ts`, and `request.ts:2` imports from `registry.ts`. Every edge in the loop is an `import type` except
  `seam.ts` importing `policy.ts`, `request.ts` and `validate.ts` and `request.ts` importing `validate.ts`. Fix: the shared
  types (`ScoredChoice`, `HollowDeliberationContext`, `NeighborView`) move to one leaf module under `agents/` that imports
  nothing from `rationalize/`; `registry.ts` and `social-verbs.ts` import them there and re-export if anything outside
  imports them from the old place. The rationalizer seam is a locked decision
  ([decisions.md](../../wiki/decisions.md), "Hollow — the LLM-rationalizer seam"): the seam's interface does not change.
- **Bootstrap and snapshot, 1.** `sim-bootstrap.ts:105` imports `getSnapshot` from `snapshot-builder.ts`, which imports
  types from `sim-bootstrap.ts` (`snapshot-builder.ts:14`). Fix: the types move to a leaf module.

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

## Determinism, before and after

- `npm run check-determinism -w @tool/hollow-sim` (same seeds twice, byte-identical).
- `games/hollow/sim-core/src/mortality.test.ts:263`, "byte-identical snapshot sequences for the same seed over a
  mortality-heavy run"; `sim-bootstrap.governance.test.ts:80`; `persona/apply.test.ts:122`.
- A baseline of one real run: `npm run sim:hollow` output saved to a scratch file before the first edit and diffed after
  (ignore a line that prints elapsed time).

## What to do

1. Run the checks above; save the baseline.
2. Untangle the 11 cycles; run `npx depcruise "games/hollow/*/src" --config .dependency-cruiser.cjs` after each.
3. Remove the 61 sim-core assertions (the community and mortality systems index known arrays by id: a missing id there is
   a bug, so throw with the id), then the 20 client ones.
4. Lower the cap.
5. Run the checks and the baseline diff again, `npm test -w @hollow/sim-core -w @hollow/client`, and open the Hollow client
   once in the dev server to confirm the 3D scene and a research surface still load.

## Files you own

- `games/hollow/*/src` (non-test files).
- Root `package.json` (the `--max-warnings` number only).
- Corpus: the outcome, [log.md](../../log.md) (one entry, as the done briefs do), and [status.md](../../wiki/status.md) only if a line there names the warning count.

## Acceptance

- [ ] `npx depcruise "games/hollow/*/src" --config .dependency-cruiser.cjs` lists no `no-circular` violation.
- [ ] `npx eslint games/hollow` reports no `no-non-null-assertion` on a non-test file; the change added no `as` cast, `eslint-disable` or `@ts-expect-error`; the seam's interface is unchanged.
- [ ] `--max-warnings` equals the warning count `npm run lint` prints.
- [ ] The three determinism checks and the `npm run sim:hollow` baseline are the same before and after.
- [ ] `npm run check` exits 0 (it keeps going after a failure; read the whole output), and `bash corpus/lint.sh` passes.
- [ ] The outcome in the brief says: the assertions removed per folder, the cycles removed, the cap before and after, the before and after of the determinism checks, and any line that kept an old behaviour inside a new check.

## Owner steps

None. Nothing changes in the games' behaviour, so these ride along with the next deploy of each game.

## Outcome (2026-12-11)

Built in 2c1a5020. No behaviour changed, so it rides along with Hollow's next deploy.

| Folder | Assertions removed |
|---|---|
| `client/src` (top level) | 17 |
| `client/src/render3d` | 3 |
| `sim-core/src/community` | 21 |
| `sim-core/src/agents` | 11 |
| `sim-core/src/mortality` | 9 |
| `sim-core/src/sim-bootstrap.ts` | 9 |
| `sim-core/src/rationalize` | 4 |
| `sim-core/src/family`, `shock` | 2 each |
| `sim-core/src/jobs`, `observe`, `world` | 1 each |
| **All** | **81** |

All 11 cycles are gone (`npx depcruise` for Hollow: no violation). `--max-warnings` went from 3240 to 3159.

- **The rationalizer knot.** `agents/deliberation-types.ts` holds the shared types and imports nothing from `rationalize/`. The
  deliberation context named the seam's class, which alone kept the loop closed, so its field is now typed by the one method a
  villager calls: `SocialRationalizer`, with `consider(input)`. `RationalizerSeam` implements it; its methods, options and
  decision log are as they were, and both barrels export what they did.
- **Bootstrap and snapshot.** The snapshot interfaces are in `snapshot-types.ts`; `sim-bootstrap.ts` still exports them.
- **Determinism, before and after, all identical.** `check-determinism`: passed. `npm run sim:hollow` for three seeds with the
  rationalizer off, stubbed and contrarian, 10 years each: the printed report and the four exported files. A hash script over six
  seeds and four setups with a famine, a plague, a boom and a disaster, 1,500 ticks each: snapshots every fifth tick, community
  and treatment events, rationalizer decisions. The client's names, chart scales, colours and house layout hash the same.
- **No `Rng` draw moved, and no line kept an old behaviour inside a check.** Four places throw by name where a missing value used
  to pass on as `undefined`: a decision with no candidates, an accepted choice outside the candidates, a validated choice
  outside the offer, and a founder row the form does not have.
- **In the browser** (dev server): a founder's genes change, lock, randomize around the lock and keep the picked skin tone; the
  town starts with the 41 founders set in the form; the 3D scene, the chronicle and the metrics panel draw. No console error.
