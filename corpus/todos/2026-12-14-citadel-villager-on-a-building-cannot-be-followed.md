# A Citadel villager standing on a building can't be followed

status: promoted
created: 2026-12-14
promoted: 2026-12-15 to [Task 68](../briefs/done/68-a-click-on-a-drawn-citadel-villager-follows-them.md); the owner chose the Citadel villager drawn on top. A Citadel villager at work inside went to [Task 69](../briefs/done/69-a-buildings-panel-follows-the-citadel-villagers-working-inside.md): the building's panel lists them with a Follow button (owner, same day).
context: seen in the browser while walking [brief 60](../briefs/done/60-citadels-camera-follows-the-villager.md).

## What happens

Start a Cozy game. The first Citadel villager stood on a farm's tile for at least four minutes. Clicking them opens the
farm's inspect panel, so the follow panel never opens. The walk for brief 60 had to follow the second Citadel villager.

## Why

`games/citadel/client/src/main/input.ts`, the plain-click branch of `worldClick`: `openInspectAtTile(tx, ty)` runs
first and returns, so `nearestVillager` is only asked when no building stands on the clicked tile.

## To decide

Which wins on a shared tile: the Citadel villager drawn there, or the building under them. One option is to pick the
Citadel villager when the click lands on their drawn sprite, and the building otherwise.
