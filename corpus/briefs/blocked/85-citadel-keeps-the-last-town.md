# Task 85: Citadel keeps the last town, and a lost one offers a new start

**Blocked by:** the owner's yes to its drawing on the design board

**Depends on:** 84. Both change `main/save-load.ts` and `worker/sim-client.ts`, and a kept town uses its message.

**Builder:** Opus: a save that answers late must not bring back a town that has just been lost.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23. The owner's answer, 2026-12-23: yes to "Citadel keeps the last town, 'Continue'" and to "end screens get
'Start again' / 'New run'". The same day the owner asked that a change to an interface is drawn first. To draw: the start
dialog with a kept town, and the dialog of a lost one. The code was read before filing. Line numbers are from that day.
Paths without a folder are under `games/citadel/client/src/`.

## Context

**Closing the tab loses the town.** It is kept only when the player presses Save, which downloads a file
(`main/save-load.ts:7-18`). A save is small: it holds the seed, the tick and the player's orders.

**A lost Challenge town just goes on.** The simulation sets `gameOver` when the keep is sacked
(`games/citadel/sim-core/src/systems/siege-resolution.ts:311-314`) and when the last person is gone
(`systems/immigration.ts:234-236`). It is in every snapshot (`snapshot/index.ts:64`), and the page never reads it. A toast
says "THE KEEP IS SACKED! Game over." and the days run on.

## Decisions

All settled. None is open, except the look, which waits for the drawing.

**Keeping the town**

- **One town, in the browser's own storage**, under `citadel.last-town.v1`. The value is the save itself, the same JSON
  that Save downloads. The day and the ruleset are read from it: the day is `startDay + floor(max(0, currentTick - 1) /
  ticksPerDay) + 1`, which is what the HUD showed, and `cozyThreats: false` means Challenge.
- **It is written every 10 seconds** while a town runs, and when the page is hidden. So a closed tab loses 10 seconds at
  most. With two tabs the one that wrote last is the last town.
- **Not with `?bench` and not with `?mp`.** Blocked or full storage is ignored: the game goes on without it.
- **`requestSave` keeps a list of callbacks**, first in, first out. Today there is one place (`worker/sim-client.ts:14`),
  so a kept save could take the answer that the Save button waits for. The worker answers in order.

**The start dialog, with a kept town** (without one it stays as it is)

- Above the rest: "Your last town", a button "Continue", and under it "Day 24, Challenge. Founding a new town replaces
  it." or "Day 24, Cozy. Founding a new town replaces it."
- **Continue takes the way of a chosen file** (`main/save-load.ts:28-43`): "Loading the town…", the replay, the message of
  task 84. The dialog stays until the answer comes, and its buttons do nothing meanwhile.
- **When the town can't be loaded**, the toast "That save can't be loaded." shows, the kept town is removed, and the
  dialog goes back to the two rulesets. A stored value that isn't JSON with `version` 1 counts as no town.
- `boot.ts` gives the dialog the kept town and the function behind Continue, because `save-load.ts` already imports
  `new-game.ts`.

**A lost town, in Challenge only**

- In Cozy "nothing is lost", as its own text says, and people come back to an empty town. So `gameOver` ends nothing there.
- The same dialog opens, so its rules for keys and clicks hold (`main/input.ts:72` and `:208`): "The keep is sacked" or, when
  `keepSacked` is false, "The town has died out"; under it "Your town stood until day 24."; and one button, "Start again".
- **When it opens, the simulation is paused and the kept town is removed.** A lost town isn't offered again.
- **Every answer to a kept save looks at `gameOver` first.** If the town is lost by then, the kept one is removed and
  nothing is written. The worker posts the snapshot of a tick before any save made after it, so the page always knows in
  time, also in a hidden tab where the dialog opens only later.
- **"Start again" reloads the page.** The start dialog then offers both rulesets. MateQuest's and Farm's "New run" also go
  back to their first screen.
- A file loaded over the dialog closes it, as on the start screen.

## Files you OWN

- `main/last-town.ts` (new: read, write, forget, and the timer) and its test
- `ui/new-game-modal.ts`, `main/new-game.ts` (`showTown` learns the ruleset, `"cozy"` when none is given), `main/boot.ts`,
  `main/save-load.ts` and its test, `worker/sim-client.ts`
- `main/sim-client.ts` (exports `gameOver`), `main/render-loop.ts` (one call a frame that opens the dialog once)
- The start dialog's lines in `corpus/wiki/citadel-hud-and-overlays.md`

## Files you must NOT touch

- `games/citadel/sim-core/`, `games/citadel/server/`, `worker/server-client.ts`

## What to do

1. The list of callbacks, with a test: a Save press while a kept save is on its way gets its own answer.
2. `last-town.ts` with tests: the day and ruleset of a save, a broken value, storage that throws, and an answer that comes
   after the loss.
3. The start dialog and Continue, then the lost town.
4. Compare your screenshots with the drawing, and correct the wiki.

## Acceptance

- In the browser: play Challenge until day 2, close the tab and open Citadel again. The dialog names the day the HUD
  showed. Continue brings the same town, at most 10 seconds older, and it goes on.
- In the browser: let a Challenge town be sacked. The dialog comes with the right day, nothing ticks behind it, and "Start
  again" leads to a start dialog with no "Continue". Do it once with the tab hidden while the keep falls.
- `new-game-modal.test.ts` passes unchanged.
- The dialog with a kept town fits 1280x640 (`assertFitsViewport`).
- `npm run check` exits 0. Deploy step: `citadel`, the owner's.
