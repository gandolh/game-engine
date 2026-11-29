#!/usr/bin/env bash
# Brief 33, batch 1 of 4: crops. 24 drawings, about 18 min at brief 13's speeds.
# Written by make-scripts.ts from inventory.ts and subjects.ts: edit those and regenerate, not this file.
#
# Activate the sprite-gen virtualenv first (README.md), then run it from anywhere: bash batch-1-crops.sh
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
  printf '%s\tbatch-1\t%s\t%ss\texit %s\n' "$(date -Iseconds)" "$name" "$((SECONDS - start))" "$code" >>runs.log
  if [ "$code" -eq 0 ] && [ -f "$out/grid.txt" ]; then
    drawn=$((drawn + 1))
  else
    failed+=("$name")
  fi
}

draw crop/carrot/growing sprite-gen pixel-draw --out-dir pixel-draw/crop/carrot/growing --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A young carrot plant: a short orange root top showing above the soil under a small spray of green leaves; keep it inside columns 5 to 8 and rows 5 to 9 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/carrot/mature sprite-gen pixel-draw --out-dir pixel-draw/crop/carrot/mature --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ripe carrot pulled half out of the ground: a fat orange root with a lighter glint, shaded on its right side, under a leafy green top; keep it inside columns 4 to 10 and rows 3 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/carrot/seed sprite-gen pixel-draw --out-dir pixel-draw/crop/carrot/seed --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A just-planted carrot seed: a two-pixel green sprout on a small brown soil mound; keep it inside columns 6 to 8 and rows 7 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/corn/growing sprite-gen pixel-draw --out-dir pixel-draw/crop/corn/growing --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A young corn stalk: a thin upright green stalk with two small pale yellow kernel buds; keep it inside columns 6 to 8 and rows 3 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/corn/mature sprite-gen pixel-draw --out-dir pixel-draw/crop/corn/mature --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ripe ear of corn on its stalk: a plump golden-yellow cob with a bright glint and a shaded side, green husk leaves at its base; keep it inside columns 5 to 10 and rows 1 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/corn/seed sprite-gen pixel-draw --out-dir pixel-draw/crop/corn/seed --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A just-planted corn seed: a two-pixel green sprout on a small brown soil mound; keep it inside columns 6 to 8 and rows 7 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/grape/growing sprite-gen pixel-draw --out-dir pixel-draw/crop/grape/growing --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A young grape vine: a short green vine with a few leaves and a small cluster of pale purple buds; keep it inside columns 5 to 9 and rows 3 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/grape/mature sprite-gen pixel-draw --out-dir pixel-draw/crop/grape/mature --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ripe bunch of purple grapes hanging from a green vine with broad leaves, each grape catching a pink glint on its upper left; keep it inside columns 4 to 11 and rows 1 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/grape/seed sprite-gen pixel-draw --out-dir pixel-draw/crop/grape/seed --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A just-planted grape seed: a two-pixel green sprout on a small brown soil mound; keep it inside columns 6 to 8 and rows 7 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/pumpkin/growing sprite-gen pixel-draw --out-dir pixel-draw/crop/pumpkin/growing --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A young pumpkin vine: a forked green vine with small round leaves, no fruit yet; keep it inside columns 3 to 9 and rows 4 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/pumpkin/mature sprite-gen pixel-draw --out-dir pixel-draw/crop/pumpkin/mature --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ripe ribbed orange pumpkin with a short brown stem and a curl of green leaf, its ribs shaded deep red on the right; keep it inside columns 4 to 10 and rows 3 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/pumpkin/seed sprite-gen pixel-draw --out-dir pixel-draw/crop/pumpkin/seed --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A just-planted pumpkin seed: a two-pixel green sprout on a small brown soil mound; keep it inside columns 6 to 8 and rows 7 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/radish/growing sprite-gen pixel-draw --out-dir pixel-draw/crop/radish/growing --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A young radish: a small red-brown root top just above the soil under a tuft of dark green leaves; keep it inside columns 5 to 9 and rows 5 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/radish/mature sprite-gen pixel-draw --out-dir pixel-draw/crop/radish/mature --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ripe purple-pink radish bulb with a white-pink glint and a thin tail, under a bushy dark green leaf top; keep it inside columns 4 to 10 and rows 3 to 13 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/radish/seed sprite-gen pixel-draw --out-dir pixel-draw/crop/radish/seed --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A just-planted radish seed: a two-pixel green sprout on a small brown soil mound; keep it inside columns 6 to 8 and rows 7 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/tomato/growing sprite-gen pixel-draw --out-dir pixel-draw/crop/tomato/growing --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A young tomato plant: a short green stem with a broad dark green leaf crown; keep it inside columns 5 to 9 and rows 4 to 9 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/tomato/mature sprite-gen pixel-draw --out-dir pixel-draw/crop/tomato/mature --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ripe red tomato with a green star-shaped calyx on top, a bright highlight on its upper left and deep red shading on its right; keep it inside columns 4 to 10 and rows 2 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/tomato/seed sprite-gen pixel-draw --out-dir pixel-draw/crop/tomato/seed --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A just-planted tomato seed: a two-pixel green sprout on a small brown soil mound; keep it inside columns 6 to 8 and rows 7 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/wheat/growing sprite-gen pixel-draw --out-dir pixel-draw/crop/wheat/growing --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A young wheat plant: a single thin green stalk with two small leaves; keep it inside columns 6 to 8 and rows 4 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/wheat/mature sprite-gen pixel-draw --out-dir pixel-draw/crop/wheat/mature --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ripe wheat stalk: a tall green stem topped by a heavy golden ear of grain; keep it inside columns 5 to 9 and rows 2 to 12 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/wheat/seed sprite-gen pixel-draw --out-dir pixel-draw/crop/wheat/seed --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A just-planted wheat seed: a two-pixel green sprout on a small brown soil mound; keep it inside columns 6 to 8 and rows 7 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/winter-squash/growing sprite-gen pixel-draw --out-dir pixel-draw/crop/winter-squash/growing --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A young winter squash vine: a forked green vine with leaves over a small pale tan bud; keep it inside columns 3 to 9 and rows 4 to 10 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/winter-squash/mature sprite-gen pixel-draw --out-dir pixel-draw/crop/winter-squash/mature --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A ripe winter squash: a round pale peach-tan gourd with warm brown shading on its right and a short green stem on top; keep it inside columns 4 to 10 and rows 3 to 11 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."
draw crop/winter-squash/seed sprite-gen pixel-draw --out-dir pixel-draw/crop/winter-squash/seed --kind icon --size 16 --palette edg32.hex --candidates 2 \
  --subject "A just-planted winter squash seed: a two-pixel green sprout on a small brown soil mound; keep it inside columns 6 to 8 and rows 7 to 8 of the 16 px frame, counted from 0 at the top left, and leave every other pixel transparent. Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels."

echo
echo "Batch 1 (crops): $drawn drawn, $skipped skipped, ${#failed[@]} failed."
if [ ${#failed[@]} -gt 0 ]; then
  printf '  failed: %s\n' "${failed[@]}"
  echo "Run the script again to retry them."
  exit 1
fi
