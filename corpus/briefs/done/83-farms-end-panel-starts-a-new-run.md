# Task 83: Farm's end panel starts a new run, and a run waits two minutes for its player

**Depends on:** 78, which makes the page come back by itself and changes `main.ts` and `run-registry.ts`; 82, which
changes `main/panels.ts`.

**Builder:** Sonnet: one button and one number.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23. The owner's answer, 2026-12-23: yes to "end screens get 'Start again' / 'New run'" and to "Farm keeps a
run without its player for 2 min, not 10 s". The code was read before filing. Line numbers are from that day.

## Context

**When a run ends, only a reload starts another.** The end panel has one button, "Share this run"
(`games/farm/client/src/ui/canvas/game-over.ts:88-90`). Esc closes the panel, and the finished farm stays there. After a
share even a reload doesn't start fresh: the address then holds the run (`games/farm/client/src/main.ts:296`), and the
home screen takes its seed, days and day length from it (`main.ts:150-153`).

**A run waits 10 seconds for its player** (`games/farm/server/src/run-registry.ts:43`, the timer at `:161-166`). Since
task 78 the page tries again after 1, 2 and 4 seconds and then every 5. A phone's hotspot or a laptop that wakes up
often takes longer than 10 seconds, and then the run is gone.

## Decisions

All settled. None is open.

- **"New run" stands to the right of "Share this run"**, in the same row, before the line that says the link was copied.
  These are MateQuest's words for the same button (`games/mathquest/client/src/strings.ts:484`). Share stays first.
- **It takes the run out of the address and reloads the page:** `history.replaceState(null, "", location.pathname +
  location.search)`, then `location.reload()`. The home screen opens with its usual seed. A return to the home screen
  without a reload would need a way to end a game inside the page, and `startGame` has none: it adds listeners to
  `window` and `document` that nothing removes (`main.ts:268` and `:287`).
- **It asks nothing.** The run is over, and its link can still be copied before.
- **A run waits 120 seconds:** the default of `reapGraceMs`. It stays a number in the code, because nobody changes it per
  server.
- **The run goes on while it waits**, as it does in today's 10 seconds. At normal speed that is up to two days.
- **A waiting run still counts towards the server's 32 runs.**

## Files you OWN

- `games/farm/client/src/ui/canvas/game-over.ts` and its test
- `games/farm/client/src/main/panels.ts` (`PanelActions`, and the panel's line at `:159`), `games/farm/client/src/main.ts`
  (the action)
- `games/farm/server/src/run-registry.ts` (the default) and its test
- The connection's part of `corpus/wiki/player-and-interaction.md`

## Files you must NOT touch

- `games/farm/server/src/sim-host.ts`, `games/farm/sim-core/`

## What to do

1. The panel: a test that the second button reads "New run" and calls its action. The other tests of the file only get
   the new action in their call. Then the button.
2. The registry: a test with a fake clock and no `reapGraceMs`. The run still stands after 119 seconds and is stopped
   after 121. Then the number.
3. Change the time in the wiki, which task 78 has just described.

## Acceptance

- In the browser: open Farm with `#run=c0ffee-1-64`, a run of one short day, and start it. When the end panel comes, press
  "Share this run" and then "New run". The home screen is there, the address has no `run=`, and Start begins a run with
  the usual days.
- In the browser: cut the page's connection for 60 seconds, the way task 78's walk did. The same run goes on from a
  later tick, and Pip can be steered.
- The end panel's two tests at 1280x640 pass with the same numbers.
- `npm run check` exits 0. Deploy step: `farm-valley`, the page and the server, the owner's.

## Outcome (2026-12-23)

- **Done.** The end panel has "New run" to the right of "Share this run". It takes the run out of the address and loads
  the page again (`leaveForNewRun` in `main/restart.ts`, beside "Start this seed again", so that the pair has a test).
  A run waits 120 seconds for its player.
- **The longest cut that comes back is the last try before 120 seconds.** By the delays alone that is at 117 seconds;
  in the walk the timers had drifted and it was at 118.5. Measured: cuts of 60, 116 and 118 seconds found the run, a cut
  of 122 seconds found it gone.
- **One person who reloads often:** every load that starts a run makes a new one, because the page takes a new client id
  each time, and the one left behind waits 120 seconds, not 10. Reloading and starting every N seconds holds about
  120 / N runs, so one person at one start every 4 seconds fills all 32. A run left part-way also goes on ticking while
  it waits. An ended one only counts. Nothing was changed about this.
- Walked in a headless browser at 1280x640, with the mouse for the two buttons: share, New run, a start with the usual
  days, and "Start this seed again" followed by "New run". The end panel's tests pass with the same numbers.
- `npm run check` exits 0. Deploy step: `farm-valley`, the page and the server, the owner's. Commit: the one ending in
  `(brief 83)`.
