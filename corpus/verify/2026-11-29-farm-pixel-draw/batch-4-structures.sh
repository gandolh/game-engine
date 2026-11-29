#!/usr/bin/env bash
# Brief 33, batch 4 of 4: structures. 61 drawings, about 95 min at brief 13's speeds.
# Written by make-scripts.ts from inventory.ts and subjects.ts: edit those and regenerate, not this file.
#
# Activate the sprite-gen virtualenv first (README.md), then run it from anywhere: bash batch-4-structures.sh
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
  printf '%s\tbatch-4\t%s\t%ss\texit %s\n' "$(date -Iseconds)" "$name" "$((SECONDS - start))" "$code" >>runs.log
  if [ "$code" -eq 0 ] && [ -f "$out/grid.txt" ]; then
    drawn=$((drawn + 1))
  else
    failed+=("$name")
  fi
}

draw structure/anvil sprite-gen pixel-draw --out-dir pixel-draw/structure/anvil --size 16 --palette edg32.hex --candidates 2 \
  --subject "A grey iron blacksmith's anvil on a dark wooden stump. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/auction-podium sprite-gen pixel-draw --out-dir pixel-draw/structure/auction-podium --size 16 --palette edg32.hex --candidates 2 \
  --subject "An auctioneer's podium: a cream lectern with an orange front panel, narrowing to its base. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# kept: structure/big-tree, 48x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe
# kept: structure/big-tree-autumn, 48x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe
# kept: structure/big-tree-bare, 48x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe
# kept: structure/big-tree-blossom, 48x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe
draw structure/blacksmith sprite-gen pixel-draw --out-dir pixel-draw/structure/blacksmith --size 16 --palette edg32.hex --candidates 2 \
  --subject "The blacksmith's shop sign: a grey stone signboard with two glowing red marks, on two dark posts over a stone base. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/boat sprite-gen pixel-draw --out-dir pixel-draw/structure/boat --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small wooden rowboat moored in blue water, seen from above, a seat across its middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/bush sprite-gen pixel-draw --out-dir pixel-draw/structure/bush --size 16 --palette edg32.hex --candidates 2 \
  --subject "A round leafy green berry bush with small red berries, lit from the top left. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/bush-autumn sprite-gen pixel-draw --out-dir pixel-draw/structure/bush-autumn --size 16 --palette edg32.hex --candidates 2 \
  --subject "A round autumn bush of orange and gold leaves with small red berries. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/bush-bare sprite-gen pixel-draw --out-dir pixel-draw/structure/bush-bare --size 16 --palette edg32.hex --candidates 2 \
  --subject "A bare winter bush: a tangle of leafless brown twigs with a dusting of snow. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/bush-blossom sprite-gen pixel-draw --out-dir pixel-draw/structure/bush-blossom --size 16 --palette edg32.hex --candidates 2 \
  --subject "A round green spring bush covered in small pink blossoms. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/campfire sprite-gen pixel-draw --out-dir pixel-draw/structure/campfire --size 16 --palette edg32.hex --candidates 2 \
  --subject "A campfire: a small ring of grey stones around crossed brown logs with low flames on top. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/campfire-a sprite-gen pixel-draw --out-dir pixel-draw/structure/campfire-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "The campfire's flame, drawn alone over the logs: a small flickering flame, yellow at the core, orange then red at the edges; keep it inside columns 5 to 9 and rows 4 to 9 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from structure/campfire-a: structure/campfire-b
