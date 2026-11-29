# Inventory: the 190 recipes in scope

Written by [make-scripts.ts](make-scripts.ts) from [inventory.ts](inventory.ts) and [subjects.ts](subjects.ts). The
numbers are the ones under each drawing on the sheets in `sheets/`.

| Batch | What | Script | Recipes | Drawn | Derived | Kept | Run time |
|---|---|---|---:|---:|---:|---:|---:|
| 1 | Crops | [batch-1-crops.sh](batch-1-crops.sh) | 24 | 24 | 0 | 0 | 18 min |
| 2 | Tools, fish and indicators | [batch-2-items.sh](batch-2-items.sh) | 28 | 26 | 0 | 2 | 19 min |
| 3 | Decorations | [batch-3-decorations.sh](batch-3-decorations.sh) | 61 | 52 | 9 | 0 | 64 min |
| 4 | Structures | [batch-4-structures.sh](batch-4-structures.sh) | 77 | 61 | 11 | 5 | 95 min |
| | All | | 190 | 163 | 20 | 7 | 196 min |

- **Drawn:** a `sprite-gen pixel-draw` line in the batch script. Run times use brief 13's measured runs, 44 s for a
  16 px icon and 168 s for a 32 px sprite, and about 380 s for 48 px, scaled by area from those two.
- **Derived:** a clip's later frame. The builder draws it from the clip's imported first frame (brief 33, step 3).
- **Kept:** today's recipe stays, for the reason given. `pixel-draw` draws square frames of 8 to 48 px.
- **Size:** `--size` is 16, or the recipe's larger side. A frame that isn't square is drawn square and cropped on
  import, so its subject says where to keep the drawing.
