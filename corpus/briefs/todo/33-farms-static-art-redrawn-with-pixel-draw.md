# Task 33: Farm's static art redrawn with sprite-gen's pixel-draw

**Origin:** the owner's ask of 2026-11-28, "a brief for sprite-gen to generate a new atlas of sprites for
farm-valley", after [brief 13](../done/13-the-sprite-gen-pixel-draw-trial.md)'s blind trial, where `pixel-draw` won the
16 px apple icon. The owner chose the scope the same day: all static art.

**Builder:** opus (pixel art, [routing.md](../../routing.md)).

**Depends on:** brief 13 (the importer, `npm run recipe:import`), brief 11 (the recipe checks), brief 32 (the clips
declared with the recipes). The owner's runs come first, in batches.

## Context

Farm Valley's atlas has 190 static recipes in `games/farm/atlas-recipes/src/assets/`, outside `tile/` and `debug/`:
crops (every growth stage), tools, fish, indicators, decorations and structures. 165 are 16x16; 25 are larger
buildings and props (32x48, 48x64, 32x24 and others). They are hand-written recipes from the 2026-06-10 art pass
([asset-pipeline.md](../../wiki/asset-pipeline.md), "Art direction"), in EDG32.

`pixel-draw` has Claude Opus write a sprite as a keyed grid in a fixed palette, repair it, check it and pick the best of
several candidates by vision. In brief 13 it won the 16 px icon and lost the 32 px creature. It is a Python tool that
never enters this repo or its build, and auto mode refuses to install it, so the owner runs it, as in brief 13.

## Decisions

All settled. None of them is open.

- **Scope (owner, 2026-11-28): all static art**, the 190 recipes above. Not the 48 ground tiles (they must tile without
  seams, which `pixel-draw` doesn't check), not the farmers (template-drawn, with hat-silhouette guard tests), not the
  debug frame.
- **Every recipe keeps its name, its size and its frame.** The importer crops a square drawing to the recipe's width and
  height; a 32x48 building is drawn at 48 and cropped. Anchors, floor rows and clip timings stay, so no game code
  changes.
- **Animated recipes:** a clip's first frame is drawn by `pixel-draw`, and the agent derives the clip's other frames from
  it, keeping the shapes and positions brief 32's clips and the 2026-06-10 overlay rule depend on.
- **The house craft rules still hold** (light from the top-left, hue-shifted ramps, selective outlines, clusters over
  speckle). The agent touches up an imported drawing that breaks them, and records each touch-up in the verify folder.
  A drawing that can't be saved without redrawing it keeps today's recipe, listed with its reason.
- **Batches:** the owner runs one batch at a time, from a script the builder writes: crops; tools, fish and indicators;
  decorations; structures. Each run uses `--candidates 2` and EDG32 (`edg32.hex` from brief 13), with a one-line subject
  per recipe written by the builder from its name and the wiki.
- **No blind sheet:** the owner already chose the method; the before and after are shown side by side.

## Files you OWN

- `games/farm/atlas-recipes/src/assets/` (every recipe in scope), `recipe-check-allowlist.ts` (with a reason per new
  entry)
- `games/farm/client/public/atlas/` (cooked output)
- `corpus/verify/<date>-farm-pixel-draw/`: the batch scripts, the owner's run folders, the import log, the touch-ups,
  the check results and the before/after renders
- `corpus/` pages for this brief: the outcome, `log.md`, [asset-pipeline.md](../../wiki/asset-pipeline.md) (a section),
  the sprite-gen paragraph of [frame-budget.md](../../wiki/frame-budget.md)

## Files you must NOT touch

- `tile/`, the farmer templates (`templates.ts`) and their tests, `debug/`, any game code, the other games.

## Steps

1. **Batch scripts.** One shell script per batch in the verify folder: a `sprite-gen pixel-draw` line per recipe
   (`--out-dir pixel-draw/<name>`, `--size` 16 or the recipe's larger side, `--kind icon` for items, `--palette
   edg32.hex`, `--candidates 2`, `--subject "<one line>"`). Hand the first script to the owner; the rest follow as each
   batch is imported.
2. **Import** each run with `npm run recipe:import -- farm <grid.txt> --frame <name> --out <recipe file>`, cropping to
   the recipe's size. Keep a log line per recipe: imported, touched up (what), or kept (why).
3. **Animated clips:** derive the later frames from the imported first frame.
4. **Check** with brief 11's checks and the palette guard after each batch; cook with `npm run atlas`.
5. **Before and after:** `npm run preview` renders the world before and after each batch; add a sheet of every item and
   crop at 4x, before beside after.

## Acceptance

- [ ] Every recipe in scope is either imported (touched up or not) or kept with a reason, in the verify folder's log.
- [ ] All recipes pass brief 11's checks and the palette guard, with any new allowlist entry reasoned; the atlas cooks.
- [ ] The verify folder holds each batch's script, run folders and before/after renders.
- [ ] `npm run check` exits 0 and `bash corpus/lint.sh` passes.

## Owner steps

- Install sprite-gen outside the repo, as brief 13's owner step says (`python3 -m venv .venv`, `pip install
  git+https://github.com/aldegad/sprite-gen`, `claude` signed in), then run each batch's script from the verify folder
  when the builder hands it over. Brief 13's runs took 44 s for a 16 px icon and 168 s for a 32 px creature, so the
  165 small sprites are about two hours of runs, on the Claude plan's usage.
- Look at the before/after renders and say what needs another pass.
- Deploy: `node cli.ts farm-valley deploy` from the vps-deploy checkout.

## Owner decisions

- Settled 2026-11-28 (owner): the scope is all static art (not tiles, not farmers). The batches, the size rule, the
  animated-clip rule and the touch-up rule are the controller's calls.
