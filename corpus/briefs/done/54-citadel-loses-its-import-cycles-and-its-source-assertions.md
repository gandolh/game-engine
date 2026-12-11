# Task 54: Citadel loses its import cycles and its source assertions

**Depends on:** Nothing. Briefs 52 and 53 only share the `--max-warnings` number: build in number order.

**Builder:** Sonnet. A determinism test to add first, then mechanical edits.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Why

The two rules are warnings since 2026-11-11 ([the todo](../../todos/the-rules-and-flags-left-lowered-for-now.md)):
`@typescript-eslint/no-non-null-assertion` (`eslint.config.js`, the `game-engine/non-null-warns` block) and dependency-cruiser's
`no-circular` (`.dependency-cruiser.cjs`). The controller proposed leaving both. the owner, 2026-12-11 chose "Both, split by area": one
brief per game, plus one for the engine, the tools and the portal, and a last one that turns the rules back to error
([brief 58](../todo/58-no-circular-and-no-non-null-assertion-are-errors-again.md)). `npm run lint` caps the warnings
(`--max-warnings 3553` today), so the number can only go down; each brief lowers it by what it removed.

This brief is Citadel's: its 6 cycles and its 84 source assertions.

## What Citadel has

Assertions in source: `games/citadel/client` 45, `games/citadel/server` 3, `games/citadel/sim-core` 36 (84). The largest:
`sim-core/src/world/terrain.ts` 17, `client/src/render/showcase.ts` 8, `client/src/render/sprites/mesh/render.ts` 7,
`client/src/ui/placement-state.ts` 6, `client/src/main/dom.ts` 4, `client/src/render/ambient-crowd.ts` 4,
`sim-core/src/systems/siege-resolution.ts` 4, `sim-core/src/systems/villager-system.ts` 4.

Cycles, 6 (each between two files):

- Client main, 2: `build-controls.ts:11` imports `currentBuildings, peakTier` from `sim-client.ts`, and `sim-client.ts:17`
  imports `followId, setFollowId, villagerMirror` from `build-controls.ts`; `hud-panels.ts:6` imports `createStatusPanel`
  from `status-panel.ts`, which imports `type { PanelId }` from `hud-panels.ts` (`status-panel.ts:5`).
- Client render, 1: `citadel-fx.ts:5` imports `villagerQuad, packTint, type QuadSpec` from `citadel-renderer.ts`, which
  imports from `citadel-fx.ts` (`citadel-renderer.ts:40`).
- Server, 1: `bot.ts:6` imports `type { CitadelSimHost, Peer }` from `sim-host.ts`, which imports `CitadelBot` from
  `bot.ts` (`sim-host.ts:4`).
- Sim state, 2: `sim-state.ts` imports `CitadelCommand` from `snapshot/index.ts` (line 8) and `SettlementTier` from
  `systems/tiers.ts` (line 7); both import `type { SimState }` / `BarterOffer` back (`snapshot/index.ts:1`,
  `systems/tiers.ts:2`). Fix: the types move to a leaf module that imports neither.

Where one file holds both a value both need and a type, keep the value where it is and move the shared state or helper
that closes the loop (`villagerMirror` and its follow state into their own module, for the first pair).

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

## Determinism: add the check first

Citadel's determinism tests are short: `games/citadel/sim-core/src/sim-bootstrap.test.ts:41` replays a command log for 30
ticks, and `systems/build-cost.test.ts:89` runs a build-cost game twice for 3 days. Neither runs long enough to cover a settlement that
has grown. So the first step is a new test, `games/citadel/sim-core/src/determinism.test.ts`:
three seeds, a scripted command log (`placeBuilding` for a house and a farm, as `build-cost.test.ts:89` and `sim-bootstrap.test.ts:36` already place them), run twice for about 8 days at the tests' small `ticksPerDay`, and assert the
snapshots at every day end are deep-equal. Commit it first, green, before touching anything else.

Then record the baseline, which a two-runs test cannot give: `npm run sim:citadel` output saved to a scratch file before
the first edit and diffed after (ignore a line that prints elapsed time), and a throwaway script (not committed) that
hashes the new test's snapshot sequences for the three seeds, run before and after.

## What to do