- **Subject:** as written in `subjects.ts`. The script adds the crop note, the box (`{box}`, for frames laid over
  another sprite or over a farmer's head) and the house craft rules: "Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."

| # | Recipe | Size | Batch | Clip | Draw | Subject |
|---:|---|---|---:|---|---|---|
| 1 | `crop/carrot/growing` | 16x16 | 1 |  | `--size 16` `--kind icon` | A young carrot plant: a short orange root top showing above the soil under a small spray of green leaves; in today's box. |
| 2 | `crop/carrot/mature` | 16x16 | 1 |  | `--size 16` `--kind icon` | A ripe carrot pulled half out of the ground: a fat orange root with a lighter glint, shaded on its right side, under a leafy green top; in today's box. |
| 3 | `crop/carrot/seed` | 16x16 | 1 |  | `--size 16` `--kind icon` | A just-planted carrot seed: a two-pixel green sprout on a small brown soil mound; in today's box. |
| 4 | `crop/corn/growing` | 16x16 | 1 |  | `--size 16` `--kind icon` | A young corn stalk: a thin upright green stalk with two small pale yellow kernel buds; in today's box. |
| 5 | `crop/corn/mature` | 16x16 | 1 |  | `--size 16` `--kind icon` | A ripe ear of corn on its stalk: a plump golden-yellow cob with a bright glint and a shaded side, green husk leaves at its base; in today's box. |
| 6 | `crop/corn/seed` | 16x16 | 1 |  | `--size 16` `--kind icon` | A just-planted corn seed: a two-pixel green sprout on a small brown soil mound; in today's box. |
| 7 | `crop/grape/growing` | 16x16 | 1 |  | `--size 16` `--kind icon` | A young grape vine: a short green vine with a few leaves and a small cluster of pale purple buds; in today's box. |
| 8 | `crop/grape/mature` | 16x16 | 1 |  | `--size 16` `--kind icon` | A ripe bunch of purple grapes hanging from a green vine with broad leaves, each grape catching a pink glint on its upper left; in today's box. |
| 9 | `crop/grape/seed` | 16x16 | 1 |  | `--size 16` `--kind icon` | A just-planted grape seed: a two-pixel green sprout on a small brown soil mound; in today's box. |
| 10 | `crop/pumpkin/growing` | 16x16 | 1 |  | `--size 16` `--kind icon` | A young pumpkin vine: a forked green vine with small round leaves, no fruit yet; in today's box. |
| 11 | `crop/pumpkin/mature` | 16x16 | 1 |  | `--size 16` `--kind icon` | A ripe ribbed orange pumpkin with a short brown stem and a curl of green leaf, its ribs shaded deep red on the right; in today's box. |
| 12 | `crop/pumpkin/seed` | 16x16 | 1 |  | `--size 16` `--kind icon` | A just-planted pumpkin seed: a two-pixel green sprout on a small brown soil mound; in today's box. |
| 13 | `crop/radish/growing` | 16x16 | 1 |  | `--size 16` `--kind icon` | A young radish: a small red-brown root top just above the soil under a tuft of dark green leaves; in today's box. |
| 14 | `crop/radish/mature` | 16x16 | 1 |  | `--size 16` `--kind icon` | A ripe purple-pink radish bulb with a white-pink glint and a thin tail, under a bushy dark green leaf top; in today's box. |
| 15 | `crop/radish/seed` | 16x16 | 1 |  | `--size 16` `--kind icon` | A just-planted radish seed: a two-pixel green sprout on a small brown soil mound; in today's box. |
| 16 | `crop/tomato/growing` | 16x16 | 1 |  | `--size 16` `--kind icon` | A young tomato plant: a short green stem with a broad dark green leaf crown; in today's box. |
| 17 | `crop/tomato/mature` | 16x16 | 1 |  | `--size 16` `--kind icon` | A ripe red tomato with a green star-shaped calyx on top, a bright highlight on its upper left and deep red shading on its right; in today's box. |
| 18 | `crop/tomato/seed` | 16x16 | 1 |  | `--size 16` `--kind icon` | A just-planted tomato seed: a two-pixel green sprout on a small brown soil mound; in today's box. |
| 19 | `crop/wheat/growing` | 16x16 | 1 |  | `--size 16` `--kind icon` | A young wheat plant: a single thin green stalk with two small leaves; in today's box. |
| 20 | `crop/wheat/mature` | 16x16 | 1 |  | `--size 16` `--kind icon` | A ripe wheat stalk: a tall green stem topped by a heavy golden ear of grain; in today's box. |
| 21 | `crop/wheat/seed` | 16x16 | 1 |  | `--size 16` `--kind icon` | A just-planted wheat seed: a two-pixel green sprout on a small brown soil mound; in today's box. |
| 22 | `crop/winter-squash/growing` | 16x16 | 1 |  | `--size 16` `--kind icon` | A young winter squash vine: a forked green vine with leaves over a small pale tan bud; in today's box. |
| 23 | `crop/winter-squash/mature` | 16x16 | 1 |  | `--size 16` `--kind icon` | A ripe winter squash: a round pale peach-tan gourd with warm brown shading on its right and a short green stem on top; in today's box. |
| 24 | `crop/winter-squash/seed` | 16x16 | 1 |  | `--size 16` `--kind icon` | A just-planted winter squash seed: a two-pixel green sprout on a small brown soil mound; in today's box. |
| 25 | `fish/bass` | 16x16 | 2 |  | `--size 16` `--kind icon` | An inventory icon of a green largemouth bass, side view facing left, a darker back and a dark green tail. |
| 26 | `fish/minnow` | 16x16 | 2 |  | `--size 16` `--kind icon` | An inventory icon of a small silver-blue minnow, side view facing left, a slim body with a pale belly. |
| 27 | `fish/salmon` | 16x16 | 2 |  | `--size 16` `--kind icon` | An inventory icon of a pink salmon, side view facing left, a coral-pink body with an orange fin and tail. |
| 28 | `indicator/follow` | 16x16 | 2 |  | `--size 16` `--kind icon` | A bold yellow arrow pointing straight down with a dark outline, the marker floating over the farmer being followed; in today's box. |
| 29 | `indicator/hpbar-bg` | 16x16 | 2 |  | kept: a flat fill the health bar stretches to 14x3 px (snapshot-sprites.ts), so a drawing would be squashed away | The health bar's background: a flat rust-red fill with a dark border. |
| 30 | `indicator/hpbar-fill` | 16x16 | 2 |  | kept: a flat fill the health bar stretches to its health fraction of 14x3 px (snapshot-sprites.ts), so a drawing would be squashed away | The health bar's fill: a flat bright green fill. |
| 31 | `indicator/intention-bid` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little raised auction paddle; in today's box. |
| 32 | `indicator/intention-buy` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little orange shopping bag; in today's box. |
| 33 | `indicator/intention-chop` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little axe; in today's box. |
| 34 | `indicator/intention-fish` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little blue fish; in today's box. |
| 35 | `indicator/intention-harvest` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little wheat sprig; in today's box. |
| 36 | `indicator/intention-hostile` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny red speech bubble with a dark outline and a tail at its lower left, holding an angry cream face; in today's box. |
| 37 | `indicator/intention-idle` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding three small grey dots; in today's box. |
| 38 | `indicator/intention-meet` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding two small red marks like a greeting; in today's box. |
| 39 | `indicator/intention-mine` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little pickaxe; in today's box. |
| 40 | `indicator/intention-plant` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little green seedling; in today's box. |
| 41 | `indicator/intention-sell` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little gold coin; in today's box. |
| 42 | `indicator/intention-sleep` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey letter Z; in today's box. |
| 43 | `indicator/intention-travel` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey arrow pointing right; in today's box. |
| 44 | `indicator/intention-water` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little blue water drop; in today's box. |
| 45 | `indicator/intention-work` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey hammer head; in today's box. |
| 46 | `indicator/meet` | 16x16 | 2 |  | `--size 16` `--kind icon` | A tiny cream speech bubble with a dark outline and a tail at its lower left, holding an orange exclamation mark; in today's box. |
| 47 | `tool/axe` | 16x16 | 2 |  | `--size 16` `--kind icon` | An inventory icon of a woodcutter's axe: a grey steel head with a bright edge on a brown wooden handle, upright. |
| 48 | `tool/can` | 16x16 | 2 |  | `--size 16` `--kind icon` | An inventory icon of a grey metal watering can tilted mid-pour, its spout to the left with a few blue water drops falling. |
| 49 | `tool/can-held` | 16x16 | 2 |  | `--size 16` `--kind icon` | A grey metal watering can held level, spout to the left, no water, as a farmer carries it. |
| 50 | `tool/fishing-rod` | 16x16 | 2 |  | `--size 16` `--kind icon` | An inventory icon of a long thin brown fishing rod lying diagonally from lower left to upper right, a fine line and a small float at its tip. |
| 51 | `tool/hoe` | 16x16 | 2 |  | `--size 16` `--kind icon` | An inventory icon of a farming hoe: a dark steel blade bent at the top of a long brown wooden handle. |
| 52 | `tool/pickaxe` | 16x16 | 2 |  | `--size 16` `--kind icon` | An inventory icon of a pickaxe: a curved grey steel head across the top of a brown wooden handle. |
| 53 | `decoration/anchor` | 16x16 | 3 |  | `--size 16` | A rusted grey-blue iron ship's anchor standing upright on a pier. |
| 54 | `decoration/barrel` | 16x16 | 3 |  | `--size 16` | A wooden storage barrel with dark iron hoops, standing upright. |
| 55 | `decoration/bird-a` | 16x16 | 3 | first frame | `--size 16` | A tiny distant bird in flight seen from below, a dark two-wing silhouette with its wings raised; in today's box. |
| 56 | `decoration/bird-b` | 16x16 | 3 | later frame | derived from `decoration/bird-a` | The bird's second wing frame: the same tiny dark silhouette with its wings lowered. |
| 57 | `decoration/blackjack-table` | 32x24 | 3 |  | `--size 32` | A casino blackjack table seen from above at an angle: a green felt oval with a padded brown rim, cards dealt in a row, short dark legs. |
| 58 | `decoration/buoy` | 16x16 | 3 |  | `--size 16` | A small red and white harbor buoy with a lamp on top, bobbing in blue water. |
| 59 | `decoration/bush` | 16x16 | 3 |  | `--size 16` | A round leafy green bush, lit from the top left, darker green on its lower right. |
| 60 | `decoration/cairn` | 16x16 | 3 |  | `--size 16` | A cairn: a small heap of stacked grey stones, the largest at the bottom. |
| 61 | `decoration/casino` | 32x48 | 3 |  | `--size 48` | A tall casino tower: a narrow building of many lit gold and pink windows, a striped neon crown on its roof. |
| 62 | `decoration/casino-hotel` | 32x32 | 3 |  | `--size 32` | A wide casino hotel block: rows of lit gold windows under a pink roof trim, a cyan glass entrance along the bottom. |
| 63 | `decoration/cattail` | 16x16 | 3 |  | `--size 16` | A clump of cattail reeds at the water's edge: green blades with brown seed heads on tall stems. |
| 64 | `decoration/crate` | 16x16 | 3 |  | `--size 16` | A square wooden shipping crate with a diagonal brace across its front. |
| 65 | `decoration/crowd-stand` | 16x16 | 3 |  | `--size 16` | A small grandstand: three tiers of grey benches packed with tiny colourful spectators, framed in dark wood. |
| 66 | `decoration/dice-table` | 32x24 | 3 |  | `--size 32` | A casino craps table seen from above at an angle: green felt inside a padded brown rail, two white dice on it, short dark legs. |
| 67 | `decoration/duck-a` | 16x16 | 3 | first frame | `--size 16` | A white duck swimming, side view facing left, an orange bill, small blue ripples under it. |
| 68 | `decoration/duck-b` | 16x16 | 3 | later frame | derived from `decoration/duck-a` | The duck's second paddle frame: the same duck with its ripples shifted. |
| 69 | `decoration/fence-art` | 16x16 | 3 |  | `--size 16` | A short decorative wooden fence section, two rails on brown posts, a small flower on top of each post. |
| 70 | `decoration/fern` | 16x16 | 3 |  | `--size 16` | A spray of green forest fern fronds fanning out from the ground. |
| 71 | `decoration/fish-basket` | 16x16 | 3 |  | `--size 16` | A woven wicker fishing creel with a grey lid, standing on the ground. |
| 72 | `decoration/fish-blue-a` | 16x16 | 3 | first frame | `--size 16` | A small bright blue reef fish swimming, side view facing left, a yellow tail, seen in clear water. |
| 73 | `decoration/fish-blue-b` | 16x16 | 3 | later frame | derived from `decoration/fish-blue-a` | The blue reef fish's second swim frame: the same fish with its tail flicked the other way. |
| 74 | `decoration/fish-clown-a` | 16x16 | 3 | first frame | `--size 16` | A small orange clownfish swimming, side view facing left, white and dark stripes across its body. |
| 75 | `decoration/fish-clown-b` | 16x16 | 3 | later frame | derived from `decoration/fish-clown-a` | The clownfish's second swim frame: the same fish with its tail flicked the other way. |
| 76 | `decoration/fish-green-a` | 16x16 | 3 | first frame | `--size 16` | A small green reef fish swimming, side view facing left, an orange tail and a dark eye. |
| 77 | `decoration/fish-green-b` | 16x16 | 3 | later frame | derived from `decoration/fish-green-a` | The green reef fish's second swim frame: the same fish with its tail flicked the other way. |
| 78 | `decoration/fish-yellow-a` | 16x16 | 3 | first frame | `--size 16` | A small yellow tang swimming, side view facing left, a pale fin and a dark eye. |
| 79 | `decoration/fish-yellow-b` | 16x16 | 3 | later frame | derived from `decoration/fish-yellow-a` | The yellow tang's second swim frame: the same fish with its tail flicked the other way. |
| 80 | `decoration/flour-bag` | 16x16 | 3 |  | `--size 16` | A stout cream cloth bag of milled flour, tied at the top, an orange mill stamp on its front. |
| 81 | `decoration/flower-bed` | 16x16 | 3 |  | `--size 16` | A raised wooden planter box full of small red, yellow and purple flowers in green leaves. |
| 82 | `decoration/grain-sack` | 16x16 | 3 |  | `--size 16` | A plump tan burlap sack of grain, slumped, tied at the neck. |
| 83 | `decoration/hay-bale` | 16x16 | 3 |  | `--size 16` | A square golden hay bale with darker straw lines, a binding cord around it. |
| 84 | `decoration/jelly-a` | 16x16 | 3 | first frame | `--size 16` | A small pink-purple jellyfish seen from the side, a round bell over trailing tentacles, swelled open. |
| 85 | `decoration/jelly-b` | 16x16 | 3 | later frame | derived from `decoration/jelly-a` | The jellyfish's second pulse frame: the same jellyfish with its bell squeezed narrower. |
| 86 | `decoration/kelp-a` | 16x16 | 3 | first frame | `--size 16` | A tall strand of green kelp rising from the seabed, its fronds leaning to the right. |
| 87 | `decoration/kelp-b` | 16x16 | 3 | later frame | derived from `decoration/kelp-a` | The kelp's second sway frame: the same strand with its fronds leaning to the left. |
| 88 | `decoration/lamp-post` | 16x16 | 3 |  | `--size 16` | A thin grey iron village lamp post with a glowing yellow lantern on top. |
| 89 | `decoration/leaf-a` | 16x16 | 3 |  | `--size 16` | A single tiny green leaf drifting in the air, two or three pixels; in today's box. |
| 90 | `decoration/leaf-autumn` | 16x16 | 3 |  | `--size 16` | A single tiny orange autumn leaf drifting in the air, two or three pixels; in today's box. |
| 91 | `decoration/log-stack` | 16x16 | 3 |  | `--size 16` | A stack of cut logs, round end-grain faces toward the viewer, three below and two on top. |
| 92 | `decoration/mushroom-cluster` | 16x16 | 3 |  | `--size 16` | A ring of small red-capped toadstools with white spots on pale stems. |
| 93 | `decoration/ore-cart` | 16x16 | 3 |  | `--size 16` | A small mine cart on rails, heaped with grey raw stone, dark iron wheels. |
| 94 | `decoration/potted-plant` | 16x16 | 3 |  | `--size 16` | A leafy green plant in a terracotta pot. |
| 95 | `decoration/ring-post` | 16x32 | 3 |  | `--size 32` | A boxing ring's corner post: a tall wooden pole with a red padded ball on top on a grey base. |
| 96 | `decoration/ring-ropes` | 32x16 | 3 |  | `--size 32` | A boxing ring's side: three cream ropes strung between two red padded corner posts. |
| 97 | `decoration/roulette` | 32x32 | 3 |  | `--size 32` | A casino roulette table seen from above at an angle: a round wooden wheel with a red and dark ring around a gold centre, on green felt. |
| 98 | `decoration/rubble` | 16x16 | 3 |  | `--size 16` | A loose low pile of broken grey quarry stone. |
| 99 | `decoration/scarecrow` | 16x16 | 3 |  | `--size 16` | A scarecrow on a wooden post: a straw hat, a red shirt with straw at the cuffs, arms out. |
| 100 | `decoration/seabed-anemone` | 16x16 | 3 |  | `--size 16` | A pink sea anemone on the seabed, its tentacles spread in a cup. |
| 101 | `decoration/seabed-crab` | 16x16 | 3 |  | `--size 16` | A small red crab on the seabed seen from above, claws raised, legs out to the sides. |
| 102 | `decoration/seabed-sand-dollar` | 16x16 | 3 |  | `--size 16` | A pale sand dollar lying on the seabed, a five-petal pattern on its face. |
| 103 | `decoration/seabed-starfish` | 16x16 | 3 |  | `--size 16` | An orange starfish lying on the seabed, five arms spread. |
| 104 | `decoration/shell-game` | 32x24 | 3 |  | `--size 32` | A street shell game: three upturned grey cups on a long wooden table with dark legs, seen from the front. |
| 105 | `decoration/signpost` | 16x16 | 3 |  | `--size 16` | A small wooden village signpost: a blank board on a single brown post. |
| 106 | `decoration/slot-machine` | 16x32 | 3 |  | `--size 32` | A casino slot machine: a tall grey-blue cabinet with a lit window of reels, a gold coin tray and a side lever. |
| 107 | `decoration/stone-lantern` | 16x16 | 3 |  | `--size 16` | A carved grey stone shrine lantern with a small lit flame inside its cap. |
| 108 | `decoration/torii` | 16x16 | 3 |  | `--size 16` | A weathered red torii shrine gate: two posts and two crossbeams, the top one curved. |
| 109 | `decoration/turtle-a` | 16x16 | 3 | first frame | `--size 16` | A green sea turtle swimming, seen from above, its flippers stretched forward. |
| 110 | `decoration/turtle-b` | 16x16 | 3 | later frame | derived from `decoration/turtle-a` | The turtle's second swim frame: the same turtle with its flippers swept back. |
| 111 | `decoration/volcano` | 32x32 | 3 |  | `--size 32` | A small volcano: a brown cone with red-orange streaks down its slopes and glowing lava in its crater. |
| 112 | `decoration/whale` | 32x16 | 3 |  | `--size 32` | A dark blue whale surfacing, side view facing left, a long low body and a tail fluke on the right. |
| 113 | `decoration/windmill` | 16x16 | 3 |  | `--size 16` | A small windmill: four cream sails crossed in an X over a short brown tower with a dark door. |
| 114 | `structure/anvil` | 16x16 | 4 |  | `--size 16` | A grey iron blacksmith's anvil on a dark wooden stump. |
| 115 | `structure/auction-podium` | 16x16 | 4 |  | `--size 16` | An auctioneer's podium: a cream lectern with an orange front panel, narrowing to its base. |
| 116 | `structure/big-tree` | 48x64 | 4 |  | kept: 48x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe | A big summer oak: a broad round green canopy over a thick brown trunk, standing on a patch of grass. |
| 117 | `structure/big-tree-autumn` | 48x64 | 4 |  | kept: 48x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe | A big autumn oak: a broad round golden-orange canopy over a thick brown trunk, a few leaves falling. |
| 118 | `structure/big-tree-bare` | 48x64 | 4 |  | kept: 48x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe | A big bare winter oak: spreading leafless brown branches over a thick trunk, snow at its foot. |
| 119 | `structure/big-tree-blossom` | 48x64 | 4 |  | kept: 48x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe | A big spring oak in blossom: a broad round green canopy speckled with pink blossoms over a thick brown trunk. |
| 120 | `structure/blacksmith` | 16x16 | 4 |  | `--size 16` | The blacksmith's shop sign: a grey stone signboard with two glowing red marks, on two dark posts over a stone base. |
| 121 | `structure/boat` | 16x16 | 4 |  | `--size 16` | A small wooden rowboat moored in blue water, seen from above, a seat across its middle. |
| 122 | `structure/bush` | 16x16 | 4 |  | `--size 16` | A round leafy green berry bush with small red berries, lit from the top left. |
| 123 | `structure/bush-autumn` | 16x16 | 4 |  | `--size 16` | A round autumn bush of orange and gold leaves with small red berries. |
| 124 | `structure/bush-bare` | 16x16 | 4 |  | `--size 16` | A bare winter bush: a tangle of leafless brown twigs with a dusting of snow. |
| 125 | `structure/bush-blossom` | 16x16 | 4 |  | `--size 16` | A round green spring bush covered in small pink blossoms. |
| 126 | `structure/campfire` | 16x16 | 4 |  | `--size 16` | A campfire: a small ring of grey stones around crossed brown logs with low flames on top. |
| 127 | `structure/campfire-a` | 16x16 | 4 | first frame | `--size 16` | The campfire's flame, drawn alone over the logs: a small flickering flame, yellow at the core, orange then red at the edges; in today's box. |
| 128 | `structure/campfire-b` | 16x16 | 4 | later frame | derived from `structure/campfire-a` | The campfire flame's second frame: the same flame flickered taller and leaning. |
| 129 | `structure/campfire-c` | 16x16 | 4 | later frame | derived from `structure/campfire-a` | The campfire flame's third frame: the same flame flickered to the other side. |
| 130 | `structure/carpenter` | 16x16 | 4 |  | `--size 16` | The carpenter's shop sign: a light wooden signboard with nail heads, framed in dark wood, on two dark posts. |
| 131 | `structure/carpenter-workshop` | 32x48 | 4 |  | `--size 48` | A carpenter's workshop: a cream plaster house with a green gable roof, round windows and a tall brown door. |
| 132 | `structure/coal-pile` | 16x16 | 4 |  | `--size 16` | A heap of black coal lumps with a few glints on the ground. |
| 133 | `structure/cottage-aggressive` | 32x48 | 4 |  | `--size 48` | A farmer's two-storey wooden cottage with an orange shingle roof, a round attic window, two windows and a lit door. |
| 134 | `structure/cottage-conservative` | 32x48 | 4 |  | `--size 48` | A farmer's two-storey wooden cottage with a blue shingle roof, a round attic window, two windows and a lit door. |
| 135 | `structure/cottage-hoarder` | 32x48 | 4 |  | `--size 48` | A farmer's two-storey wooden cottage with a green shingle roof, a round attic window, two windows and a lit door. |
| 136 | `structure/cottage-opportunist` | 32x48 | 4 |  | `--size 48` | A farmer's two-storey wooden cottage with a purple shingle roof, a round attic window, two windows and a lit door. |
| 137 | `structure/cottage-pip` | 32x48 | 4 |  | `--size 48` | A farmer's two-storey wooden cottage with a red shingle roof, a round attic window, two windows and a lit door. |
| 138 | `structure/fishing-spot` | 16x16 | 4 | first frame | `--size 16` | A fishing spot on open water: three small rings of pale bubbles rising, nothing else; in today's box. |
| 139 | `structure/fishing-spot-b` | 16x16 | 4 | later frame | derived from `structure/fishing-spot` | The fishing spot's second frame: the bubbles risen and spread. |
| 140 | `structure/fishing-spot-c` | 16x16 | 4 | later frame | derived from `structure/fishing-spot` | The fishing spot's third frame: the bubbles popping into glints. |
| 141 | `structure/forge-fire-a` | 16x16 | 4 | first frame | `--size 16` | The forge's fire, drawn alone over the oven's mouth: a low row of flame tongues, yellow at the core, orange at the edges; in today's box. |
| 142 | `structure/forge-fire-b` | 16x16 | 4 | later frame | derived from `structure/forge-fire-a` | The forge fire's second frame: the same flame tongues flickered higher in the middle. |
| 143 | `structure/forge-fire-c` | 16x16 | 4 | later frame | derived from `structure/forge-fire-a` | The forge fire's third frame: the same flame tongues flickered to the side. |
| 144 | `structure/forge-house` | 32x48 | 4 |  | `--size 48` | A blacksmith's forge house: a narrow wooden building with a grey slate roof, a red brick chimney and a sign over the door. |
| 145 | `structure/forge-oven` | 16x16 | 4 |  | `--size 16` | A grey stone forge oven with a wide dark mouth, red-hot rivets above and below, on two stubby legs. |
| 146 | `structure/forge-smoke-a` | 16x16 | 4 | first frame | `--size 16` | A small puff of grey chimney smoke, drawn alone at the top of the frame, with a thin wisp trailing down; in today's box. |
| 147 | `structure/forge-smoke-b` | 16x16 | 4 | later frame | derived from `structure/forge-smoke-a` | The forge smoke's second frame: the same puff risen and widened. |
| 148 | `structure/forge-smoke-c` | 16x16 | 4 | later frame | derived from `structure/forge-smoke-a` | The forge smoke's third frame: the same puff risen further and thinning. |
| 149 | `structure/fountain` | 16x16 | 4 |  | `--size 16` | A small grey stone village fountain with a basin of blue water and a spout on top. |
| 150 | `structure/fruit-tree` | 16x16 | 4 |  | `--size 16` | A small fruit tree: a round green canopy dotted with red and orange fruit over a short brown trunk. |
| 151 | `structure/fruit-tree-autumn` | 16x16 | 4 |  | `--size 16` | A small fruit tree in autumn: a round orange and gold canopy over a short brown trunk. |
| 152 | `structure/fruit-tree-bare` | 16x16 | 4 |  | `--size 16` | A small bare fruit tree in winter: leafless brown branches with a dusting of snow. |
| 153 | `structure/fruit-tree-blossom` | 16x16 | 4 |  | `--size 16` | A small fruit tree in spring blossom: a round green canopy covered in pink and white flowers. |
| 154 | `structure/grindstone` | 16x16 | 4 |  | `--size 16` | A round grey grindstone wheel on a wooden frame with splayed legs. |
| 155 | `structure/heritage-ruin` | 16x16 | 4 |  | `--size 16` | The crumbling remains of an old grey stone watchtower, its top broken off, moss at its foot. |
| 156 | `structure/heritage-statue` | 16x16 | 4 |  | `--size 16` | A worn grey stone statue of a robed figure on a stepped plinth. |
| 157 | `structure/heritage-stones` | 16x16 | 4 |  | `--size 16` | An ancient dolmen: grey standing stones capped by a flat stone, on a patch of grass. |
| 158 | `structure/home` | 32x48 | 4 |  | `--size 48` | A farmhouse: a cream gabled roof with a round attic window over a two-storey brown wooden house with two windows and a door. |
| 159 | `structure/ice-marker` | 16x16 | 4 |  | `--size 16` | A cluster of pale blue ice crystals jutting from the ground, marking a frozen pond. |
| 160 | `structure/ingot-rack` | 16x16 | 4 |  | `--size 16` | A small wooden rack holding grey metal ingots in a row. |
| 161 | `structure/log-pile` | 16x16 | 4 |  | `--size 16` | A pile of cut brown logs, round end-grain faces toward the viewer. |
| 162 | `structure/lumber-rack` | 16x16 | 4 |  | `--size 16` | A wooden lumber rack: tall pale planks leaning against a frame. |
| 163 | `structure/market-wall` | 16x16 | 4 |  | `--size 16` | The market's notice wall: a wooden board framed in dark wood with orange price tags pinned on it, on two posts. |
| 164 | `structure/mill` | 16x16 | 4 |  | `--size 16` | The mill's shop sign: a small wooden board with orange marks under a yellow grain-sack top, on two posts. |
| 165 | `structure/mushroom-marker` | 16x16 | 4 |  | `--size 16` | A big orange mushroom with a pale spot on its cap and a thin green stem, marking a mushroom grove. |
| 166 | `structure/notice-board` | 16x16 | 4 |  | `--size 16` | A village notice board: a cream paper notice pinned to a small wooden board on one post. |
| 167 | `structure/plank-stack` | 16x16 | 4 |  | `--size 16` | A neat stack of sawn wooden planks lying flat, pale tops with dark edges. |
| 168 | `structure/quench-tub` | 16x16 | 4 |  | `--size 16` | A blacksmith's quench tub: a wooden barrel tub full of dark blue water. |
| 169 | `structure/sawhorse` | 16x16 | 4 |  | `--size 16` | A wooden sawhorse: a beam on four splayed legs. |
| 170 | `structure/sawpit` | 16x16 | 4 |  | `--size 16` | A sawpit: a log laid over a dark pit framed in timber, a stack of boards below. |
| 171 | `structure/shavings-pile` | 16x16 | 4 |  | `--size 16` | A low heap of pale wood shavings and sawdust. |
| 172 | `structure/shopkeeper` | 16x16 | 4 |  | `--size 16` | A market stall: a yellow cloth awning over a wooden counter with orange goods on display. |
| 173 | `structure/shrine` | 16x16 | 4 |  | `--size 16` | A small grey stone shrine arch with a candle flame burning inside, grass at its foot. |
| 174 | `structure/stone` | 16x16 | 4 |  | `--size 16` | A grey boulder, lit from the top left, darker blue-grey on its lower right. |
| 175 | `structure/tent` | 16x16 | 4 |  | `--size 16` | A traveller's canvas tent: a cream triangle with an open red flap, pegged on grass. |
| 176 | `structure/tool-rack` | 16x16 | 4 |  | `--size 16` | A wooden wall rack hanging three tools: a hoe, a shovel and a rake. |
| 177 | `structure/tree` | 16x16 | 4 |  | `--size 16` | A summer tree: a round green canopy over a short brown trunk, lit from the top left. |
| 178 | `structure/tree-autumn` | 16x16 | 4 |  | `--size 16` | An autumn tree: a round orange canopy over a short brown trunk. |
| 179 | `structure/tree-bare` | 16x16 | 4 |  | `--size 16` | A bare winter tree: leafless brown branches with snow on their tips. |
| 180 | `structure/tree-blossom` | 16x16 | 4 |  | `--size 16` | A spring tree: a round green canopy with pink blossoms over a short brown trunk. |
| 181 | `structure/waterfall` | 16x16 | 4 |  | `--size 16` | A waterfall: a column of dark blue water falling between mossy grey cliff edges into a pool of white foam. |
| 182 | `structure/waterfall-a` | 16x16 | 4 | first frame | `--size 16` | The waterfall's falling streak, drawn alone over the water: a narrow column of blue water with cyan glints, white foam at its foot; in today's box. |
| 183 | `structure/waterfall-b` | 16x16 | 4 | later frame | derived from `structure/waterfall-a` | The falling streak's second frame: the same column with its glints stepped one row down. |
| 184 | `structure/waterfall-c` | 16x16 | 4 | later frame | derived from `structure/waterfall-a` | The falling streak's third frame: the glints stepped one more row down. |
| 185 | `structure/weather-antenna` | 16x64 | 4 |  | kept: 16x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe | A tall thin grey radio antenna mast with crossbars, on a small grey base. |
| 186 | `structure/weather-beacon-a` | 16x16 | 4 | first frame | `--size 16` | The weather beacon's lamp, drawn alone at the top of the mast: a small glowing yellow and orange light; in today's box. |
| 187 | `structure/weather-beacon-b` | 16x16 | 4 | later frame | derived from `structure/weather-beacon-a` | The beacon's blink frame: the lamp alone, one orange pixel. |
| 188 | `structure/weather-station` | 48x48 | 4 |  | `--size 48` | A weather station: a wide grey-blue building with a slate gabled roof, two lit yellow windows and a brown door. |
| 189 | `structure/well` | 16x16 | 4 |  | `--size 16` | A village well: a grey stone ring with a wooden crossbeam and a hanging bucket. |
| 190 | `structure/workbench` | 16x16 | 4 |  | `--size 16` | A carpenter's workbench: a pale wooden top on two dark legs. |
