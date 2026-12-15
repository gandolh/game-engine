# Task 69: A building's panel follows the Citadel villagers working inside

**Origin:** the todo [2026-12-14-citadel-villager-on-a-building-cannot-be-followed](../../todos/2026-12-14-citadel-villager-on-a-building-cannot-be-followed.md),
the half that [Task 68](../done/68-a-click-on-a-drawn-citadel-villager-follows-them.md) leaves open. Filed 2026-12-15 after the
owner's call that day.

**Builder:** Sonnet ([routing.md](../../routing.md)).

**Depends on:** none. It touches none of Task 68's files except the controls wiki line, and runs after it in number
order.

**Before you start:** run `brief-board guide`.

## Context

The Citadel villager in the todo stood at work inside a farm for minutes. A Citadel villager at work isn't drawn
(`citadel-renderer.ts` draws only `isTravellingFsm` villagers), so Task 68's click can't reach them, and a click on the
farm opens the farm's inspect panel. A click on the map is the only way to start following anyone today.

The snapshot already says who is inside. A Citadel villager whose `fsm` is `"work"` stands on their workplace's
centre tile: `villagerPos` in `games/citadel/sim-core/src/systems/villager-system.ts` returns the last tile of the
path home → work, and `bfsPath` (`sim-core/src/world/pathfinder.ts`) ends that path on the goal, `workX`/`workY`, the
building's centre (`cx`/`cy` where `assign` picks the workplace). So the client finds them with no sim change:
`fsm === "work"` and `(x, y)` inside the building's footprint.

The inspect panel (`games/citadel/client/src/ui/inspect-panel.ts`) already has a pool of buttons that come and go:
the trading post's "Trade:" offers (`MAX_TRADE_OFFERS`, `refreshTradeOffers`). It is refreshed from
`render-loop.ts` with the selected `BuildingSnapshot`, and its actions are wired in `main/inspect.ts`. Following is
`setFollowId(id)` plus `villagerPanel?.markOpened()` (`main/follow.ts`), the same calls the map click makes in
`worldClick`.

## Decisions

All settled. None is open.

- **The building's panel offers Follow** (owner, 2026-12-15; rejected: following once they walk out is enough). The
  inspect panel lists the Citadel villagers at work inside the selected building, each with a Follow button.
- **"Inside" means at work there now**: `fsm === "work"` and the snapshot's `(x, y)` inside the footprint
  (`b.x <= x < b.x + b.w`, the same for y). A worker out hauling or walking is drawn and can be clicked on the map,
  so the panel leaves them out. Residents at home in a house aren't listed either: the owner's call named the
  villagers working inside.
- **The look follows the trade box**: a muted heading `Inside now:`, then one button per villager reading
  `Follow villager #12`, in villager id order. The workplace already names their job, so the row doesn't. With
  nobody inside, the whole section is hidden, as the trade box is with no trader; the `Workers: 2/3` line stays as
  it is (it counts the workers assigned, not the ones inside).
- **The section sits right under the details box** (the one holding the `Workers:` line), above the trade box.
- **The pool is as big as the largest `workerSlots` in `PRODUCTION_DEFS`** (4 today), computed from the table, not
  typed in. The list can't be longer than the building's slots.
- **Follow closes the building's panel**, then starts following: `closeInspect()`, `setFollowId(id)`,
  `villagerPanel?.markOpened()`. The two panels would otherwise stack (the villager panel lays out at y = 380), and
  the camera now belongs to the villager. The camera moves to the building's centre, where the villager is, and
  keeps following when they walk out. Esc releases the follow, as today.
- **The list is rebuilt on every refresh** from the latest snapshot, so a villager who walks out drops off it. A
  button pressed for a villager who has just left still follows them; one who no longer exists is released by
  `followReleaseId` on the next snapshot, as today.
