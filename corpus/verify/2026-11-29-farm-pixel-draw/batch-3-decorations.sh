#!/usr/bin/env bash
# Brief 33, batch 3 of 4: decorations. 52 drawings, about 64 min at brief 13's speeds.
# Written by make-scripts.ts from inventory.ts and subjects.ts: edit those and regenerate, not this file.
#
# Activate the sprite-gen virtualenv first (README.md), then run it from anywhere: bash batch-3-decorations.sh
# A recipe whose pixel-draw/<name>/grid.txt exists is skipped, so a stopped run picks up where it left off.
set -u
cd "$(dirname "$0")" || exit 1
if ! command -v sprite-gen >/dev/null 2>&1; then
  echo "sprite-gen isn't on the PATH: activate its virtualenv first (README.md)." >&2
  exit 1
fi
if [ ! -f edg32.hex ]; then
  echo "edg32.hex is missing from this folder." >&2
  exit 1
fi
trap 'echo; echo "Stopped. Run the script again to pick up where it left off."; exit 130' INT

drawn=0
skipped=0
failed=()
draw() {
  local name=$1
  shift
  local out="pixel-draw/$name"
  if [ -f "$out/grid.txt" ]; then
    skipped=$((skipped + 1))
    echo "skip  $name (already drawn)"
    return
  fi
  if [ -e "$out" ]; then
    local aside
    aside="$out.incomplete-$(date +%Y%m%d-%H%M%S)"
    mv "$out" "$aside"
    echo "moved an unfinished $out aside to $aside"
  fi
  mkdir -p "$(dirname "$out")"
  echo "draw  $name"
  local start=$SECONDS
  "$@"
  local code=$?
  printf '%s\tbatch-3\t%s\t%ss\texit %s\n' "$(date -Iseconds)" "$name" "$((SECONDS - start))" "$code" >>runs.log
  if [ "$code" -eq 0 ] && [ -f "$out/grid.txt" ]; then
    drawn=$((drawn + 1))
  else
    failed+=("$name")
  fi
}

draw decoration/anchor sprite-gen pixel-draw --out-dir pixel-draw/decoration/anchor --size 16 --palette edg32.hex --candidates 2 \
  --subject "A rusted grey-blue iron ship's anchor standing upright on a pier. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/barrel sprite-gen pixel-draw --out-dir pixel-draw/decoration/barrel --size 16 --palette edg32.hex --candidates 2 \
  --subject "A wooden storage barrel with dark iron hoops, standing upright. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/bird-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/bird-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny distant bird in flight seen from below, a dark two-wing silhouette with its wings raised; keep it inside columns 4 to 8 and rows 6 to 7 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/bird-a: decoration/bird-b
draw decoration/blackjack-table sprite-gen pixel-draw --out-dir pixel-draw/decoration/blackjack-table --size 32 --palette edg32.hex --candidates 2 \
  --subject "A casino blackjack table seen from above at an angle: a green felt oval with a padded brown rim, cards dealt in a row, short dark legs. The frame is cropped to 32x24 afterwards, so keep the whole drawing within the bottom 24 rows, standing on the bottom row. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/buoy sprite-gen pixel-draw --out-dir pixel-draw/decoration/buoy --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small red and white harbor buoy with a lamp on top, bobbing in blue water. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/bush sprite-gen pixel-draw --out-dir pixel-draw/decoration/bush --size 16 --palette edg32.hex --candidates 2 \
  --subject "A round leafy green bush, lit from the top left, darker green on its lower right. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/cairn sprite-gen pixel-draw --out-dir pixel-draw/decoration/cairn --size 16 --palette edg32.hex --candidates 2 \
  --subject "A cairn: a small heap of stacked grey stones, the largest at the bottom. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/casino sprite-gen pixel-draw --out-dir pixel-draw/decoration/casino --size 48 --palette edg32.hex --candidates 2 \
  --subject "A tall casino tower: a narrow building of many lit gold and pink windows, a striped neon crown on its roof. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/casino-hotel sprite-gen pixel-draw --out-dir pixel-draw/decoration/casino-hotel --size 32 --palette edg32.hex --candidates 2 \
  --subject "A wide casino hotel block: rows of lit gold windows under a pink roof trim, a cyan glass entrance along the bottom. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/cattail sprite-gen pixel-draw --out-dir pixel-draw/decoration/cattail --size 16 --palette edg32.hex --candidates 2 \
  --subject "A clump of cattail reeds at the water's edge: green blades with brown seed heads on tall stems. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/crate sprite-gen pixel-draw --out-dir pixel-draw/decoration/crate --size 16 --palette edg32.hex --candidates 2 \
  --subject "A square wooden shipping crate with a diagonal brace across its front. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/crowd-stand sprite-gen pixel-draw --out-dir pixel-draw/decoration/crowd-stand --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small grandstand: three tiers of grey benches packed with tiny colourful spectators, framed in dark wood. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/dice-table sprite-gen pixel-draw --out-dir pixel-draw/decoration/dice-table --size 32 --palette edg32.hex --candidates 2 \
  --subject "A casino craps table seen from above at an angle: green felt inside a padded brown rail, two white dice on it, short dark legs. The frame is cropped to 32x24 afterwards, so keep the whole drawing within the bottom 24 rows, standing on the bottom row. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/duck-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/duck-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A white duck swimming, side view facing left, an orange bill, small blue ripples under it. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/duck-a: decoration/duck-b
