# Task 77: Farm's Skip stops at the next highlight, and is faster than 4x

**Depends on:** none.

**Builder:** Opus: the host's loop and what a snapshot carries.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Farm's Skip button should run ahead to the next highlight. After day 10 it no longer finds any, runs through 30 days
at a time and can't be stopped.

`games/farm/sim-core/src/sim-worker-skip.ts` stops when the event feed got longer and its newest entry is dramatic.
The feed holds 50 entries (`EVENT_FEED_CAP`), and after that its length never changes. In a run with seed 0xc0ffee it
was full on day 10. That run had 6 highlights in 20 days. Skip would have stopped at the first and missed the other 5.
Three skips in a row from a full feed ran 22 days without a stop.

Three smaller faults sit beside it:

- Two events in one tick are sorted by key, and only the last one is looked at. A highlight before it is missed.
- `onInterval` in `games/farm/server/src/sim-host.ts` drains the skip before it looks at `paused`, so Pause does
  nothing until the skip ends. Paused during a skip, the run made 193 more ticks in 2 seconds.
- Each skipped tick builds and sends a whole snapshot. Skip ran 46 ticks a second, and the 4x button runs 79.5.

The tests stay green because `sim-host.skip-drain.test.ts` uses a made-up feed that only grows.

## Decisions

All settled. None is open.

- **The feed counts every event it ever took**, in a number that only goes up. Skip compares that number and takes the
  highest drama among the new entries. Citadel's `eventsSeq` is the model.
- **Pause ends a skip.** So do Step and a speed button. A second press of Skip during a skip changes nothing.
- **During a skip one snapshot goes out per slice**, not per tick. The stop, the season change and the end of the game
  are still checked on every tick.
- **A slice keeps its 12 ms budget**, so other runs in the same server aren't held up.
- **What counts as a highlight stays**, and so does the limit of 30 days.

## Files you OWN

- `games/farm/server/src/sim-host.ts` and its tests
- `games/farm/sim-core/src/sim-worker-skip.ts` and `systems/event-feed/`

## Files you must NOT touch

- `games/farm/server/src/run-registry.ts`, `systems/social/drama.ts`, the client's buttons

## What to do

1. Write a test on the real simulation: fill the feed, skip, and expect the stop at the next highlight.
2. Add the counter and use it.
3. Split "run a tick" from "build and send". Keep a shock that happens during a skipped tick for the next snapshot,
   and send the season's ground and the wealth series when they change.
4. Handle Pause, Step and the speeds during a skip.

## Acceptance

- With a full feed, Skip stops on the tick of the next event with drama 0.7 or more, also when another event of that
  tick sorts after it.
- Pause during a skip stops the run within one interval.
- A skip sends at most one snapshot per interval and runs more ticks a second than 4x on the same machine. Write both
  numbers in the log.
- A run with skips and a run without them reach the same state on the same tick.
- `npm run check` exits 0. Deploy step: `farm-valley`, the owner's.
