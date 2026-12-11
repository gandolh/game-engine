# Task 52: Farm loses its import cycles and its client and server assertions

**Depends on:** Nothing. Brief 53 follows it, in the same package (`@farm/sim-core`), so build 52 first.

**Builder:** Sonnet. Mechanical edits, a determinism check before and after, and one browser look at the panels.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Why

The two rules are warnings since 2026-11-11 ([the todo](../../todos/the-rules-and-flags-left-lowered-for-now.md)):
`@typescript-eslint/no-non-null-assertion` (`eslint.config.js`, the `game-engine/non-null-warns` block) and dependency-cruiser's
`no-circular` (`.dependency-cruiser.cjs`). The controller proposed leaving both. the owner, 2026-12-11 chose "Both, split by area": one
brief per game, plus one for the engine, the tools and the portal, and a last one that turns the rules back to error
([brief 58](../todo/58-no-circular-and-no-non-null-assertion-are-errors-again.md)). `npm run lint` caps the warnings
(`--max-warnings 3553` today), so the number can only go down; each brief lowers it by what it removed.

This is the first of two Farm briefs. It takes all 19 Farm cycles (they change where types live, which the second brief's
assertion work then builds on) and the assertions in the client and server. Brief 53 takes the assertions in Farm's sim.

## What Farm has

Assertions in source: `games/farm/client` 63, `games/farm/server` 2. (`games/farm/sim-core` has 159: brief 53. `atlas-recipes`
has none in source.)

Cycles (19 of the repo's 39; most edges are `import type`, which is erased at run time, so these resolve at call time, not
at load):

- **Client panels, 5.** `main/panels.ts` imports `relationship-matrix.ts` (line 16), `right-column.ts` (10) and
  `wealth-graph.ts` (18) under `ui/canvas/`; each of the three imports `type { PanelId }` from `main/panels.ts`
  (`relationship-matrix.ts:6`, `right-column.ts:13`, `wealth-graph.ts:11`), and `right-column.ts` also imports types from
  the other two (lines 10 and 11). Fix: `PanelId` (defined at `main/panels.ts:30`) moves to a small module under `main/` (or `ui/canvas/`, whichever the
  three already share a folder with) that imports nothing; `panels.ts` re-exports it only if something outside imports it
  from there.
- **Sim components, 5.** `components/index.ts` re-exports `entity.ts`, `farmer.ts` and `world-features.ts`;
  `farmer.ts:29` and `world-features.ts:118` import `HarborContract` from `protocols/harbor.ts`, which imports
  `type { CropKind, CropQuality }` from `../components` (`harbor.ts:1`); `world-features.ts:9` imports `ShopOffer` from
  `agents/shop-slate.ts`, which imports from `../components` (`shop-slate.ts:2`). Fix: `harbor.ts` and `shop-slate.ts`
  import `CropKind` (and `CropQuality`) from `components/crops.ts`, where they are defined (`crops.ts:3` and `:5`), not
  from the barrel.
- **Snapshot and recap, 3.** `snapshot/index.ts` re-exports from `protocol/messages.ts` (line 29), `run-recap/index.ts`
  (33) and `render-snapshot.ts` (13); `messages.ts:2` imports `RenderSnapshot` from `render-snapshot.ts`, which imports
  `RunRecap` from `run-recap` (`render-snapshot.ts:4`), which imports `FinalStandingRow, SnapshotRivalry` from
  `../snapshot` (`run-recap/index.ts:2`). Fix: `FinalStandingRow` is defined in `snapshot/panels.ts:22`, so `run-recap` imports it from there; `SnapshotRivalry`
  moves the same way, to the file that defines it or to a leaf module if that file is in the cycle.
- **World regions, 5.** `world/regions.ts` imports `bridge-graph.ts`, `island-placement.ts`, `region-inventory.ts` and
  `region-setup/anchors.ts` (lines 3 to 6), and each of them imports `RegionId`, `RegionKind` or `RegionTheme` from
  `./regions` (`island-placement.ts:4`, `region-inventory.ts:1`, `anchors.ts:1`) or types from `island-placement.ts`
  (`bridge-graph.ts:2`, `region-inventory.ts:2`). Fix: `RegionId` and `RegionKind` (`regions.ts:45` and `:47`), `RegionTheme`, and `RegionSpec` (`island-placement.ts:16`) move to a
  leaf module in `world/`; `regions.ts` keeps the data and imports them.
- **World setup, 1.** `world-setup.ts:7` imports `bakeBdiJitter` from `agents/bdi-jitter.ts`, which imports
  `type { FarmerSpec }` from `../world-setup` (`bdi-jitter.ts:2`). Fix: `FarmerSpec` (defined at `world-setup.ts:37`) moves to a leaf module.