# derived from structure/campfire-a: structure/campfire-c
draw structure/carpenter sprite-gen pixel-draw --out-dir pixel-draw/structure/carpenter --size 16 --palette edg32.hex --candidates 2 \
  --subject "The carpenter's shop sign: a light wooden signboard with nail heads, framed in dark wood, on two dark posts. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/carpenter-workshop sprite-gen pixel-draw --out-dir pixel-draw/structure/carpenter-workshop --size 48 --palette edg32.hex --candidates 2 \
  --subject "A carpenter's workshop: a cream plaster house with a green gable roof, round windows and a tall brown door. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/coal-pile sprite-gen pixel-draw --out-dir pixel-draw/structure/coal-pile --size 16 --palette edg32.hex --candidates 2 \
  --subject "A heap of black coal lumps with a few glints on the ground. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/cottage-aggressive sprite-gen pixel-draw --out-dir pixel-draw/structure/cottage-aggressive --size 48 --palette edg32.hex --candidates 2 \
  --subject "A farmer's two-storey wooden cottage with an orange shingle roof, a round attic window, two windows and a lit door. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/cottage-conservative sprite-gen pixel-draw --out-dir pixel-draw/structure/cottage-conservative --size 48 --palette edg32.hex --candidates 2 \
  --subject "A farmer's two-storey wooden cottage with a blue shingle roof, a round attic window, two windows and a lit door. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/cottage-hoarder sprite-gen pixel-draw --out-dir pixel-draw/structure/cottage-hoarder --size 48 --palette edg32.hex --candidates 2 \
  --subject "A farmer's two-storey wooden cottage with a green shingle roof, a round attic window, two windows and a lit door. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/cottage-opportunist sprite-gen pixel-draw --out-dir pixel-draw/structure/cottage-opportunist --size 48 --palette edg32.hex --candidates 2 \
  --subject "A farmer's two-storey wooden cottage with a purple shingle roof, a round attic window, two windows and a lit door. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/cottage-pip sprite-gen pixel-draw --out-dir pixel-draw/structure/cottage-pip --size 48 --palette edg32.hex --candidates 2 \
  --subject "A farmer's two-storey wooden cottage with a red shingle roof, a round attic window, two windows and a lit door. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/fishing-spot sprite-gen pixel-draw --out-dir pixel-draw/structure/fishing-spot --size 16 --palette edg32.hex --candidates 2 \
  --subject "A fishing spot on open water: three small rings of pale bubbles rising, nothing else; keep it inside columns 2 to 13 and rows 9 to 13 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from structure/fishing-spot: structure/fishing-spot-b
# derived from structure/fishing-spot: structure/fishing-spot-c
draw structure/forge-fire-a sprite-gen pixel-draw --out-dir pixel-draw/structure/forge-fire-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "The forge's fire, drawn alone over the oven's mouth: a low row of flame tongues, yellow at the core, orange at the edges; keep it inside columns 5 to 10 and rows 6 to 9 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from structure/forge-fire-a: structure/forge-fire-b
# derived from structure/forge-fire-a: structure/forge-fire-c
draw structure/forge-house sprite-gen pixel-draw --out-dir pixel-draw/structure/forge-house --size 48 --palette edg32.hex --candidates 2 \
  --subject "A blacksmith's forge house: a narrow wooden building with a grey slate roof, a red brick chimney and a sign over the door. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/forge-oven sprite-gen pixel-draw --out-dir pixel-draw/structure/forge-oven --size 16 --palette edg32.hex --candidates 2 \
  --subject "A grey stone forge oven with a wide dark mouth, red-hot rivets above and below, on two stubby legs. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/forge-smoke-a sprite-gen pixel-draw --out-dir pixel-draw/structure/forge-smoke-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small puff of grey chimney smoke, drawn alone at the top of the frame, with a thin wisp trailing down; keep it inside columns 5 to 8 and rows 0 to 5 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from structure/forge-smoke-a: structure/forge-smoke-b
