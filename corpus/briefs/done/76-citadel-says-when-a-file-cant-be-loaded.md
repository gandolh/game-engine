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

## Outcome (2026-12-22)

Built as written, in the commit ending in `(brief 76)`.

- **The answers:** `WorkerOutbound` has `loaded` and `load-failed`. A load posts its first snapshot, then `loaded`; it
  no longer posts `ready`. A replay that throws is answered with `load-failed`, and the cause goes to the console.
- **The page:** a file that isn't JSON, or JSON with no numeric `version`, isn't a Citadel save; any other number than 1
  is another version. `loadSave` takes a callback for the answer. "Loading the town…" is a toast that stays until it is
  released (`ToastManager.hold`), and Load is off meanwhile.
- **The dialog:** a loaded town closes it, turns Save on and clears the dialog's accessibility mirror, like the start
  of a game. The camera goes to the town's buildings, or to the core of the valley when it has none.
- **Save and Load** start disabled in the page. Save comes on with the first town, Load when the start dialog exists:
  a town loaded before that would have had the dialog open over it.
- **Files beyond the list:** `boot.ts` (the start of a game now calls the two functions in `new-game.ts` that a load
  calls), `dom.ts`, `index.html`, `style.css` (the look of a disabled button), `ui/toast.ts`, `server-client.ts` (a
  multiplayer room refuses loads, so it answers with a failure at once) and `render-loop.ts`: toasts are drawn over the
  start dialog. The walk showed the second toast behind it.
- **Tests:** `save-load.test.ts` joins the page's code to the real worker code and picks files: one bad file on the
  start screen, a good one whose town is still there 1,200 ticks later, five bad files during a game, and a good one
  after a bad one. `toast.test.ts` covers the held toast, and the worker test expects `load-failed`.
- **Walk** (headless Chromium, dev client, 1280×720, five of the screenshots read): on the start screen the three bad files each
  showed their words, the dialog stayed and Save was off. A save of tick 952 closed the dialog; 60 seconds later the
  same town was at tick 2156. In that game the three bad files showed their words while the tick went on from 2207 to
  2495, and the good file then loaded at 952. A save of 240,000 ticks showed "Loading the town…" for a few seconds,
  until the town came. An empty Challenge save loaded with the camera on the core.
- **Checks** (tasks 72 and 76 together): `npm run check` passes typecheck, lint, format:check and check:conventions,
  and exits 1: its test step ended in 4 tests over their 5-second limit, on a laptop with a load of 25 to 40.
  They are in `station-inbox-clear.test.ts` (Farm), `sim-bootstrap.mortality-emergence.test.ts` and
  `sim-bootstrap.scarcity.test.ts` (Hollow). Neither task touches those games. The Hollow files pass on their own; the Farm one passed on its own once, then took 7.0 s in one test
  and passed with `--testTimeout=60000`. All 43 test files of the Citadel client and 42 of its sim pass in the gate.

**Owner step**, once for Tasks 72 and 76, from the vps-deploy checkout: `node cli.ts citadel deploy` (static client).
