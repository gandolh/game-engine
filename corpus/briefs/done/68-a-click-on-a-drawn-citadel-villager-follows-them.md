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
  building. They can be followed from that building's panel ([Task 69](../todo/69-a-buildings-panel-follows-the-citadel-villagers-working-inside.md))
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

## Outcome (2026-12-15)

Built as written, on Node 26.15.0 (commit 80013999). A plain click now asks `drawnVillagerAt` (in `citadel-renderer.ts`) first, then `openInspectAtTile`, then `nearestVillager`.

- **One shared box.** `villagerDrawBox(iso, v, fx, clockMs)` returns the `isoPointBox` at the villager's drawn position plus the lift (gait offset + mood slump); `pushScene` and `drawnVillagerAt` both call it. The heading tracker's squash and lean stay out of the hit box, as decided. Of the villagers under the click, the one with the largest `depth` wins (the renderer sorts by it, so that is the one drawn last); a tie goes to the later one in the list. A villager not in a travelling `fsm` is never hit.
- **World-space click.** `input.ts` turns the click into world coordinates with `screenToWorld` and the same device-pixel and camera fit as `eventTile`.
- **Two files outside the list.** The click needs the frame's interpolated position and gait lift, which live in `render-loop.ts`; it now writes them, with the frame time, into `villagerDrawContext` in `main/fx.ts`, and `input.ts` reads that. `render-loop.ts` builds the same two functions it passed before.
- **Tests (8 more).** `citadel-renderer.test.ts` (4): the click hits at the pushed sprite's centre and misses just outside it on all sides; the fx position and lift move the box; a villager at work is never hit; of two overlapping villagers the front one wins in either list order. `input.test.ts` (4): a drawn villager is followed though `openInspectAtTile` would say yes (and that is not asked); with none drawn the building opens and nobody is followed; open ground follows `nearestVillager` as before; empty ground closes an open inspect panel. The input tests mock the renderer's hit function, so they pin the order of the branches; the real hit test is the renderer's.
- **Gate (one run for 68 and 69, after the last code commit, through heavy.sh, foreground):** typecheck, lint, check:conventions and test pass; `format:check` FAILS on 5 files this brief did not touch (`corpus/verify/2026-12-15-farm-first-load/*.mjs`, committed by 4b9ddd8b, not Prettier-formatted). I left them: they belong to the Farm first-load work. Tests: 22 Vitest workspaces, 4886 tests (baseline 4868 from Task 63; +8 here, +10 in Task 69).
- **Walk (headless Chromium on the Citadel dev client, `?cozy`, `window.__citadel`, a fresh game, game paused for the click).** Villager #1 was drawn hauling grain over the storehouse tile (91,97), a building in the snapshot. Clicking the villager's figure opened the follow panel (`Villager #1, Job: Farmer, Activity: haulToStore, Carrying: Grain`, no building panel) and the camera was 11-12 px from the view centre on them. In another pass the same villager was over the farm's tile (91,95). Clicking the farm's own tile with nobody drawn there opened the Farm inspect panel (screenshot read).
- **Not run here:** the deploy.

**Owner steps** (once for Task 68 and 69 together), from the vps-deploy checkout: `node cli.ts citadel deploy` (static client).