- **A settlement with no store blinks, and that is accepted.** With no storage building, `assign` sets the store to
  the workplace, so the haul and the walk back are one-tick legs on the same tile: the row drops out for two ticks of
  every work cycle (300 ticks of `work` at the client's 1,200 ticks a day) and comes back. A press in that gap does
  nothing; press again. A fresh game seeds a storehouse beside the first farm (`seededLayout` in
  `sim-core/src/sim-bootstrap.ts`), so the haul there is a real walk and the worker is drawn while out.

## Files you OWN

- `games/citadel/client/src/ui/selection.ts` (a `villagersInside(building, villagers)` beside `buildingAtTile`) and a
  test beside it
- `games/citadel/client/src/ui/inspect-panel.ts` and `inspect-panel.test.ts` (the state field, the section, a
  `follow(id)` action)
- `games/citadel/client/src/main/inspect.ts` (wire `follow`)
- `games/citadel/client/src/ui/building-info.ts` and its test, only if the largest `workerSlots` gets a helper beside
  `getWorkerSlots` (`PRODUCTION_DEFS` comes from `@citadel/sim-core`)
- `games/citadel/client/src/main/render-loop.ts`, only to pass the villagers inside into `inspectPanel.refresh`
- `corpus/wiki/citadel-controls.md` (the Mouse bullet: a villager at work can be followed from their building's
  panel), `corpus/wiki/citadel-hud-and-overlays.md` (the inspect panel's description, one line), `corpus/log.md`

## Files you must NOT touch

- Citadel's sim (`games/citadel/sim-core`): the snapshot already carries what the panel needs
- `main/input.ts`, `citadel-renderer.ts`, `citadel-fx.ts` (Task 68's), `follow.ts`, `ui/villager-panel.ts`
- Farm, Hollow, MateQuest and `@engine/*`

## Steps

1. Write the tests first. `villagersInside`: a villager at work on the building's centre tile is in; one walking
   across the footprint is out; one at work in another building is out; the result is in id order. The panel: the
   section shows one `Follow villager #N` button per villager inside, in order; it is hidden with nobody inside;
   activating a button calls `follow` with that villager's id; a refresh whose list changed reports `changed` (so
   the layout is recomputed).
2. Add `villagersInside`, the panel's state field (the ids, or the snapshots, of the villagers inside), the section
   and the `follow` action, then wire it in `inspect.ts` and pass the list from `render-loop.ts`.
3. Walk it in the browser (`npm run citadel`, `?cozy`, the dev hook `window.__citadel`), the todo's own case: a
   fresh Cozy game and its first farm. Wait for the first Citadel villager to be at work there, open the farm's
   panel, check `Inside now:` lists them, press their Follow and check the building's panel closes, the villager panel
   opens and the camera stays on them when they walk out. Open a building nobody is inside and check the section is
   gone.

## Acceptance

- Step 1's tests pass, and `npm run check` exits 0.
- Step 3's walk written in the outcome (no screenshots needed).
- The outcome names the owner step: `node cli.ts citadel deploy` from vps-deploy (static client).
- `bash corpus/lint.sh` is clean.

## Owner steps

- `node cli.ts citadel deploy` from vps-deploy.

## Outcome (2026-12-15)

Built as written, on Node 26.15.0 (commit 2e6bc456).

- `villagersInside(building, villagers)` sits in `ui/selection.ts` (`fsm === "work"`, inside the footprint, id order). The panel gets `villagersInside: readonly number[]` in its state and `follow(id)` in its actions: a muted `Inside now:` then `Follow villager #N` buttons, in a box right under the details box and above the trade box, hidden with nobody inside. The pool is `maxWorkerSlots()` (new in `ui/building-info.ts`, the largest `workerSlots` in `PRODUCTION_DEFS`, 4 today). Each button reads the current id list at press time, like the trade buttons. `main/inspect.ts` wires `follow` to `closeInspect()`, `setFollowId(id)`, `villagerPanel?.markOpened()`; `render-loop.ts` passes the ids.
- **Tests (10 more, all in `inspect-panel.test.ts`, which already held the selection tests):** `villagersInside` in id order, a walker out, a worker in another building out; the panel's buttons in order, the section's place, hidden when empty, a press follows that id, a press after the list shrank follows the current entry, `changed` on every list change and not on a repeat, the pool covers the table's largest slot count. The `follow` wiring in `inspect.ts` has no unit test; the walk covers it.
- **Gate:** the one shared run described in [Task 68](../done/68-a-click-on-a-drawn-citadel-villager-follows-them.md): 4886 tests in 22 workspaces (4868 before), `format:check` failing on 5 Farm-first-load scripts I did not touch.
- **Walk (headless Chromium, dev client, `?cozy`, fresh game, the todo's first farm).** Villager #1 was at work at (91,94) in the farm at (90,93). The farm's panel showed `Workers: 1/1`, then `Inside now:` and `Follow villager #1` (screenshot read). Pressing it closed the building's panel, opened the villager panel and kept the camera on them: sampled every 200 ms, the camera centre went from 3008,1504 to 3033,1527 while they hauled to the storehouse and walked back, and returned to 3008,1504 when they resumed work. A house, with nobody inside, showed no `Inside now:` section (screenshot read).
- **Not run here:** the deploy.

**Owner steps** (once for Task 68 and 69 together), from the vps-deploy checkout: `node cli.ts citadel deploy` (static client).
