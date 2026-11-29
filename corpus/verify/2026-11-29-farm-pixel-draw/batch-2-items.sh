#!/usr/bin/env bash
# Brief 33, batch 2 of 4: tools, fish and indicators. 26 drawings, about 19 min at brief 13's speeds.
# Written by make-scripts.ts from inventory.ts and subjects.ts: edit those and regenerate, not this file.
#
# Activate the sprite-gen virtualenv first (README.md), then run it from anywhere: bash batch-2-items.sh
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
  printf '%s\tbatch-2\t%s\t%ss\texit %s\n' "$(date -Iseconds)" "$name" "$((SECONDS - start))" "$code" >>runs.log
  if [ "$code" -eq 0 ] && [ -f "$out/grid.txt" ]; then
    drawn=$((drawn + 1))
  else
    failed+=("$name")
  fi
}

draw fish/bass sprite-gen pixel-draw --out-dir pixel-draw/fish/bass --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "An inventory icon of a green largemouth bass, side view facing left, a darker back and a dark green tail. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw fish/minnow sprite-gen pixel-draw --out-dir pixel-draw/fish/minnow --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "An inventory icon of a small silver-blue minnow, side view facing left, a slim body with a pale belly. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw fish/salmon sprite-gen pixel-draw --out-dir pixel-draw/fish/salmon --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "An inventory icon of a pink salmon, side view facing left, a coral-pink body with an orange fin and tail. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/follow sprite-gen pixel-draw --out-dir pixel-draw/indicator/follow --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A bold yellow arrow pointing straight down with a dark outline, the marker floating over the farmer being followed; keep it inside columns 3 to 12 and rows 2 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
# kept: indicator/hpbar-bg, a flat fill the health bar stretches to 14x3 px (snapshot-sprites.ts), so a drawing would be squashed away
# kept: indicator/hpbar-fill, a flat fill the health bar stretches to its health fraction of 14x3 px (snapshot-sprites.ts), so a drawing would be squashed away
draw indicator/intention-bid sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-bid --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little raised auction paddle; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-buy sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-buy --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little orange shopping bag; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-chop sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-chop --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little axe; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-fish sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-fish --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little blue fish; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-harvest sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-harvest --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little wheat sprig; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-hostile sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-hostile --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny red speech bubble with a dark outline and a tail at its lower left, holding an angry cream face; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-idle sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-idle --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding three small grey dots; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-meet sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-meet --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding two small red marks like a greeting; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-mine sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-mine --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little pickaxe; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-plant sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-plant --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little green seedling; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-sell sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-sell --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little gold coin; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-sleep sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-sleep --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey letter Z; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-travel sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-travel --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey arrow pointing right; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-water sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-water --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little blue water drop; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/intention-work sprite-gen pixel-draw --out-dir pixel-draw/indicator/intention-work --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey hammer head; keep it inside columns 3 to 10 and rows 1 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw indicator/meet sprite-gen pixel-draw --out-dir pixel-draw/indicator/meet --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding an orange exclamation mark; keep it inside columns 3 to 10 and rows 1 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw tool/axe sprite-gen pixel-draw --out-dir pixel-draw/tool/axe --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "An inventory icon of a woodcutter's axe: a grey steel head with a bright edge on a brown wooden handle, upright. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw tool/can sprite-gen pixel-draw --out-dir pixel-draw/tool/can --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "An inventory icon of a grey metal watering can tilted mid-pour, its spout to the left with a few blue water drops falling. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw tool/can-held sprite-gen pixel-draw --out-dir pixel-draw/tool/can-held --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A grey metal watering can held level, spout to the left, no water, as a farmer carries it. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw tool/fishing-rod sprite-gen pixel-draw --out-dir pixel-draw/tool/fishing-rod --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "An inventory icon of a long thin brown fishing rod lying diagonally from lower left to upper right, a fine line and a small float at its tip. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw tool/hoe sprite-gen pixel-draw --out-dir pixel-draw/tool/hoe --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "An inventory icon of a farming hoe: a dark steel blade bent at the top of a long brown wooden handle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw tool/pickaxe sprite-gen pixel-draw --out-dir pixel-draw/tool/pickaxe --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "An inventory icon of a pickaxe: a curved grey steel head across the top of a brown wooden handle. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."

echo
echo "Batch 2 (tools, fish and indicators): $drawn drawn, $skipped skipped, ${#failed[@]} failed."
if [ ${#failed[@]} -gt 0 ]; then
  printf '  failed: %s\n' "${failed[@]}"
  echo "Run the script again to retry them."
  exit 1
fi