# derived from structure/forge-smoke-a: structure/forge-smoke-c
draw structure/fountain sprite-gen pixel-draw --out-dir pixel-draw/structure/fountain --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small grey stone village fountain with a basin of blue water and a spout on top. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/fruit-tree sprite-gen pixel-draw --out-dir pixel-draw/structure/fruit-tree --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small fruit tree: a round green canopy dotted with red and orange fruit over a short brown trunk. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/fruit-tree-autumn sprite-gen pixel-draw --out-dir pixel-draw/structure/fruit-tree-autumn --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small fruit tree in autumn: a round orange and gold canopy over a short brown trunk. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/fruit-tree-bare sprite-gen pixel-draw --out-dir pixel-draw/structure/fruit-tree-bare --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small bare fruit tree in winter: leafless brown branches with a dusting of snow. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/fruit-tree-blossom sprite-gen pixel-draw --out-dir pixel-draw/structure/fruit-tree-blossom --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small fruit tree in spring blossom: a round green canopy covered in pink and white flowers. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/grindstone sprite-gen pixel-draw --out-dir pixel-draw/structure/grindstone --size 16 --palette edg32.hex --candidates 2 \
  --subject "A round grey grindstone wheel on a wooden frame with splayed legs. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/heritage-ruin sprite-gen pixel-draw --out-dir pixel-draw/structure/heritage-ruin --size 16 --palette edg32.hex --candidates 2 \
  --subject "The crumbling remains of an old grey stone watchtower, its top broken off, moss at its foot. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/heritage-statue sprite-gen pixel-draw --out-dir pixel-draw/structure/heritage-statue --size 16 --palette edg32.hex --candidates 2 \
  --subject "A worn grey stone statue of a robed figure on a stepped plinth. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/heritage-stones sprite-gen pixel-draw --out-dir pixel-draw/structure/heritage-stones --size 16 --palette edg32.hex --candidates 2 \
  --subject "An ancient dolmen: grey standing stones capped by a flat stone, on a patch of grass. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/home sprite-gen pixel-draw --out-dir pixel-draw/structure/home --size 48 --palette edg32.hex --candidates 2 \
  --subject "A farmhouse: a cream gabled roof with a round attic window over a two-storey brown wooden house with two windows and a door. The frame is cropped to 32x48 afterwards, so keep the whole drawing within a band 32 px wide in the middle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/ice-marker sprite-gen pixel-draw --out-dir pixel-draw/structure/ice-marker --size 16 --palette edg32.hex --candidates 2 \
  --subject "A cluster of pale blue ice crystals jutting from the ground, marking a frozen pond. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/ingot-rack sprite-gen pixel-draw --out-dir pixel-draw/structure/ingot-rack --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small wooden rack holding grey metal ingots in a row. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/log-pile sprite-gen pixel-draw --out-dir pixel-draw/structure/log-pile --size 16 --palette edg32.hex --candidates 2 \
  --subject "A pile of cut brown logs, round end-grain faces toward the viewer. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/lumber-rack sprite-gen pixel-draw --out-dir pixel-draw/structure/lumber-rack --size 16 --palette edg32.hex --candidates 2 \
  --subject "A wooden lumber rack: tall pale planks leaning against a frame. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/market-wall sprite-gen pixel-draw --out-dir pixel-draw/structure/market-wall --size 16 --palette edg32.hex --candidates 2 \
  --subject "The market's notice wall: a wooden board framed in dark wood with orange price tags pinned on it, on two posts. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/mill sprite-gen pixel-draw --out-dir pixel-draw/structure/mill --size 16 --palette edg32.hex --candidates 2 \
  --subject "The mill's shop sign: a small wooden board with orange marks under a yellow grain-sack top, on two posts. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/mushroom-marker sprite-gen pixel-draw --out-dir pixel-draw/structure/mushroom-marker --size 16 --palette edg32.hex --candidates 2 \
  --subject "A big orange mushroom with a pale spot on its cap and a thin green stem, marking a mushroom grove. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/notice-board sprite-gen pixel-draw --out-dir pixel-draw/structure/notice-board --size 16 --palette edg32.hex --candidates 2 \
  --subject "A village notice board: a cream paper notice pinned to a small wooden board on one post. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/plank-stack sprite-gen pixel-draw --out-dir pixel-draw/structure/plank-stack --size 16 --palette edg32.hex --candidates 2 \
  --subject "A neat stack of sawn wooden planks lying flat, pale tops with dark edges. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/quench-tub sprite-gen pixel-draw --out-dir pixel-draw/structure/quench-tub --size 16 --palette edg32.hex --candidates 2 \
  --subject "A blacksmith's quench tub: a wooden barrel tub full of dark blue water. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/sawhorse sprite-gen pixel-draw --out-dir pixel-draw/structure/sawhorse --size 16 --palette edg32.hex --candidates 2 \
  --subject "A wooden sawhorse: a beam on four splayed legs. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/sawpit sprite-gen pixel-draw --out-dir pixel-draw/structure/sawpit --size 16 --palette edg32.hex --candidates 2 \
  --subject "A sawpit: a log laid over a dark pit framed in timber, a stack of boards below. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/shavings-pile sprite-gen pixel-draw --out-dir pixel-draw/structure/shavings-pile --size 16 --palette edg32.hex --candidates 2 \
  --subject "A low heap of pale wood shavings and sawdust. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/shopkeeper sprite-gen pixel-draw --out-dir pixel-draw/structure/shopkeeper --size 16 --palette edg32.hex --candidates 2 \
  --subject "A market stall: a yellow cloth awning over a wooden counter with orange goods on display. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/shrine sprite-gen pixel-draw --out-dir pixel-draw/structure/shrine --size 16 --palette edg32.hex --candidates 2 \
  --subject "A small grey stone shrine arch with a candle flame burning inside, grass at its foot. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/stone sprite-gen pixel-draw --out-dir pixel-draw/structure/stone --size 16 --palette edg32.hex --candidates 2 \
  --subject "A grey boulder, lit from the top left, darker blue-grey on its lower right. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/tent sprite-gen pixel-draw --out-dir pixel-draw/structure/tent --size 16 --palette edg32.hex --candidates 2 \
  --subject "A traveller's canvas tent: a cream triangle with an open red flap, pegged on grass. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/tool-rack sprite-gen pixel-draw --out-dir pixel-draw/structure/tool-rack --size 16 --palette edg32.hex --candidates 2 \
  --subject "A wooden wall rack hanging three tools: a hoe, a shovel and a rake. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/tree sprite-gen pixel-draw --out-dir pixel-draw/structure/tree --size 16 --palette edg32.hex --candidates 2 \
  --subject "A summer tree: a round green canopy over a short brown trunk, lit from the top left. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/tree-autumn sprite-gen pixel-draw --out-dir pixel-draw/structure/tree-autumn --size 16 --palette edg32.hex --candidates 2 \
  --subject "An autumn tree: a round orange canopy over a short brown trunk. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/tree-bare sprite-gen pixel-draw --out-dir pixel-draw/structure/tree-bare --size 16 --palette edg32.hex --candidates 2 \
  --subject "A bare winter tree: leafless brown branches with snow on their tips. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/tree-blossom sprite-gen pixel-draw --out-dir pixel-draw/structure/tree-blossom --size 16 --palette edg32.hex --candidates 2 \
  --subject "A spring tree: a round green canopy with pink blossoms over a short brown trunk. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/waterfall sprite-gen pixel-draw --out-dir pixel-draw/structure/waterfall --size 16 --palette edg32.hex --candidates 2 \
  --subject "A waterfall: a column of dark blue water falling between mossy grey cliff edges into a pool of white foam. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/waterfall-a sprite-gen pixel-draw --out-dir pixel-draw/structure/waterfall-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "The waterfall's falling streak, drawn alone over the water: a narrow column of blue water with cyan glints, white foam at its foot; keep it inside columns 5 to 9 and rows 0 to 13 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from structure/waterfall-a: structure/waterfall-b