draw decoration/fence-art sprite-gen pixel-draw --out-dir pixel-draw/decoration/fence-art --size 16 --palette edg32.hex --candidates 2 \
  --subject "A short decorative wooden fence section, two rails on brown posts, a small flower on top of each post. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/fern sprite-gen pixel-draw --out-dir pixel-draw/decoration/fern --size 16 --palette edg32.hex --candidates 2 \
  --subject "A spray of green forest fern fronds fanning out from the ground. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/fish-basket sprite-gen pixel-draw --out-dir pixel-draw/decoration/fish-basket --size 16 --palette edg32.hex --candidates 2 \
  --subject "A woven wicker fishing creel with a grey lid, standing on the ground. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/fish-blue-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/fish-blue-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small bright blue reef fish swimming, side view facing left, a yellow tail, seen in clear water. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/fish-blue-a: decoration/fish-blue-b
draw decoration/fish-clown-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/fish-clown-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small orange clownfish swimming, side view facing left, white and dark stripes across its body. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/fish-clown-a: decoration/fish-clown-b
draw decoration/fish-green-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/fish-green-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small green reef fish swimming, side view facing left, an orange tail and a dark eye. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/fish-green-a: decoration/fish-green-b
draw decoration/fish-yellow-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/fish-yellow-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small yellow tang swimming, side view facing left, a pale fin and a dark eye. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/fish-yellow-a: decoration/fish-yellow-b
draw decoration/flour-bag sprite-gen pixel-draw --out-dir pixel-draw/decoration/flour-bag --size 16 --palette edg32.hex --candidates 2 \
  --subject "A stout cream cloth bag of milled flour, tied at the top, an orange mill stamp on its front. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/flower-bed sprite-gen pixel-draw --out-dir pixel-draw/decoration/flower-bed --size 16 --palette edg32.hex --candidates 2 \
  --subject "A raised wooden planter box full of small red, yellow and purple flowers in green leaves. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/grain-sack sprite-gen pixel-draw --out-dir pixel-draw/decoration/grain-sack --size 16 --palette edg32.hex --candidates 2 \
  --subject "A plump tan burlap sack of grain, slumped, tied at the neck. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/hay-bale sprite-gen pixel-draw --out-dir pixel-draw/decoration/hay-bale --size 16 --palette edg32.hex --candidates 2 \
  --subject "A square golden hay bale with darker straw lines, a binding cord around it. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/jelly-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/jelly-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small pink-purple jellyfish seen from the side, a round bell over trailing tentacles, swelled open. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/jelly-a: decoration/jelly-b
