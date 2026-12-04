# Task 42: a simulated player measures MateQuest's balance

**Origin:** [the Dead Cells and Slay the Spire research](../../wiki/research-dead-cells-and-slay-the-spire.md) of
2026-12-02, pattern 5.

**Builder:** Sonnet. Test-side code over the sim's public commands; no game rule changes.

**Depends on:** nothing. Briefs 43, 44 and 45 depend on it.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Mega Crit balanced Slay the Spire from data: a metrics server logged every run (how often a card was picked, how often
it sat in a winning deck, the damage taken from each enemy), and the team changed cards and a boss from what it showed
(Game Developer, 2018-02-27).

MateQuest's players are 6 to 10 years old, so collecting their runs is out. The same questions can go to a simulated
player instead: seeded runs played with a set chance of a right answer per class and a fixed way of choosing. Today
`sim-bootstrap.test.ts` drives single runs (`driveCombat`, with `correctResponseFor` and `wrongResponse` copied in it
and in `combat/combat.test.ts`), and nothing reports a win rate. Briefs 43 to 45 change enemy moves, rewards and the
run's classes, and each needs a before-and-after number.

## Decisions

All settled. None of them is open.

- **No telemetry.** Nothing about real players is recorded, sent or stored. The simulated player runs in tests only.
- **The module.** `games/mathquest/sim-core/src/balance/simulated-player.ts` drives `bootstrapMathquestSim` through its
  public commands only. It holds `correctResponseFor` and `wrongResponse`, and the two test files import them from it
  instead of keeping copies.
- **A profile** is a chance of a right answer per class. Presets: `classIChild` (I 0.9, II 0.6, III 0.3, IV 0.1),
  `classIIChild` (I 0.95, II 0.9, III 0.6, IV 0.3), `classIVChild` (0.9 at every class). The right-or-wrong roll uses
  its own `Rng`, forked from the run seed with the label `player`, so it never moves the sim's own draws.
- **A policy** picks the action. `alwaysAttack`; `careful`: Vindecă below 40% of max PS, else Atacă. Brief 43 adds an
  intent-aware one.
- **Everything else is fixed:** the first reachable node in id order, except a reachable rest node when PS is below
  half; the first level-up and loot offer; no lifelines; the teach card acknowledged at once. If the sim has a `rest`
  mode (brief 41), rest below 60% of max PS and train otherwise.
- **The output** per batch: runs, wins, win rate, and how many runs ended on each map row (the boss is row 6).
- **Two ways to run it.** `balance/simulated-player.test.ts` always runs a small check: 100 seeds give the same
  summary twice, and the `careful` win rate at flat accuracies 0.5, 0.8 and 1.0 does not fall as accuracy rises.
  `npm run balance -w @mathquest/sim-core` (a new script: `BALANCE=1 vitest run balance`) also prints the full table,
  200 seeds for every preset and policy.
- **The yardstick lives in the corpus.** A new page, `corpus/wiki/mathquest-balance.md`, says what the simulated
  player is, how to run it, and today's table. Briefs 43 to 45 add their after-tables to it.

## Files you OWN

- `games/mathquest/sim-core/src/balance/` (new), the `balance` script in `games/mathquest/sim-core/package.json`
- `games/mathquest/sim-core/src/sim-bootstrap.test.ts` and `combat/combat.test.ts` (only to import the two helpers)
- Corpus: `wiki/mathquest-balance.md` (new), `index.md` (through `lint.sh --index`), the outcome, `log.md`, the
  brief-42 row of [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md)

## Files you must NOT touch

- Any non-test sim or client code: the game plays exactly as before.

## Steps

1. Move the two answer helpers into the module and point both test files at it. Their tests pass unchanged.
2. Write the player, the profiles, the policies and the batch summary.
3. Write the always-on test and the `balance` script.
4. Run `npm run balance -w @mathquest/sim-core` and write the table into `mathquest-balance.md`.

## Acceptance

- [ ] `npm run test -w @mathquest/sim-core` passes, the new test included.
- [ ] `npm run balance -w @mathquest/sim-core` prints the table, and the page holds it with the commit it was run on.
- [ ] `npm run check` exits 0 (knip included), and `bash corpus/lint.sh` passes.

## Owner steps

- None required: no player sees a change. Read today's table on `mathquest-balance.md`.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs after a short research. Simulated
  players instead of telemetry, the profiles and the policies are the controller's calls.

## Outcome

Built 2026-12-04. `games/mathquest/sim-core/src/balance/simulated-player.ts` (profiles, policies, `playRun`,
`playBatch`; holds `correctResponseFor` and `wrongResponse`, which the two sim-core test files now import) and its
test; `npm run balance -w @mathquest/sim-core` prints the table. Today's table is on
[mathquest-balance.md](../../wiki/mathquest-balance.md). Deviation: the client's `sim-worker.test.ts` keeps its own copy
of the two helpers (the brief names only the two sim-core files, and a client test cannot import a sim-core test
helper without a new export).
