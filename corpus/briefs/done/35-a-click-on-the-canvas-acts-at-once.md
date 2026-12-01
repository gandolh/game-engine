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

## Outcome

Done 2026-12-01, waiting on the deploy. Evidence: [the verify folder](../../verify/2026-12-01-click-acts-at-once/README.md).

| The loop, on the local build | Before (`33a0b5d`) | After |
|---|---|---|
| Citadel gestures | fails `jitter` on a build-bar button | all 11 act |
| MateQuest gestures | fails `jitter` on Atacă and on the keypad | all 13 act |
| Farm gestures (step 4) | fails `jitter` on Randomize | all 5 act |
| Citadel, a placing click to the first changed frame | 105.3 ms, frame 3.5 | **1.6 ms, frame 0** |
| MateQuest, a typed digit | 1.5 ms, frame 0 | 1.7 ms, frame 0 |
| MateQuest, a map node to the fight (the worker's answer) | 55.5 ms, frame 1 | 54.4 ms, frame 1 |

Medians of ten in headless Chromium on SwiftShader, where a frame takes 25-35 ms; frame 0 is the first frame after the
release, so the client-side feedback now lands on the release's frame in both games.

**The cause.** `@engine/ui`'s dispatcher took any movement between press and release for a drag (its threshold
defaulted to 0), and a drag activates nothing: the button went down and came up without acting. Every in-canvas
button in Citadel, MateQuest and Farm went through it. It now defaults to the click slop, `CLICK_SLOP_PX` (5 px), and a
press can carry its pointer's slop: `clickSlopPx("touch")` is `TOUCH_SLOP_PX` (10 px)
([pointer.ts](../../../engine/ui/src/input/pointer.ts)). Citadel's lag was its placement: the command left on the
release and the snapshot came back in about 31 ms, but the building then eased in from nothing, so the first changed
frame was the third or fourth. The client now draws it at once as a see-through stamp until the snapshot brings it
([pending-placements.ts](../../../games/citadel/client/src/main/pending-placements.ts)).

**Pointer events.** Citadel ([input.ts](../../../games/citadel/client/src/main/input.ts)), MateQuest
([ui/canvas-input.ts](../../../games/mathquest/client/src/ui/canvas-input.ts), moved out of `main.ts` to be tested) and
Farm (the UI host, camera drag, right-click tool use, hotbar and inventory drags) listen to
`pointerdown`/`pointermove`/`pointerup`/`pointercancel` with `setPointerCapture` and `touch-action: none` on the canvas.
No game listens to `mousedown`/`mouseup` any more. The world acts on the release, not on a later `click`, so the click
suppression that could carry ownership into the next press is gone; a pan starts only past the slop. Hollow already used
pointer events; its orbit camera now moves only past the slop and handles `pointercancel`.

**Deviations.**

- The brief asked for Playwright specs under each game's e2e folder. There are none, and Playwright is not a
  dependency of the repo, so the loop is [loop.mjs](../../verify/2026-12-01-click-acts-at-once/loop.mjs) in the verify
  folder (brief 34's approach, as the handoff asked), and the kept regression is the gestures as unit tests against a
  real dispatcher in each game's suite; with the old default they fail.
- The stamp needed a few lines in Citadel's `main/render-loop.ts` (draw the pending placements, settle a confirmed
  one), outside the input modules the brief names.
- The pointer-capture rejection on [engine-ui.md](../../wiki/engine-ui.md) (sweep-03) is superseded by this brief's
  decision; the page says so.
- Farm's right-click and slot drags use the shared slop (5 px, straight-line) instead of their own 5 and 4 px.
- Hollow was checked by reading its camera input and by its new unit test, not by the browser loop: its click is a 3D
  pick on moving villagers, with no fixed target for the loop.

Commits: 16533b4 (engine UI: the click slop), 4e9a933 (Citadel), cf06445 (MateQuest), 00be698 (Farm), 78e37fd
(Hollow), and the closeout.
Checks run: `npm run check` exited 0 after the last code change (typecheck, lint, format:check, check:conventions,
test); the loop on the before and after builds (Citadel, MateQuest, Farm); `bash corpus/lint.sh` passes.
Checks skipped: `npm run gates` (the Acceptance doesn't name it); the browser loop on Hollow (no fixed click target);
a phone or a real GPU (none here); the brief-board steps (brief-board was not available in this session).
Owner steps: from the vps-deploy checkout, `node cli.ts citadel deploy`, `node cli.ts mathquest deploy`,
`node cli.ts farm-valley deploy` and `node cli.ts hollow deploy` (client changes only); then a few placements in
Citadel and a few answers in MateQuest, on the laptop and on the phone.