draw decoration/kelp-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/kelp-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tall strand of green kelp rising from the seabed, its fronds leaning to the right. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/kelp-a: decoration/kelp-b
draw decoration/lamp-post sprite-gen pixel-draw --out-dir pixel-draw/decoration/lamp-post --size 16 --palette edg32.hex --candidates 2 \
  --subject "A thin grey iron village lamp post with a glowing yellow lantern on top. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/leaf-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/leaf-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A single tiny green leaf drifting in the air, two or three pixels; keep it inside columns 5 to 6 and rows 6 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/leaf-autumn sprite-gen pixel-draw --out-dir pixel-draw/decoration/leaf-autumn --size 16 --palette edg32.hex --candidates 2 \
  --subject "A single tiny orange autumn leaf drifting in the air, two or three pixels; keep it inside columns 5 to 6 and rows 6 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/log-stack sprite-gen pixel-draw --out-dir pixel-draw/decoration/log-stack --size 16 --palette edg32.hex --candidates 2 \
  --subject "A stack of cut logs, round end-grain faces toward the viewer, three below and two on top. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/mushroom-cluster sprite-gen pixel-draw --out-dir pixel-draw/decoration/mushroom-cluster --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ring of small red-capped toadstools with white spots on pale stems. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/ore-cart sprite-gen pixel-draw --out-dir pixel-draw/decoration/ore-cart --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small mine cart on rails, heaped with grey raw stone, dark iron wheels. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/potted-plant sprite-gen pixel-draw --out-dir pixel-draw/decoration/potted-plant --size 16 --palette edg32.hex --candidates 2 \
  --subject "A leafy green plant in a terracotta pot. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/ring-post sprite-gen pixel-draw --out-dir pixel-draw/decoration/ring-post --size 32 --palette edg32.hex --candidates 2 \
  --subject "A boxing ring's corner post: a tall wooden pole with a red padded ball on top on a grey base. The frame is cropped to 16x32 afterwards, so keep the whole drawing within a band 16 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/ring-ropes sprite-gen pixel-draw --out-dir pixel-draw/decoration/ring-ropes --size 32 --palette edg32.hex --candidates 2 \
  --subject "A boxing ring's side: three cream ropes strung between two red padded corner posts. The frame is cropped to 32x16 afterwards, so keep the whole drawing within the bottom 16 rows, standing on the bottom row. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/roulette sprite-gen pixel-draw --out-dir pixel-draw/decoration/roulette --size 32 --palette edg32.hex --candidates 2 \
  --subject "A casino roulette table seen from above at an angle: a round wooden wheel with a red and dark ring around a gold centre, on green felt. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/rubble sprite-gen pixel-draw --out-dir pixel-draw/decoration/rubble --size 16 --palette edg32.hex --candidates 2 \
  --subject "A loose low pile of broken grey quarry stone. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/scarecrow sprite-gen pixel-draw --out-dir pixel-draw/decoration/scarecrow --size 16 --palette edg32.hex --candidates 2 \
  --subject "A scarecrow on a wooden post: a straw hat, a red shirt with straw at the cuffs, arms out. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/seabed-anemone sprite-gen pixel-draw --out-dir pixel-draw/decoration/seabed-anemone --size 16 --palette edg32.hex --candidates 2 \
  --subject "A pink sea anemone on the seabed, its tentacles spread in a cup. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/seabed-crab sprite-gen pixel-draw --out-dir pixel-draw/decoration/seabed-crab --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small red crab on the seabed seen from above, claws raised, legs out to the sides. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/seabed-sand-dollar sprite-gen pixel-draw --out-dir pixel-draw/decoration/seabed-sand-dollar --size 16 --palette edg32.hex --candidates 2 \
  --subject "A pale sand dollar lying on the seabed, a five-petal pattern on its face. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/seabed-starfish sprite-gen pixel-draw --out-dir pixel-draw/decoration/seabed-starfish --size 16 --palette edg32.hex --candidates 2 \
  --subject "An orange starfish lying on the seabed, five arms spread. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/shell-game sprite-gen pixel-draw --out-dir pixel-draw/decoration/shell-game --size 32 --palette edg32.hex --candidates 2 \
  --subject "A street shell game: three upturned grey cups on a long wooden table with dark legs, seen from the front. The frame is cropped to 32x24 afterwards, so keep the whole drawing within the bottom 24 rows, standing on the bottom row. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/signpost sprite-gen pixel-draw --out-dir pixel-draw/decoration/signpost --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small wooden village signpost: a blank board on a single brown post. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/slot-machine sprite-gen pixel-draw --out-dir pixel-draw/decoration/slot-machine --size 32 --palette edg32.hex --candidates 2 \
  --subject "A casino slot machine: a tall grey-blue cabinet with a lit window of reels, a gold coin tray and a side lever. The frame is cropped to 16x32 afterwards, so keep the whole drawing within a band 16 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/stone-lantern sprite-gen pixel-draw --out-dir pixel-draw/decoration/stone-lantern --size 16 --palette edg32.hex --candidates 2 \
  --subject "A carved grey stone shrine lantern with a small lit flame inside its cap. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/torii sprite-gen pixel-draw --out-dir pixel-draw/decoration/torii --size 16 --palette edg32.hex --candidates 2 \
  --subject "A weathered red torii shrine gate: two posts and two crossbeams, the top one curved. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/turtle-a sprite-gen pixel-draw --out-dir pixel-draw/decoration/turtle-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A green sea turtle swimming, seen from above, its flippers stretched forward. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from decoration/turtle-a: decoration/turtle-b
draw decoration/volcano sprite-gen pixel-draw --out-dir pixel-draw/decoration/volcano --size 32 --palette edg32.hex --candidates 2 \
  --subject "A small volcano: a brown cone with red-orange streaks down its slopes and glowing lava in its crater. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/whale sprite-gen pixel-draw --out-dir pixel-draw/decoration/whale --size 32 --palette edg32.hex --candidates 2 \
  --subject "A dark blue whale surfacing, side view facing left, a long low body and a tail fluke on the right. The frame is cropped to 32x16 afterwards, so keep the whole drawing within the bottom 16 rows, standing on the bottom row. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw decoration/windmill sprite-gen pixel-draw --out-dir pixel-draw/decoration/windmill --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small windmill: four cream sails crossed in an X over a short brown tower with a dark door. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."

echo
echo "Batch 3 (decorations): $drawn drawn, $skipped skipped, ${#failed[@]} failed."
if [ ${#failed[@]} -gt 0 ]; then
  printf '  failed: %s\n' "${failed[@]}"
  echo "Run the script again to retry them."
  exit 1
fi
