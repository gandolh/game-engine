# Task 68: A click on a drawn Citadel villager follows them, even over a building

**Origin:** the todo [2026-12-14-citadel-villager-on-a-building-cannot-be-followed](../../todos/2026-12-14-citadel-villager-on-a-building-cannot-be-followed.md),
seen while walking [Task 60](../done/60-citadels-camera-follows-the-villager.md). Filed 2026-12-15 after the owner's
call that day.

**Builder:** Sonnet ([routing.md](../../routing.md)).

**Depends on:** none.

**Before you start:** run `brief-board guide`.

## Context

In Citadel, a plain click on the world (`worldClick` in `games/citadel/client/src/main/input.ts`) runs
`openInspectAtTile(tx, ty)` first and returns when a building stands on the clicked tile. `nearestVillager` (in
`games/citadel/client/src/render/citadel-fx.ts`, within `FOLLOW_PICK_RADIUS_TILES` = 1 of the tile) is asked only when
no building is there. So a Citadel villager drawn over a building's tile can't be followed: the click opens the
building's inspect panel.

Only travelling Citadel villagers are drawn (`isTravellingFsm`: `walkToWork`, `haulToStore`, `walkHome`;
`citadel-renderer.ts` skips the rest). A villager at work is inside the building and not drawn.

## Decisions

All settled. None is open.

- **What is drawn on top wins** (owner, 2026-12-15; rejected: the building always wins, a small menu when both are
  under the click). A plain click that lands inside a drawn Citadel villager's sprite follows that villager. A click
  anywhere else on a building's tile opens the building, as today.
- **"Inside the sprite" means the box the renderer draws**: `villagerQuad(v, clockMs).width`, placed by
  `iso.isoPointBox` at the villager's drawn position (`fx.villagerPos`, plus 0.5), lifted by `fx.villagerYOffset`
  and the mood slump, as `citadel-renderer.ts` computes it. Move that computation into one exported function that the
  renderer and the click both call, so the two can't drift. The heading tracker's squash and lean are left out of the
  hit box; they change its size by a few per cent.
- **Only drawn villagers can be hit.** A Citadel villager at work isn't drawn, so a click on their building opens the
  building. They can be followed from that building's panel ([Task 69](69-a-buildings-panel-follows-the-citadel-villagers-working-inside.md))
  or once they walk out.
- **Two Citadel villagers under one click:** the one drawn last (on top) wins.
- **On open ground nothing changes:** with no drawn villager under the click and no building on the tile,
  `nearestVillager` picks as today, and a click on empty ground closes the panel or ends the follow as today.
- **The click goes in world space**: turn the click's device pixel into the camera's world coordinates with the same
  transform `eventTile` uses, and test the boxes there.

## Files you OWN

- `games/citadel/client/src/main/input.ts` (the plain-click branch of `worldClick`) and `input.test.ts`
- `games/citadel/client/src/render/citadel-renderer.ts`, only to move the villager's drawn box into the shared
  function, and its test
- `games/citadel/client/src/render/citadel-fx.ts` and its test, if the hit test lives beside `nearestVillager`
- `corpus/wiki/` (the Citadel page that describes following, one line), `corpus/log.md`

## Files you must NOT touch

- Citadel's sim (`games/citadel/sim-core`), the follow camera (`follow.ts`), the inspect panel, the build tools
- Farm, Hollow, MateQuest and `@engine/*`

## Steps

1. Move the villager's drawn box out of the renderer's loop into the shared function. The renderer's draws stay
   exactly as they were (its test, or a new one, checks a few villagers' boxes before and after).
2. Write the tests first: a click inside a drawn villager's box over a building follows the villager; a click on the
   same tile outside the box opens the building; a click where a villager at work stands opens the building; two
   overlapping villagers pick the one drawn last; a click on open ground behaves as today.
3. Change the plain-click branch: the drawn-villager hit test, then `openInspectAtTile`, then `nearestVillager`.
4. Walk it in the browser (dev server, `?cozy`, the dev hook `window.__citadel`): wait for a Citadel villager walking
   across a building's tile, click their figure and check the follow panel opens and the camera follows; click the
   building beside them and check its inspect panel opens.

## Acceptance

- Step 2's tests pass, and `npm run check` exits 0.
- Step 4's walk, both clicks, written in the outcome (no screenshots needed).
- The outcome names the owner step: `node cli.ts citadel deploy` from vps-deploy (static client).
- `bash corpus/lint.sh` is clean.

## Owner steps

- `node cli.ts citadel deploy` from vps-deploy.
