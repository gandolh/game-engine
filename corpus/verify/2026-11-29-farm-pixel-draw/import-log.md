# Import log

One line per recipe in scope: imported as drawn, touched up (what changed), or kept (why). Brief 33's rules: the house
craft rules from [asset-pipeline.md](../../wiki/asset-pipeline.md) ("Art direction") still hold, a drawing that breaks
them is touched up, and a drawing that can't be saved without redrawing it keeps today's recipe.

Each drawing was imported from its run folder's `grid.txt` (the vision pick) with, from the repo root:

```bash
V=corpus/verify/2026-11-29-farm-pixel-draw
npm run recipe:import -- farm $V/pixel-draw/<name>/grid.txt --frame <name> --width <w> --height <h> \
  --out games/farm/atlas-recipes/src/assets/<name>.ts
```

A touched-up recipe says so in a comment under the importer's first line. **Pick** is the candidate `pixel-draw`
chose by vision (`report.json`, `chosen`); **Run** is the time in `runs.log`.

## Batch 1: crops (2026-11-29)

The owner ran `batch-1-crops.sh` on 2026-11-29: 24 drawings, 0 failed, 780 s in all (33 s a drawing on average,
against the 44 s brief 13 measured). All 24 imported at 16x16, no crop needed. 20 as drawn, 4 touched up, none kept.

| # | Recipe | Pick | Run | Result |
|---:|---|---|---:|---|
| 1 | `crop/carrot/growing` | c1 | 29 s | imported |
| 2 | `crop/carrot/mature` | c1 | 44 s | **touched up**: the brown soil drawn round the root (rows 6-10) made the carrot read as a round orange in dirt; taken off, so the root tapers to a point, with a brown outline on the lit left and a dark one on the right (selective outline), and the tip closed on row 11. The orange ramp is as drawn. This frame is also the carrot's hotbar icon, so it has to read as a carrot. |
| 3 | `crop/carrot/seed` | c1 | 21 s | imported |
| 4 | `crop/corn/growing` | c2 | 36 s | imported |
| 5 | `crop/corn/mature` | c2 | 36 s | imported |
| 6 | `crop/corn/seed` | c2 | 18 s | imported |
| 7 | `crop/grape/growing` | c1 | 41 s | imported |
| 8 | `crop/grape/mature` | c1 | 52 s | imported |
| 9 | `crop/grape/seed` | c2 | 21 s | imported |
| 10 | `crop/pumpkin/growing` | c1 | 61 s | **touched up**: one stray leaf pixel (column 8, row 9) touching the vine only at a corner taken off: clusters over speckle. |
| 11 | `crop/pumpkin/mature` | c2 | 39 s | **touched up**: the outline ran straight down both sides, so the pumpkin read as a box or a lantern; the four corner pixels of rows 6 and 10 taken off, so it reads round. The ribs and their shading are as drawn. Both candidates were boxy. |
| 12 | `crop/pumpkin/seed` | c2 | 16 s | imported |
| 13 | `crop/radish/growing` | c2 | 33 s | **touched up**: the root top sat in a box of dark soil corners and a soil row, which read as a flower pot; the corners and the soil row taken off, the bulb outlined brown on its lit left and dark on its right and bottom. Both candidates drew the pot. |
| 14 | `crop/radish/mature` | c1 | 43 s | imported |
| 15 | `crop/radish/seed` | c2 | 22 s | imported |
| 16 | `crop/tomato/growing` | c2 | 28 s | imported |
| 17 | `crop/tomato/mature` | c1 | 56 s | imported |
| 18 | `crop/tomato/seed` | c2 | 18 s | imported |
| 19 | `crop/wheat/growing` | c2 | 23 s | imported |
| 20 | `crop/wheat/mature` | c2 | 27 s | imported |
| 21 | `crop/wheat/seed` | c2 | 20 s | imported |
| 22 | `crop/winter-squash/growing` | c1 | 47 s | imported |
| 23 | `crop/winter-squash/mature` | c2 | 31 s | imported |
| 24 | `crop/winter-squash/seed` | c1 | 18 s | imported |

**Calls left as drawn**, for the owner's look:

- **Outlines.** Most ripe crops (grape, radish, tomato, squash) carry a full dark-brown outline (`M` or `D`), not one
  that lightens on the lit side. They are dark brown, not black, and keep the crop readable on the dirt plot, so they
  were left. Today's recipes have no outlines at all, so the crops now read heavier than the other 16 px art until
  batches 2 to 4 are in.
- **Seeds.** The eight seeds are a two-pixel sprout on a three-pixel mound, as today; the mound is `d d D` in some and
  `d D M` in others. Both light from the left, so they were left.
- **No soil under growing stages.** Today's growing and ripe stages stand on a `d k d` soil mark; the drawings mostly
  don't. The crop is drawn on a dirt plot tile, so nothing is lost.