1. Write and commit `determinism.test.ts`. Save the baseline (command output and the hashes).
2. Untangle the 6 cycles; run `npx depcruise "games/citadel/*/src" --config .dependency-cruiser.cjs` after each.
3. Remove the 84 assertions. `terrain.ts` (17) is sim-core's world generation: an out-of-range index there is a real case
   at the map's edge (a guard or default that keeps the result) or a bug (throw with the coordinates); decide per line and
   keep the generated map byte-identical, which the baseline hashes check.
4. Lower the cap.
5. Run the determinism test, `npm run sim:citadel` and the hash script again, the three Citadel packages' tests
   (`npm test -w @citadel/sim-core -w @citadel/client -w @citadel/server`), and open the Citadel client once in the dev
   server: start a game, open the HUD panels and the status panel, place a building. Write what you saw.

## Files you own

- `games/citadel/*/src` (non-test files, plus the new `determinism.test.ts`).
- Root `package.json` (the `--max-warnings` number only).
- Corpus: the outcome, [log.md](../../log.md) (one entry, as the done briefs do), and [status.md](../../wiki/status.md) only if a line there names the warning count.

## Acceptance

- [ ] `determinism.test.ts` exists, runs three seeds for about 8 days with a scripted command log, and passes.
- [ ] `npx depcruise "games/citadel/*/src" --config .dependency-cruiser.cjs` lists no `no-circular` violation.
- [ ] `npx eslint games/citadel` reports no `no-non-null-assertion` on a non-test file; the change added no `as` cast, `eslint-disable` or `@ts-expect-error`.
- [ ] `--max-warnings` equals the warning count `npm run lint` prints.
- [ ] The new test, `npm run sim:citadel` output and the snapshot hashes are the same before and after.
- [ ] `npm run check` exits 0 (it keeps going after a failure; read the whole output), and `bash corpus/lint.sh` passes.
- [ ] The outcome in the brief says: the assertions removed per folder, the cycles removed, the cap before and after, the before and after of the determinism checks, and any line that kept an old behaviour inside a new check.

## Owner steps

None. Nothing changes in the games' behaviour, so these ride along with the next deploy of each game.

## Outcome (2026-12-11)

Built in d484efc9, after the determinism test (380d1050). No behaviour changed, so it rides along with Citadel's next deploy.

| Folder | Assertions removed |
|---|---|
| `client/src/main` | 4 |
| `client/src/render` (top level) | 16 |
| `client/src/render/sprites` | 14 |
| `client/src/ui` | 11 |
| `server/src` | 3 |
| `sim-core/src/systems` | 16 |
| `sim-core/src/world` | 20 |
| **All** | **84** |

All 6 cycles are gone (`npx depcruise` for Citadel: no violation). `--max-warnings` went from 3324 to 3240.

- **New small modules.** `client/src/main/follow.ts` holds the followed villager and its panel, `main/panel-id.ts` the panel
  id, `server/src/peer.ts` the peer types, `sim-core/src/settlement-tier.ts` and `barter-offer.ts` one type each. The bot takes
  a `BotHost` (what it calls) instead of the host class. `sim-core/src/index.ts` exports what it did.
- **Determinism, before and after, all identical.** `npm run sim:citadel` for the six scenarios (grow, starve, siege, sack,
  fire, disease) at three seeds, 90 days at most; a hash script over eight seeds and three setups, 60 days each: terrain cells, walkable
  grid, building count and every day-end snapshot. The client's 80 sprite rasters, the atlas packing, the crowd over 400
  frames and the road-drag trail hash the same too.
- **No `Rng` draw moved, and no line kept an old behaviour inside a check.** Two places throw by name where a missing value
  used to be a bare `TypeError`: a page element missing from `index.html` and a mesh triangle pointing past its vertices.
- **In the browser** (dev server, Cozy game): the status panel closes and opens, a house is placed and its inspect panel
  opens, a road follows the drag, following a villager shows its panel and choosing a building releases it, Settings
  opens. No console error.
- **Found, not fixed:** the follow camera moves to a top-down position on an isometric map, so it leaves the villager. It is
  older than this task: [the todo](../../todos/2026-12-11-citadel-follow-camera-leaves-the-villager.md).
