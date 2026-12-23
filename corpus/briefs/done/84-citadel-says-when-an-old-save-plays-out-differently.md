# Task 84: Citadel says when an old save plays out differently

**Depends on:** none.

**Builder:** Sonnet: two numbers in the save, compared after a load.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23. The owner's answer, 2026-12-23: yes to "Citadel warns when an old save plays out differently after an
update". The code was read before filing. Line numbers are from that day.

## Context

A Citadel save holds no town. It holds the seed, the tick and the player's orders
(`games/citadel/sim-core/src/snapshot/index.ts:90-106`), and a load plays them again from the first tick
(`games/citadel/sim-core/src/sim-bootstrap.ts:87-130`). When a rule of the game has changed since, the same orders give
another town. The page says nothing: `loaded` only means that the replay ran to its end
(`games/citadel/client/src/worker/sim-worker.ts:121`).

## Decisions

All settled. None is open.

- **A save also holds how large the town was:** `town: { people, buildings }`, written by `serializeSave`. `people` is the
  population. `buildings` leaves out roads and bridges, as the page's own count does (`main/sim-client.ts:116`), because a
  number with every road tile in it says little.
- **The day isn't compared.** It follows from the save's own tick and day length, so it always agrees.
- **The field is optional and `version` stays 1.** A save made before this change has no numbers and loads without a word,
  as today. An older page ignores the field.
- **The worker counts and the page compares.** After a replay the worker takes the numbers from
  `loaded.serializeSave(tick).town`, so there is one way to count, and sends them with `loaded`. `loadSave` hands them to
  its callback, and `null` when the save couldn't be loaded.
- **When either number differs, the page says:** "Citadel has changed since this save. People: 20, now 14. Buildings: 33,
  now 31." The first number of each pair is the save's. It is a toast that stays 10 seconds (`toasts.hold`, released by a
  timer), because a usual one goes after 4.2 seconds and this one has four numbers.
- **The town still loads.** The message explains, it doesn't refuse.
- **`town` in a file is input.** If `people` or `buildings` isn't a number, nothing is compared.

## Files you OWN

- `games/citadel/sim-core/src/snapshot/index.ts` (`CitadelSave` and `loaded`), `serializeSave` in `sim-bootstrap.ts`
- `games/citadel/client/src/worker/sim-worker.ts`, `sim-client.ts` and `server-client.ts` (only the type of `loadSave`)
- `games/citadel/client/src/main/save-load.ts` and its test
- The line on loading in `corpus/wiki/citadel-hud-and-overlays.md`

## Files you must NOT touch

- `loadFromSave` and the simulation's systems
- `games/citadel/server/`

## What to do

1. Tests in `save-load.test.ts`: a save whose numbers are right shows no message, one with other numbers shows the words
   above, one with no `town` and one with `"town": 5` show nothing.
2. Add the field, the answer and the message.
3. Walk it (below), then correct the wiki.

## Acceptance

- In the browser: play Cozy for two days, build three houses, press Save and load the file. No message. Change both
  numbers in the file and load it again: the message shows the changed numbers first and the town's own after "now", and
  stays 10 seconds. Look at it in a screenshot at 1280x640.
- The cases already in `save-load.test.ts` and `sim-worker.test.ts` pass unchanged.
- `npm run check` exits 0. Deploy step: `citadel`, the owner's.

## Outcome (2026-12-23)

- **Done.** A save holds `town: { people, buildings }`. The worker's `loaded` answer carries the replayed town's numbers
  (`CitadelTown` in `snapshot/index.ts`), `loadSave` hands them or `null` to its callback, and `main/save-load.ts`
  compares them and holds the message for 10 seconds. The next load takes an earlier message away.
- **`serializeSave` returns `town` as a required field**; on `CitadelSave` it stays optional.
- **Walked in the built game at 1280x640:** Cozy, three houses, day 5, saved and loaded with no message
  (3 people, 8 buildings). With the file's numbers set to 20 and 33 the message read "People: 20, now 3. Buildings: 33,
  now 8.", was still there 7 seconds later and was gone by 12.
- **Checks:** `check:fast`, the touched tests and the full gate, which exits 0.
- **Owner step:** deploy `citadel`.