- **Boxes.** Every drawing fills exactly the box its subject gave (today's opaque box), so the stages still grow
  from one spot. The one change is the ripe carrot's closed tip, one row lower (row 11). The stages' floors and
  heights still differ, as today, which the allowlist's `crop/<crop>/*` entries cover.

**Checks after batch 1**, run after the last touch-up: brief 11's recipe checks
(`tools/atlas-builder/src/recipe-checks.test.ts`) and the palette guard (`engine/core/src/render/palette.test.ts`)
pass with no allowlist change; `npm run atlas` rebuilt the `crops` sheet and the page, the other sheets cached.

**Renders.** `sheets/after-1-crops.png` (every crop at 4x) and `sheets/compare-1-crops.png` (before on the left,
after on the right). The world render after batch 1 was taken (`npm run preview`, then `sheet.ts world after-1`) and
matched `sheets/before-world.png` pixel for pixel: the preview boots the sim and draws it without running a tick, so
no crop is planted in it. It was not kept; the sheets carry the crops' comparison.

## Batch 2: tools, fish and indicators (2026-11-30)

The owner ran `batch-2-items.sh` on 2026-11-30: 26 drawings, 0 failed, 1463 s in all (56 s a drawing on average; the
six tools took 59 to 137 s each). The owner's verdict on batch 1 ("lgtm", 2026-11-29: no crop redone, outlines kept)
left batch 2's subjects as written. All 26 imported at 16x16, no crop needed: 24 as drawn, 2 touched up, and the two
health bar frames kept before any run.

| # | Recipe | Pick | Run | Result |
|---:|---|---|---:|---|
| 25 | `fish/bass` | c1 | 63 s | imported |
| 26 | `fish/minnow` | c2 | 91 s | imported |
| 27 | `fish/salmon` | c1 | 88 s | imported |
| 28 | `indicator/follow` | c2 | 26 s | imported |
| 29 | `indicator/hpbar-bg` | | | kept before any run: a flat fill the health bar stretches to 14x3 px (`snapshot-sprites.ts`), so a drawing would be squashed away |
| 30 | `indicator/hpbar-fill` | | | kept before any run: a flat fill the health bar stretches to its health fraction of 14x3 px (`snapshot-sprites.ts`), so a drawing would be squashed away |
| 31 | `indicator/intention-bid` | c2 | 39 s | imported |
| 32 | `indicator/intention-buy` | c1 | 37 s | imported |
| 33 | `indicator/intention-chop` | c1 | 33 s | imported |
| 34 | `indicator/intention-fish` | c2 | 44 s | imported |
| 35 | `indicator/intention-harvest` | c1 | 29 s | imported |
| 36 | `indicator/intention-hostile` | c2 | 47 s | imported |
| 37 | `indicator/intention-idle` | c1 | 36 s | imported |
| 38 | `indicator/intention-meet` | c1 | 30 s | imported |
| 39 | `indicator/intention-mine` | c1 | 36 s | imported |
| 40 | `indicator/intention-plant` | c1 | 41 s | imported |
| 41 | `indicator/intention-sell` | c1 | 28 s | imported |
| 42 | `indicator/intention-sleep` | c2 | 25 s | imported |
| 43 | `indicator/intention-travel` | c2 | 39 s | **touched up**: the arrow's head stuck out one pixel above and below the shaft, one column from its tip, so it read as a plus; redrawn inside the bubble as a five-row triangle head (column 6) on a two-pixel shaft. The bubble is as drawn. |
| 44 | `indicator/intention-water` | c1 | 34 s | imported |
| 45 | `indicator/intention-work` | c1 | 64 s | imported |
| 46 | `indicator/meet` | c1 | 33 s | imported |
| 47 | `tool/axe` | c2 | 59 s | imported |
| 48 | `tool/can` | c1 | 134 s | imported |
| 49 | `tool/can-held` | c2 | 80 s | imported |
| 50 | `tool/fishing-rod` | c2 | 87 s | imported |
| 51 | `tool/hoe` | c1 | 103 s | **touched up**: the blade was a solid 4x6 block of steel beside the handle, so the hoe read as a second axe in the hotbar; thinned to a two-pixel blade hanging from the head (lit `s` on the left, `S` on the right, the bright `qq` cutting edge kept), so the head is a hoe's L. The handle and the top of the head are as drawn. |
| 52 | `tool/pickaxe` | c1 | 137 s | imported |

**Calls left as drawn**, for the owner's look:

- **Bubbles.** Every speech bubble keeps today's box (columns 3 to 10, rows 1 to 10). The drawings run the bubble's
  left edge down into the tail, so it reads as a pennant more than today's round bubble with a hooked tail, and three
  tails (idle, meet, travel) end a row or two higher. All are lit from the top left with a white corner, so they were
  left. The hostile bubble is red, as its subject asks.
- **Size.** The fish and tools now fill most of the 16 px frame, where today's left a margin. The minnow is as big as
  the bass. They are hotbar and inventory icons, where filling the slot reads better. The held tool is drawn on the
  player at 0.6 scale from the frame's centre (`render-loop.ts`, unchanged), so tools in hand look a little bigger
  than before.
- **Outlines.** Fish and tools carry a dark navy outline (`N`) and the bubbles a dark brown one (`M`), matching the
  crops' full outlines from batch 1.

**Checks after batch 2**, run after the last touch-up: brief 11's recipe checks and the palette guard pass after one
allowlist change: `fish/*` `height` was removed, since the three fish no longer trip the height rule and the entry no longer
covered a finding (the test fails on stale entries). `fish/*` `floor-row` stays. `npm run atlas` rebuilt one sheet,
the other five cached.

**Renders.** `sheets/after-2-items.png` and `sheets/compare-2-items.png` (before on the left, after on the right). The
world render after batch 2 matched `sheets/before-world.png` pixel for pixel and was not kept.

## Batch 3: decorations (2026-11-30)

The owner ran `batch-3-decorations.sh` on 2026-11-30 in two sittings. The first stopped at the plan's 5-hour limit:
`fish-yellow-a` drew both candidates and failed at the vision pick, `flour-bag`, `flower-bed` and `grain-sack` failed in
2-3 s each (HTTP 429), and the owner stopped the run during `hay-bale`. The rerun after the reset skipped the 20 finished
drawings, moved the five unfinished folders aside (deleted at import) and drew the other 32. `runs.log` keeps the four
failed lines. The 52 drawings that landed took 5210 s in all (100 s a drawing on average, against the 64 min the script
estimated; `roulette` took 442 s, `mushroom-cluster` 317 s).

All 52 imported. Eight frames that aren't square were drawn at their larger side and cropped on import with no
drawing cut. 51 as drawn, 1 touched up, and the 9 later frames of the a/b clips derived by hand, none kept.

| # | Recipe | Pick | Run | Result |
|---:|---|---|---:|---|
| 53 | `decoration/anchor` | c1 | 99 s | imported |
| 54 | `decoration/barrel` | c2 | 51 s | imported |
| 55 | `decoration/bird-a` | c2 | 13 s | imported |
| 56 | `decoration/bird-b` | | | **derived** from `decoration/bird-a`: the wings lowered under the body, which stays on row 7 |
| 57 | `decoration/blackjack-table` | c1 | 198 s | imported, cropped to 32x24 |
| 58 | `decoration/buoy` | c2 | 54 s | imported |
| 59 | `decoration/bush` | c1 | 67 s | imported |
| 60 | `decoration/cairn` | c1 | 67 s | imported |
| 61 | `decoration/casino` | c2 | 168 s | **touched up**, cropped to 32x48: the drawing used EDG32's `#ff0044` (spire tip, crown stripes, lower band), which Farm's swatch table has no key for, so the importer refused it; mapped to Farm's red `R` (`#e43b44`), its nearest swatch. The shapes are as drawn. |
| 62 | `decoration/casino-hotel` | c2 | 111 s | imported |
| 63 | `decoration/cattail` | c1 | 106 s | imported |
| 64 | `decoration/crate` | c1 | 67 s | imported |
| 65 | `decoration/crowd-stand` | c1 | 73 s | imported |
| 66 | `decoration/dice-table` | c2 | 112 s | imported, cropped to 32x24 |
| 67 | `decoration/duck-a` | c1 | 67 s | imported |
| 68 | `decoration/duck-b` | | | **derived** from `decoration/duck-a`: the ripples under the duck shifted (the left pair out to the edge, the long one two pixels right), the duck as drawn |
| 69 | `decoration/fence-art` | c1 | 92 s | imported |
| 70 | `decoration/fern` | c1 | 85 s | imported |
| 71 | `decoration/fish-basket` | c2 | 56 s | imported |
| 72 | `decoration/fish-blue-a` | c1 | 71 s | imported |
| 73 | `decoration/fish-blue-b` | | | **derived** from `decoration/fish-blue-a`: the tail (columns 12-15) one row higher, so the pair flicks it |
| 74 | `decoration/fish-clown-a` | c2 | 111 s | imported |
| 75 | `decoration/fish-clown-b` | | | **derived** from `decoration/fish-clown-a`: the tail (columns 12-15) one row higher |
| 76 | `decoration/fish-green-a` | c2 | 88 s | imported |
| 77 | `decoration/fish-green-b` | | | **derived** from `decoration/fish-green-a`: the tail (columns 12-15) one row higher |
| 78 | `decoration/fish-yellow-a` | c2 | 65 s | imported |
| 79 | `decoration/fish-yellow-b` | | | **derived** from `decoration/fish-yellow-a`: the tail (columns 13-15) one row higher |
| 80 | `decoration/flour-bag` | c2 | 53 s | imported |
| 81 | `decoration/flower-bed` | c2 | 72 s | imported |
| 82 | `decoration/grain-sack` | c1 | 52 s | imported |
| 83 | `decoration/hay-bale` | c1 | 51 s | imported |
| 84 | `decoration/jelly-a` | c2 | 37 s | imported |
| 85 | `decoration/jelly-b` | | | **derived** from `decoration/jelly-a`: the bell squeezed from 14 to 10 pixels wide, its tentacles drawn in under it |
| 86 | `decoration/kelp-a` | c1 | 95 s | imported |
| 87 | `decoration/kelp-b` | | | **derived** from `decoration/kelp-a`: the strand sheared to lean left, the top three pixels over, the base as drawn |
| 88 | `decoration/lamp-post` | c2 | 47 s | imported |
| 89 | `decoration/leaf-a` | c2 | 18 s | imported |
| 90 | `decoration/leaf-autumn` | c2 | 15 s | imported |
| 91 | `decoration/log-stack` | c2 | 143 s | imported |
| 92 | `decoration/mushroom-cluster` | c2 | 317 s | imported |
| 93 | `decoration/ore-cart` | c1 | 67 s | imported |
| 94 | `decoration/potted-plant` | c1 | 56 s | imported |
| 95 | `decoration/ring-post` | c1 | 49 s | imported, cropped to 16x32 |
| 96 | `decoration/ring-ropes` | c1 | 51 s | imported, cropped to 32x16 |
| 97 | `decoration/roulette` | c2 | 442 s | imported |
| 98 | `decoration/rubble` | c2 | 45 s | imported |
| 99 | `decoration/scarecrow` | c2 | 92 s | imported |
| 100 | `decoration/seabed-anemone` | c2 | 109 s | imported |
| 101 | `decoration/seabed-crab` | c2 | 121 s | imported |
| 102 | `decoration/seabed-sand-dollar` | c2 | 65 s | imported |
| 103 | `decoration/seabed-starfish` | c2 | 185 s | imported |
| 104 | `decoration/shell-game` | c1 | 265 s | imported, cropped to 32x24 |
| 105 | `decoration/signpost` | c2 | 45 s | imported |
| 106 | `decoration/slot-machine` | c1 | 96 s | imported, cropped to 16x32 |
| 107 | `decoration/stone-lantern` | c1 | 65 s | imported |
| 108 | `decoration/torii` | c2 | 71 s | imported |
| 109 | `decoration/turtle-a` | c1 | 84 s | imported |
| 110 | `decoration/turtle-b` | | | **derived** from `decoration/turtle-a`: the four flippers swept back along the shell, the shell and head as drawn |
| 111 | `decoration/volcano` | c1 | 247 s | imported |
| 112 | `decoration/whale` | c1 | 86 s | imported, cropped to 32x16 |
| 113 | `decoration/windmill` | c1 | 248 s | imported |

**The derived frames.** Each keeps its first frame's box, outline and ramp, and changes only what its subject says
moves, as today's a/b pairs did: the client swaps the pair by name on a timer (`water-decor.ts`, `fish-decor.ts`), so a
frame that moved the whole sprite would jitter it.

**Calls left as drawn**, for the owner's look:

- **Size.** The fish, the jellyfish, the turtle and the kelp now fill most of the 16 px frame; today's were small (the
  blue fish was 12x7). They swim at the frame's size in the sea, so the reef reads busier and each fish is easier to
  see. Same call as batch 2's fish and tools.
- **The turtle** is a brown shell with green flippers and head: the subject asked for a green sea turtle, and both
  candidates drew the shell brown. It reads as a turtle from above, so it was left.
- **The crowd stand** reads close to a bookshelf: three grey tiers with a row of coloured bodies and tan heads on
  each. Telling them apart as people would mean redrawing the spectators, past a touch-up.
- **Water drawn in.** The buoy, the duck and the cattails carry a strip of water under them, as their subjects asked;
  they are placed on or beside water.
- **Outlines.** Most decorations carry a dark outline, matching batches 1 and 2.

**Checks after batch 3**, run after the last touch-up: brief 11's recipe checks and the palette guard pass after one
allowlist change: `decoration/duck-b` `lone-pixel` was removed, since the derived ripple has no lone pixel and the
entry no longer covered a finding. `decoration/*` `floor-row` and `height` stay. `npm run atlas` rebuilt one sheet,
the other five cached.

**Renders.** `sheets/after-3-decorations.png` and `sheets/compare-3-decorations.png` (before on the left, after on the
right). The world render after batch 3 matched `sheets/before-world.png` pixel for pixel (none of these
decorations is placed in it), so it was not kept.
