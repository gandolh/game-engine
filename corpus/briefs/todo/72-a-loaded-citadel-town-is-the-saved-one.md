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
