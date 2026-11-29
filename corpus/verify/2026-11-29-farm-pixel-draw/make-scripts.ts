/**
 * Writes brief 33's four batch scripts and `inventory.md` from `inventory.ts` and `subjects.ts`. Run from the repo
 * root after editing a subject:
 *
 *   node_modules/.bin/tsx corpus/verify/2026-11-29-farm-pixel-draw/make-scripts.ts
 *
 * Each script holds one `sprite-gen pixel-draw` line per recipe it draws (brief 33, step 1): `--out-dir
 * pixel-draw/<name>`, `--kind icon` for items, `--size` 16 or the recipe's larger side, `--palette edg32.hex`,
 * `--candidates 2` and the subject. A clip's later frames and the kept recipes are listed as comments.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BATCHES, ENTRIES, MAX_DRAW_SIZE, type Entry } from "./inventory";

const HERE = dirname(fileURLToPath(import.meta.url));

/** The house craft rules (asset-pipeline.md, "Art direction"), added to every subject sent. */
const CRAFT =
  "Light from the top left, hue-shifted shading, selective dark outlines, colour in clean clusters with no stray single pixels.";

/** Seconds a run takes, from brief 13's runs: 44 s for a 16 px icon, 168 s for a 32 px sprite. 48 px scales by area. */
const SECONDS: Record<number, number> = { 16: 44, 32: 168, 48: 380 };

const drawn = (e: Entry): boolean => e.derivedFrom === undefined && e.notDrawn === undefined;

function boxText(e: Entry): string {
  if (e.box === undefined) throw new Error(`${e.name}: {box} on an empty recipe`);
  if (e.width !== e.drawSize || e.height !== e.drawSize) throw new Error(`${e.name}: {box} on a cropped frame`);
  const { x0, x1, y0, y1 } = e.box;
  return (
    `keep it inside columns ${x0} to ${x1} and rows ${y0} to ${y1} of the ${e.drawSize} px frame, counted from 0 at ` +
    `the top left, and leave every other pixel transparent`
  );
}

/** The importer keeps a cropped frame's bottom rows and centres it on the drawing (`cropGrid`). */
function cropNote(e: Entry): string {
  if (e.width === e.drawSize && e.height === e.drawSize) return "";
  const parts: string[] = [];
  if (e.width < e.drawSize) parts.push(`a band ${e.width} px wide in the middle`);
  if (e.height < e.drawSize) parts.push(`the bottom ${e.height} rows, standing on the bottom row`);
  return ` The frame is cropped to ${e.width}x${e.height} afterwards, so keep the whole drawing within ${parts.join(" and ")}.`;
}

