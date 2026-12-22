# Task 74: A Citadel building put up in the same pause gets its workers

**Depends on:** none.

**Builder:** Sonnet: two caches, three deletes and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

A player pauses, takes a building down and puts another one up. The new one never gets a worker, and the town can
starve from it.

`games/citadel/sim-core/src/systems/villager-system.ts:210-240` keeps a list of the buildings that need workers. It
builds the list again only when the number of buildings changes. One demolish and one placement in the same pause
leave the number equal, so the list still holds the old building and misses the new one.
`systems/fire-system.ts:114-125` uses the same trick.

Measured in a copy: the only mill was replaced during one pause. The new mill was connected and had 0 workers for 12
days while 2 to 4 villagers stood idle. Bread went from 18 to 0 by day 7 and the population from 6 to 2. One more road
tile then changed the number, and the mill got its worker.

A second fault sits in the same place. Nothing removes a building's entry from `fireState` when the building goes. A
burning house that is taken down counts as a fire for ever: 20 days later the siege panel still said "Fire: 1
building(s) burning" in a town with no house.

## Decisions

All settled. None is open.

- **Both caches compare the query's `version`**, not the number of entities. The counter in
  `engine/core/src/ecs/world.ts:29-37` exists for this, and `games/farm/sim-core/src/world/feature-cells.ts:44` shows
  the use.
- **A building that leaves the town takes its `fireState` entry with it**, in all three places: the demolish command,
  a raid's damage and a fire that burns it down.
- **Old saves replay under the fixed rule.** A save that holds such a pause loads into the town the player meant to
  have. No version number changes.

## Files you OWN

- `games/citadel/sim-core/src/systems/villager-system.ts`, `systems/fire-system.ts`, `systems/siege-resolution.ts`,
  and the demolish command in `sim-bootstrap.ts`
- `systems/villager-assign-cache.test.ts` and the fire tests beside it

## Files you must NOT touch

- `games/citadel/server/`, `loadFromSave` and `serializeSave` (task 72 owns them), `engine/core/`

## What to do

1. Write the two tests first: a mill replaced by `applyCommands` in one pause, and a burning house demolished.
2. Change the two caches.
3. Delete the fire entry in the three places. One small helper is enough.
4. Add a test that a demolished house lowers the room for people. With that line taken out in a copy, all 332 tests
   passed.

## Acceptance

- The replaced mill has a worker on the next day, with the building count unchanged.
- `countActiveFires` is 0 after a burning building is demolished, razed by a raid or burned down.
- `determinism.test.ts` passes.
- `npm run check` exits 0. Deploy step: `citadel`, the owner's.

## Outcome (2026-12-22)

- **Done.** The villager and fire caches compare the building query's `version`. `dropBuildingState` in
  `systems/fire-system.ts` takes a building's runtime state and its fire entry together, and the demolish command, a
  raid's damage and a fire that burns a building down call it.
- **Tests:** a mill replaced in one pause, live and after a save and load; a burning building demolished, burned down
  and razed by a raid; a well replaced in one pause; the room for people after a house is demolished. The mill, fire and
  well tests failed before the change.
- **Not changed:** an army's attack (`systems/army.ts`, `destroyBuilding`, used with armies enabled) is a fourth way a
  building leaves the town, and it still keeps the fire entry. The brief names three.
- **Checks:** `@citadel/sim-core` tests (339, the determinism test among them) and `npm run check:fast` pass.

**Owner step**, from the vps-deploy checkout: `node cli.ts citadel deploy` (static client).