Run `npx depcruise "games/farm/*/src" --config .dependency-cruiser.cjs` to get the cycle list as it stands. The tool's
count is the truth: if it differs from the list above, trust the tool.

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

Farm's checks, all of which exist today:

- `npm run check-determinism -w @tool/run-sim`: runs the same seeds twice and asserts byte-identical results
  (`tools/run-sim/package.json`; `CLAUDE.md` describes it).
- `npm test -w @farm/sim-core -- snapshot-builder`: `games/farm/sim-core/src/snapshot-builder.test.ts:179`, "determinism, same
  seed produces identical observer + leaderboard".
- A baseline of one real run: `SEED=7 MAX_DAYS=10 npm run sim`, output saved to a scratch file before you start and diffed
  after. The result lines must be byte-identical (ignore any line that prints elapsed time).

Run all three before your first edit and again before you commit. Moving types changes no behaviour, so any difference
after means a guard changed a code path: find it.

## What to do

1. Run the determinism checks above and save the baseline.
2. Untangle the 19 cycles, one group at a time; run `npx depcruise` for Farm after each.
3. Remove the 65 assertions in `games/farm/client/src` and `games/farm/server/src`. Client code does not touch the sim, so a
   thrown error is right only where absence is a bug; a missing DOM node or canvas context is the usual case, and its
   message names the element.
4. Lower the cap.
5. Run the determinism checks again, the Farm client and server tests (`npm test -w @farm/client -w @farm/server`), and
   open the Farm client once in the dev server to confirm the three panels (Relations, Wealth, the right column) still open
   and close. Write what you saw in the outcome.

## Files you own

- `games/farm/client/src/`, `games/farm/server/src/`, `games/farm/sim-core/src/` (only the files the cycles need, and no assertion edits there: brief 53 owns them), and their tests where a moved import needs a fix.
- Root `package.json` (the `--max-warnings` number only).
- Corpus: the outcome, [log.md](../../log.md) (one entry, as the done briefs do), and [status.md](../../wiki/status.md) only if a line there names the warning count.

## Acceptance

- [ ] `npx depcruise "games/farm/*/src" --config .dependency-cruiser.cjs` lists no `no-circular` violation.
- [ ] `npx eslint games/farm/client games/farm/server` reports no `no-non-null-assertion` on a non-test file; a grep of those two source folders finds no new `as ` cast and no `eslint-disable` that the change added.
- [ ] `--max-warnings` equals the warning count `npm run lint` prints.
- [ ] The three determinism checks give the same result before and after, and the baseline diff is empty.
- [ ] `npm run check` exits 0 (it keeps going after a failure; read the whole output), and `bash corpus/lint.sh` passes.
- [ ] The outcome in the brief says: the assertions removed per folder, the cycles removed, the cap before and after, the before and after of the determinism checks, and any line that kept an old behaviour inside a new check.

## Owner steps

None. Nothing changes in the games' behaviour, so these ride along with the next deploy of each game.

## Outcome (2026-12-11)

Built in d43d0c8a. No behaviour changed, so it rides along with Farm's next deploy.

| | Before | After |
|---|---|---|
| Farm import cycles (`npx depcruise`) | 19 | 0 |
| Assertions in `games/farm/client` source | 63 | 0 |
| Assertions in `games/farm/server` source | 2 | 0 |
| `--max-warnings` | 3553 | 3488 |

- **Cycles.** Three leaf modules hold the shared types: `client/src/main/panel-id.ts`, `sim-core/src/farmer-spec.ts` and
  `sim-core/src/world/region-types.ts` (the region ids, kinds, themes, `RegionDef` and `RegionSpec`). `regions.ts` still
  exports the types it had. `harbor.ts` and `shop-slate.ts` import from `components/crops.ts`, `run-recap` from
  `snapshot/panels.ts`.
- **Determinism, before and after.** `npm run check-determinism`: MATCH, 100 days, 21 farmers, both times.
  `snapshot-builder`: 51 passed, both times. `SEED=7 MAX_DAYS=10 npm run sim`: the output is byte-identical.
- **No line kept an old behaviour inside a check.** One thing moves outside the sim: `pick` in `fish-decor.ts` and
  `water-decor.ts` now calls `Math.random` for an empty list too; that source is unseeded and only places decoration.
- **Panels, in the dev server at 1280x800.** Farmers, Shop, Activity, Relations, Wealth and the whole column each opened
  and closed, with no console error. Standings and the inventory opened as well.
- **Seen, not changed.** In Relations the header letters are narrower than the `50` cells under them, so the columns do
  not line up; that layout is older than this task.
