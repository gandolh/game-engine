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

## Outcome (2026-12-22)

- **Done.** `EventFeedSystem.eventsSeq()` counts every event the feed ever took. `shouldStopSkip` compares that count
  and looks at all the new entries. In `SimHost` a tick is `advance` and `publish`: a skip's slice advances many times
  and publishes once. A slice ends on the highlight, a season change, the last day or its 12 ms. Pause, Step and a speed
  button end a skip, and a second press changes nothing.
- **Speed**, measured over a WebSocket in one run that alternates the two every 5 seconds, seed `0xc0ffee`, days 0 to 5,
  on a busy laptop:

  | | Skip | 4x | Load average |
  |---|---|---|---|
  | before | 54.6 ticks/s, 54.6 snapshots/s | 57.0 ticks/s | 29 |
  | after | 91.5 ticks/s, 19.9 snapshots/s | 78.7 ticks/s | 36 |

  4x can't pass 80 ticks a second (4 ticks, 20 times a second). Skip has no such ceiling, only its 12 ms.
- **One file more than the brief names:** `snapshot-builder/sprites.ts`. A farmer's facing and speech bubble come from
  watching every tick, so with one snapshot per slice they came out wrong. `observeFarmers` keeps them up in the skipped
  ticks.
- **Saved games:** Farm has none. A run is its seed and its two numbers in the link, and it is played again from tick 0,
  so the count starts at 0 with the feed and no old file lacks it.
- **Tests:** `sim-host.skip-drain.test.ts` now drives the real simulation, not a made-up feed. A plain run of the same
  seed says where the highlights are, and the skips have to stop on them, from a full feed; one of them has another
  event sorted after it. A run with three skips and one without are compared value by value, over everything the
  scheduler reaches (34,000 values), and by what they sent. The test that a second press starts the 30 days over now
  says the opposite, as the brief decides.
- **Not changed:** the slice reads `Date.now`, so a clock that is set back during a slice makes that slice longer.
- **Checks:** `npm run check` exits 0, with Turbo's cache off.

**Owner step**, from the vps-deploy checkout: `node cli.ts farm-valley server`.
