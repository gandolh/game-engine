# Task 35: A click on the canvas acts, and acts at once

**Depends on:** nothing.

**Builder:** Opus (input across two games, a diagnosis first).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so), and load the `diagnose` skill.

## Context

On 2026-11-29 the owner reported that in the games a click sometimes shows visually but does nothing on the canvas:
Citadel doesn't place the building, and MateQuest doesn't take the input. Clicks also feel delayed by a noticeable
amount of time.

The controller read the input paths (read only, nothing reproduced yet):

- **Mouse events only.** Citadel (`games/citadel/client/src/main/input.ts`) and MateQuest
  (`games/mathquest/client/src/main.ts:421-495`) listen to `mousedown`/`mouseup`/`click`, not pointer events.
- **Clicks dropped as pans.** Citadel's world click returns early while `isPanning` (`input.ts:519` and `:590`; set at
  `:406`). MateQuest's map mode turns a press into a pan past 5 px (`PAN_THRESHOLD`, `main.ts:302`).
- **Gesture ownership.** Citadel tracks whether the UI owned a gesture (`uiPressActive`, comments at `input.ts:48-75`
  and `:230-240`), and its own comments describe states that "would eat the player's NEXT world click".
- **The command's trip.** Citadel sends `placeBuilding` through `client.sendCommand` to its sim worker
  (`worker/sim-client.ts`) or the server's WebSocket (`worker/server-client.ts`); MateQuest posts to
  `worker/sim-worker`. The result shows only after the sim's next tick and snapshot.

## Decisions

All settled. None of them is open.

- **Reproduce first.** With the `diagnose` skill, build a deterministic loop on the local build (Playwright): a press,
  a 1-3 px move, a release; a press and release inside one frame; a click right after a HUD click. Measure the time from
  release to the visible change. The loop becomes the regression test.
- **Fix every cause the loop finds.** The candidates are the four above. A press becomes a pan only past a threshold
  (MateQuest's 5 px, Citadel's too), and a UI-owned gesture never leaves ownership set for the next one.
- **Pointer events.** Both games move to `pointerdown`/`pointerup`/`pointercancel` with `setPointerCapture`. This is the
  current web pattern, and it covers touch on the owner's Android phone the same way.
- **Feedback in the same frame.** Whatever the client can show alone (the placement ghost, a pressed field, a typed
  digit) shows on the release's frame. The command is sent on the event, not on the next frame or tick. The sim's
  answer still waits for its tick.
- **Farm and Hollow:** check their canvas input for the same causes, and fix any you find the same way.

## Files you OWN

- `games/citadel/client/src/main/input.ts` and the input modules beside it, `games/mathquest/client/src/main.ts` and its
  `ui/` input code, the same files in Farm and Hollow only if step 4 finds a cause there
- `engine/ui/src/input/` if the dispatcher is part of a cause, with its tests
- new Playwright specs for the loop, under each game's existing e2e folder
- `corpus/` pages for this brief: the outcome, `log.md`, a line in the wiki page on input

## Files you must NOT touch

- The sims' logic (`sim-core`, workers), beyond sending a command sooner. Brief 33's and 34's files.

## Steps

1. The repro loop, failing on today's code, with the before latency (release to visible change, median of ten).
2. Fix Citadel; the loop passes.
3. Fix MateQuest; the loop passes.
4. Check Farm and Hollow with the same loop.
5. The after latency.

## Acceptance

- [ ] The loop's specs fail on the commit before the fix and pass after, for Citadel and MateQuest.
- [ ] Before and after latencies are in the outcome; the client-side feedback lands on the release's frame.
- [ ] No game listens to `mousedown`/`mouseup` on its canvas any more.
- [ ] `npm run check` exits 0 and `bash corpus/lint.sh` passes.

## Owner steps

- Deploy each changed game with the phase the guide gives for the paths changed (`node cli.ts citadel deploy`,
  `node cli.ts mathquest deploy`, and the same for any other game fixed).
- Try a few placements in Citadel and a few answers in MateQuest, on the laptop and on the phone.

## Owner decisions

- Reported 2026-11-29 (owner): clicks show but don't act, and lag. Reproducing first, pointer events and same-frame
  feedback are the controller's calls.