function subjectOf(e: Entry): string {
  if (e.subject === "") throw new Error(`${e.name}: no subject`);
  const s = `${e.subject.replace("{box}", () => boxText(e))}${cropNote(e)} ${CRAFT}`;
  if (/["$`\\!]/.test(s)) throw new Error(`${e.name}: the subject holds a character the shell would read: ${s}`);
  return s;
}

function command(e: Entry): string {
  const kind = e.kind === "icon" ? " --kind icon" : "";
  return (
    `draw ${e.name} sprite-gen pixel-draw --out-dir pixel-draw/${e.name}${kind} --size ${e.drawSize} ` +
    `--palette edg32.hex --candidates 2 \\\n  --subject "${subjectOf(e)}"`
  );
}

const minutes = (entries: readonly Entry[]): number =>
  Math.round(entries.filter(drawn).reduce((s, e) => s + (SECONDS[e.drawSize] ?? 0), 0) / 60);

function script(batch: (typeof BATCHES)[number]): string {
  const entries = ENTRIES.filter((e) => e.batch === batch.id);
  const runs = entries.filter(drawn);
  const lines = entries.map((e) => {
    if (e.derivedFrom !== undefined) return `# derived from ${e.derivedFrom}: ${e.name}`;
    if (e.notDrawn !== undefined) return `# kept: ${e.name}, ${e.notDrawn}`;
    return command(e);
  });
  return `#!/usr/bin/env bash
# Brief 33, batch ${batch.id} of 4: ${batch.title.toLowerCase()}. ${runs.length} drawings, about ${minutes(entries)} min at brief 13's speeds.
# Written by make-scripts.ts from inventory.ts and subjects.ts: edit those and regenerate, not this file.
#
# Activate the sprite-gen virtualenv first (README.md), then run it from anywhere: bash batch-${batch.id}-${batch.slug}.sh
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
  printf '%s\\tbatch-${batch.id}\\t%s\\t%ss\\texit %s\\n' "$(date -Iseconds)" "$name" "$((SECONDS - start))" "$code" >>runs.log
  if [ "$code" -eq 0 ] && [ -f "$out/grid.txt" ]; then
    drawn=$((drawn + 1))
  else
    failed+=("$name")
  fi
}

${lines.join("\n")}

echo
echo "Batch ${batch.id} (${batch.title.toLowerCase()}): $drawn drawn, $skipped skipped, \${#failed[@]} failed."
if [ \${#failed[@]} -gt 0 ]; then
  printf '  failed: %s\\n' "\${failed[@]}"
  echo "Run the script again to retry them."
  exit 1
fi
`;
}

function cell(s: string): string {
  return s.replace(/\|/g, "\\|");
}

function inventoryMd(): string {
  const rows = ENTRIES.map((e) => {
    const how =
      e.derivedFrom !== undefined
        ? `derived from \`${e.derivedFrom}\``
        : e.notDrawn !== undefined
          ? `kept: ${e.notDrawn}`
          : `\`--size ${e.drawSize}\`${e.kind === "icon" ? " `--kind icon`" : ""}`;
    const anim = e.animated ? "first frame" : e.derivedFrom !== undefined ? "later frame" : "";
    return `| ${e.no} | \`${e.name}\` | ${e.width}x${e.height} | ${e.batch} | ${anim} | ${cell(how)} | ${cell(e.subject.replace("{box}", "in today's box"))} |`;
  });
  const summary = BATCHES.map((b) => {
    const es = ENTRIES.filter((e) => e.batch === b.id);
    const runs = es.filter(drawn).length;
    const derived = es.filter((e) => e.derivedFrom !== undefined).length;
    const kept = es.filter((e) => e.derivedFrom === undefined && e.notDrawn !== undefined).length;
    return `| ${b.id} | ${b.title} | [batch-${b.id}-${b.slug}.sh](batch-${b.id}-${b.slug}.sh) | ${es.length} | ${runs} | ${derived} | ${kept} | ${minutes(es)} min |`;
  });
  const total = (f: (e: Entry) => boolean): number => ENTRIES.filter(f).length;
  return `# Inventory: the ${ENTRIES.length} recipes in scope

Written by [make-scripts.ts](make-scripts.ts) from [inventory.ts](inventory.ts) and [subjects.ts](subjects.ts). The
numbers are the ones under each drawing on the sheets in \`sheets/\`.

| Batch | What | Script | Recipes | Drawn | Derived | Kept | Run time |
|---|---|---|---:|---:|---:|---:|---:|
${summary.join("\n")}
| | All | | ${ENTRIES.length} | ${total(drawn)} | ${total((e) => e.derivedFrom !== undefined)} | ${total((e) => e.derivedFrom === undefined && e.notDrawn !== undefined)} | ${minutes(ENTRIES)} min |

- **Drawn:** a \`sprite-gen pixel-draw\` line in the batch script. Run times use brief 13's measured runs, 44 s for a
  16 px icon and 168 s for a 32 px sprite, and about ${SECONDS[48]} s for 48 px, scaled by area from those two.
- **Derived:** a clip's later frame. The builder draws it from the clip's imported first frame (brief 33, step 3).
- **Kept:** today's recipe stays, for the reason given. \`pixel-draw\` draws square frames of 8 to ${MAX_DRAW_SIZE} px.
- **Size:** \`--size\` is 16, or the recipe's larger side. A frame that isn't square is drawn square and cropped on
  import, so its subject says where to keep the drawing.
- **Subject:** as written in \`subjects.ts\`. The script adds the crop note, the box (\`{box}\`, for frames laid over
  another sprite or over a farmer's head) and the house craft rules: "${CRAFT}"

| # | Recipe | Size | Batch | Clip | Draw | Subject |
|---:|---|---|---:|---|---|---|
${rows.join("\n")}
`;
}

for (const batch of BATCHES) {
  const file = join(HERE, `batch-${batch.id}-${batch.slug}.sh`);
  writeFileSync(file, script(batch), { mode: 0o755 });
  console.log(`batch-${batch.id}-${batch.slug}.sh`);
}
writeFileSync(join(HERE, "inventory.md"), inventoryMd());
console.log("inventory.md");
