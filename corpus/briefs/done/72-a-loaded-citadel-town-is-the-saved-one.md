# Task 72: A loaded Citadel town is the saved one

**Depends on:** none.

**Builder:** Opus: a replay must match tick by tick.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

A Citadel save is a seed and the list of commands. Loading replays them and stops exactly where the save was made.

The worker (`games/citadel/client/src/worker/sim-worker.ts`) counts the ticks it has run and saves that count. After
ticks 0 to T-1 it saves T. `loadFromSave` (`games/citadel/sim-core/src/sim-bootstrap.ts:113`) replays 0 to T, one too
many, and then the worker runs tick T again. So a loaded town is one tick ahead, and each save and load adds one more.
If a save can't be read, the worker has already stopped its clock (`:107`), so the running game freezes.

The tests disagree on what the number means: `phase5.test.ts` and `build-cost.test.ts` pass the count and compare a
few fields, and `defer-threats.test.ts` passes the last tick that ran.

## Decisions

All settled. None is open.

- **`currentTick` in a save is the number of ticks run.** The loop becomes `tick < save.currentTick`.
- **Commands logged at `currentTick`** were given while the game was paused. They are applied without running the
  other systems, the way the worker does it.
- **The new town is built before the clock stops.** If that throws, the running game goes on. The page has no message
  for a bad file yet. Task 76 adds it.
- **The save's format stays.** An old save loads one tick earlier than before, which is where it was made.

## Files you OWN

- `games/citadel/sim-core/src/sim-bootstrap.ts`, `games/citadel/client/src/worker/sim-worker.ts`, the tests named
  above

## Files you must NOT touch

- `games/citadel/server/`, which is retired

## What to do

1. Write a test that saves and loads twice and compares the whole snapshot with a town that was never saved. Give
   commands before, between and while paused. Among the paused ones, take one building down and put another up, and
   place a road: no test notices today when a paused order skips the road system.
2. Change the loop, the paused commands, the order in the worker and `defer-threats.test.ts`.

## Acceptance

- The snapshots are equal after two rounds.
- A file with no command log leaves the running town running.
- `npm run check` exits 0. Deploy step: `citadel`, the owner's.

## Outcome (2026-12-22)

Built as written, in the commit ending in `(brief 72)`.

- **The replay:** `loadFromSave` runs ticks 0 to `currentTick` - 1. Commands logged at `currentTick` then go through
  `applyCommands`, which runs the command and road systems only, the way the worker does in a pause.
- **The worker** builds the new town before it stops the clock. A save that throws leaves the running town ticking.
- **Tests:** `sim-worker.test.ts` plays one town twice through the worker, once with two saves and loads in its pauses,
  and compares the whole snapshot at both loads and 200 ticks after the second. It failed on the old loop, and it fails
  when `applyCommands` skips the road system or the paused commands are left out. A second test sends a save with no
  command log and counts five more ticks of the running town; it failed on the old order.
- `defer-threats.test.ts` now passes the number of ticks run. So does `seed-town.test.ts`, which the brief doesn't name:
  it passed the last tick too.
- **Old saves:** a file written by the code before this change, with orders before and in a pause, loads to a snapshot
  equal to the one the old worker showed at the save, and still equal 1,000 ticks later. A file saved from a town that
  the old code had already loaded holds no trace of the tick that town ran twice, so it can differ slightly from what
  was on screen. The one tried came out equal.
- **Checks:** `check:fast` and the seven touched or related test files pass. The full gate ran once for this task and
  [Task 76](../todo/76-citadel-says-when-a-file-cant-be-loaded.md), see there.

**Owner step**, once for both tasks, from the vps-deploy checkout: `node cli.ts citadel deploy` (static client).