# derived from structure/waterfall-a: structure/waterfall-c
# kept: structure/weather-antenna, 16x64: its 64 px side is past pixel-draw's 48 px limit, so it keeps today's recipe
draw structure/weather-beacon-a sprite-gen pixel-draw --out-dir pixel-draw/structure/weather-beacon-a --size 16 --palette edg32.hex --candidates 2 \
  --subject "The weather beacon's lamp, drawn alone at the top of the mast: a small glowing yellow and orange light; keep it inside columns 5 to 9 and rows 4 to 6 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# derived from structure/weather-beacon-a: structure/weather-beacon-b
draw structure/weather-station sprite-gen pixel-draw --out-dir pixel-draw/structure/weather-station --size 48 --palette edg32.hex --candidates 2 \
  --subject "A weather station: a wide grey-blue building with a slate gabled roof, two lit yellow windows and a brown door. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/well sprite-gen pixel-draw --out-dir pixel-draw/structure/well --size 16 --palette edg32.hex --candidates 2 \
  --subject "A village well: a grey stone ring with a wooden crossbeam and a hanging bucket. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw structure/workbench sprite-gen pixel-draw --out-dir pixel-draw/structure/workbench --size 16 --palette edg32.hex --candidates 2 \
  --subject "A carpenter's workbench: a pale wooden top on two dark legs. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."

echo
echo "Batch 4 (structures): $drawn drawn, $skipped skipped, ${#failed[@]} failed."
if [ ${#failed[@]} -gt 0 ]; then
  printf '  failed: %s\n' "${failed[@]}"
  echo "Run the script again to retry them."
  exit 1
fi
