# Farm's static art redrawn with pixel-draw (brief 33)

Evidence for [brief 33](../../briefs/done/33-farms-static-art-redrawn-with-pixel-draw.md): the 190 Farm recipes in
scope, the four batch scripts the owner runs, the run folders they write, and the before and after renders.

## For the owner: install, then run batch 1

1. **Install sprite-gen once, outside this repo**, as brief 13's owner step did. In a folder of your own:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install git+https://github.com/aldegad/sprite-gen
   ```

   Sign `claude` in to the plan. Brief 13's runs used sprite-gen 4.3.0. If you kept that virtualenv, reuse it.

2. **Run batch 1, and only batch 1.** With the virtualenv active, from the repo root:

   ```bash
   cd corpus/verify/2026-11-29-farm-pixel-draw
   bash batch-1-crops.sh
   ```

   It draws the 24 crop frames into `pixel-draw/crop/...`, about 18 minutes at brief 13's speeds, on the Claude plan's
   usage. The script moves into its own folder first, so `bash corpus/verify/2026-11-29-farm-pixel-draw/batch-1-crops.sh`
   from the repo root works too. Each drawing adds a line to `runs.log` (time, name, seconds, exit code).

3. **Tell the controller when it ends.** The builder imports batch 1 and may revise the later scripts before you run
   them. There is no blind sheet this time, so looking at the drawings is fine.

**Stopping and resuming.** A recipe whose `pixel-draw/<name>/grid.txt` already exists is skipped, so after Ctrl-C, a
crash or a failed drawing, run the same script again. An unfinished run folder (no `grid.txt`) is moved aside to
`<name>.incomplete-<time>`, not deleted. The script ends with a count and lists any drawing that failed.

## Run order

| Batch | Script | Drawings | About | When |
|---|---|---:|---:|---|
| 1 | [batch-1-crops.sh](batch-1-crops.sh) | 24 | 18 min | run and imported 2026-11-29 (13 min) |
| 2 | [batch-2-items.sh](batch-2-items.sh): tools, fish and indicators | 26 | 19 min | run 2026-11-30 (24 min), imported 2026-11-30 |
| 3 | [batch-3-decorations.sh](batch-3-decorations.sh) | 52 | 64 min | run 2026-11-30 (87 min, two sittings), imported 2026-11-30 |
| 4 | [batch-4-structures.sh](batch-4-structures.sh) | 61 | 95 min | run 2026-11-30 (160 min), imported 2026-11-30 |

The times use brief 13's measured runs: 44 s for a 16 px icon, 168 s for a 32 px sprite, and about 380 s for 48 px,
scaled by area. All four scripts are written now, so no batch waits on a script; the builder may still revise a
later one after an import teaches something.

Batch 1 averaged 33 s a 16 px drawing and batch 2 56 s (the six tools took 59 to 137 s each). Batch 3 averaged 100 s
a drawing, about a third over its estimate (its 32 px tables took 112 to 442 s), and stopped once at the plan's 5-hour
limit; the rerun picked up where it stopped. Batch 4 writes only `pixel-draw/structure/`, so the owner started it
while batch 3 was imported; it averaged 157 s a drawing, its nine 48 px buildings over half of the 160 min. All four
batches are run and imported; [import-log.md](import-log.md) ends with the count for all 190 recipes.

## Files

| File | What |
|---|---|
| [inventory.md](inventory.md) | All 190 recipes: number, name, size, batch, clip, how it is drawn and its subject |
| [inventory.ts](inventory.ts), [subjects.ts](subjects.ts) | The source of the inventory: batches, clips, kept recipes, and one subject per recipe |
| [make-scripts.ts](make-scripts.ts) | Writes the four batch scripts and `inventory.md` from those two files |
| `batch-*.sh` | The batch scripts, one `sprite-gen pixel-draw` line per drawing |
| `edg32.hex` | EDG32, Farm's palette, copied from brief 13's [trial folder](../2026-11-20-pixel-draw-trial/README.md) |
| [sheet.ts](sheet.ts), `sheets/` | The sheets: every recipe in scope at 4x, one per batch, numbered as in `inventory.md`, and the world preview |
| `pixel-draw/` | The owner's run folders, as sprite-gen writes them (from batch 1 on). The only change is `report.json`'s `out_dir`, which held the absolute checkout path and is now relative to this folder |
| `runs.log` | One line per drawing the scripts ran (from batch 1 on) |
| [import-log.md](import-log.md) | One line per recipe: imported, touched up (what) or kept (why), with the checks after each batch |

### The before renders, 2026-11-29

Taken before any run, from the recipes and the cooked atlas at the brief's start.

- `sheets/before-1-crops.png`, `before-2-items.png`, `before-3-decorations.png`, `before-4-structures.png`: every
  recipe in scope at 4x on a light checker, the recipe's frame outlined, its inventory number under it. The brief asks
  for every item and crop; the decorations and structures are drawn too, so every batch has a before.
- `sheets/before-world.png`: `npm run preview` (the whole world, 3840x3840), stored at 1x. The preview writes a
  nearest-neighbour 2x, so 1x holds the same pixels. Most recipes in scope are a few pixels in it, so the sheets carry
  the comparison.

To rebuild, from the repo root:

```bash
V=corpus/verify/2026-11-29-farm-pixel-draw
node_modules/.bin/tsx $V/make-scripts.ts          # the scripts and inventory.md, after editing a subject
node_modules/.bin/tsx $V/sheet.ts before           # the per-batch sheets from the recipes as they are
npm run preview && node_modules/.bin/tsx $V/sheet.ts world before && rm world-preview.png
optipng -quiet -o2 $V/sheets/*.png                 # optional: shrinks the PNGs, the world to about 190 KB
```

After a batch is imported, `sheet.ts after` and `sheet.ts world after-<batch>` take the after renders, and
`sheet.ts compare` puts each batch's before beside its after. `sheet.ts after` draws every batch; only the imported batches' after
sheets are kept, since the others match their before.

### The after renders

- Batch 1, 2026-11-29: `sheets/after-1-crops.png` and `sheets/compare-1-crops.png` (before on the left, after on the
  right). The world render matched `before-world.png` pixel for pixel (the preview plants no crop), so it was not kept;
  see [import-log.md](import-log.md).
- Batch 2, 2026-11-30: `sheets/after-2-items.png` and `sheets/compare-2-items.png`. The world render again matched
  `before-world.png` pixel for pixel (no tool, fish or indicator is in the preview), so it was not kept.
- Batch 3, 2026-11-30: `sheets/after-3-decorations.png` and `sheets/compare-3-decorations.png`. The world render
  matched `before-world.png` pixel for pixel (no decoration in scope is placed in the preview), so it was not kept.
- Batch 4, 2026-11-30: `sheets/after-4-structures.png`, `sheets/compare-4-structures.png` and
  `sheets/after-4-world.png`. The preview places the structures, so this world render changed and is kept: compare
  it with `before-world.png`.

## The calls made here

The brief settles the batches, the size rule and the clip rule. The calls below fill in what it leaves to the builder.

- **`--kind icon`** for tools, fish, indicators and crops. Crops are items: the seed and the ripe stage are the hotbar
  and inventory frames (`items.ts`), and the growing stage takes the same kind so a crop's stages are drawn alike.
  Decorations and structures stand on the ground and take the default kind.
- **Boxes.** A frame laid over another sprite (a flame, smoke, the beacon lamp, the waterfall streak, the fishing
  bubbles), a frame over a farmer's head (the indicators) and each crop stage keep the box today's recipe fills. The
  subject gives it as columns and rows, so the clips, the overlay rule of the 2026-06-10 art pass and the crops' growth
  from one spot keep working.
- **Frames that aren't square** are drawn at their larger side. The importer crops to the recipe's size, keeping the
  bottom rows and centring on the drawing, so the subject says where to keep it.
- **Craft rules.** Every subject ends with the house rules from [asset-pipeline.md](../../wiki/asset-pipeline.md)
  ("Art direction"): light from the top left, hue-shifted shading, selective outlines, clusters over speckle.
- **Clips.** 15 clips: the six declared in `animations.ts` that sit in scope, the waterfall streak (`WATERFALL_FRAMES`)
  and eight a/b pairs the client picks by name (`water-decor.ts`, `fish-decor.ts`). Their first frames are drawn; the
  20 later frames are derived by the builder after import.
- **Kept before any run (7).** The four big trees (48x64) and the weather antenna (16x64): `pixel-draw` draws square
  frames of 8 to 48 px ([the sprite-gen research](../../todos/closed/2026-11-20-sprite-gen-research.md)), so a 64 px
  side can't be drawn. The two health bar frames: flat fills the bar stretches to
  14x3 px, so a drawing would be squashed away.
