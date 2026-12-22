# Task 76: Citadel says when a file can't be loaded, and a loaded town stays

**Depends on:** task 72, which changes the same load.

**Builder:** Sonnet: two messages, one dialog and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Loading a town in Citadel can fail without a word, and a town loaded from the start screen is thrown away by the next
click.

`games/citadel/client/src/main/save-load.ts` writes both failures to the console only: a file that isn't JSON, and a
file with another version number. The worker has no message for a load that throws. Task 72 says the page shows "the
message it has for a bad file". There is no such message. Walked in a copy: after "hello", version 2 and a file with
no command log the page showed nothing, and with the last one the game also stood still, which task 72 fixes.

The start dialog "Found your settlement" stays open over a loaded town. Its two buttons are the only way to close it,
and both start a new town. Walked in a copy: a saved town was loaded at tick 952 and ran under the dialog. A click on
"Cozy" put a new town at tick 0 in its place.

Loading also takes time, because the whole game is played again. Twenty minutes at 1x took 1.8 seconds with nothing on
the page. A long game takes much longer.

## Decisions

All settled. None is open.

- **The worker answers a load** with `loaded`, or with `load-failed` when the replay throws. The page shows failures
  with the toasts the game already has.
- **The words:** "That file isn't a Citadel save.", "That save is from another version of Citadel." and "That save
  can't be loaded."
- **"Loading the town…" shows from the choice of the file until the answer.**
- **A town that loaded closes the start dialog** and sets the page as the start of a game does. A failed load leaves
  the dialog open.
- **The Save button is off until a town exists.** Today it does nothing then.

## Files you OWN

- `games/citadel/client/src/main/save-load.ts`, `main/new-game.ts`, `ui/new-game-modal.ts`, `worker/sim-worker.ts`,
  `worker/sim-client.ts`, and the worker's message types in `games/citadel/sim-core/src/snapshot/`

## Files you must NOT touch

- `games/citadel/server/`, `loadFromSave` and `serializeSave` in `sim-bootstrap.ts`

## What to do

1. Add the two answers and test the worker with a file that has no command log.
2. Show the messages and close the dialog.
3. Walk it: three bad files during a game, a good file from the start screen, and a good file after a bad one.

## Acceptance

- Each bad file shows its message, and the running town goes on.
- A town loaded from the start screen is still there a minute later, with no dialog.
- `npm run check` exits 0. Deploy step: `citadel`, the owner's.
