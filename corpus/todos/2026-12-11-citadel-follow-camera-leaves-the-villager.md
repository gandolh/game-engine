# Citadel's follow camera leaves the villager it follows

status: promoted
created: 2026-12-11
context: seen in the browser while checking [brief 54](../briefs/done/54-citadel-loses-its-import-cycles-and-its-source-assertions.md).
Older than that brief, which allowed no behaviour change.

**Promoted on 2026-12-12 to [brief 60](../briefs/done/60-citadels-camera-follows-the-villager.md); built 2026-12-14.**

## What happens

Start a Cozy game, wait for the first villager, click the villager. The follow panel opens, and the camera slides away
from the town and stops over empty grass.

## Why

`games/citadel/client/src/main/render-loop.ts`, the `followId !== null` block: the target is the villager's tile times
`TILE_SIZE`, a top-down position. The world is drawn isometric, and every other camera move goes through the projection
(`boot.ts`, `sim-client.ts` and `minimap-wiring.ts` all call `iso.tileToIso` first).

## Likely fix

`const target = iso.tileCenterToIso(fp.x, fp.y);`, then smooth the camera towards `target.x`, `target.y`. Check it with
the first villager of a Cozy game at 1x and 4x: the villager stays in the middle of the screen, also near the map's edge.
