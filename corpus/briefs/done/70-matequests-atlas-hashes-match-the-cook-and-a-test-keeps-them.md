# Task 70: MateQuest's atlas hashes match the cook, and a test keeps them so

**Origin:** the todo [2026-12-16-matequest-atlas-hashes-are-stale](../../todos/2026-12-16-matequest-atlas-hashes-are-stale.md),
seen in passing by [Task 64](../done/64-farms-tool-cursors-are-cooked-files.md). Filed 2026-12-20 in the backlog grill.

**Builder:** Sonnet ([routing.md](../../routing.md)).

**Depends on:** none.

**Before you start:** run `brief-board guide`.

## Context

`npm run atlas` rewrites two MateQuest manifests with new hashes and no pixel change. Checked on a clean tree on
2026-12-20 (then restored):

- `games/mathquest/client/public/atlas/combat.json`: `inputsHash` 32e2adfe… → 33993f99…
- `games/mathquest/client/public/atlas/index.json`: `pagesHash` 049bf526… → 73166d38…
- `combat.png` and `page-0.png` come out byte-identical (git sees no change), and Farm's six sheets stay cached.

**The cause.** A sheet's `inputsHash` covers the text of its recipe sources: `hashInputs` in
`games/mathquest/atlas-recipes/src/atlas-config.ts` lists `palette.ts`, `types.ts`, `assets/index.ts` and each
asset's `.ts`. Commit a4cbc871 (2026-12-01, "Remove comments under the no-comments rule") took comments out of
`palette.ts`, `types.ts`, `assets/index.ts` and `assets/hero.ts`, among others, and nobody re-ran the cook. The
pixels didn't move; the hashed text did. `pagesHash` (`pagesHashOf` in `tools/atlas-builder/src/cook.ts`) is made
from the sheet hashes, so it moved with it.

What it costs today: every `npm run atlas` rebuilds MateQuest's sheet ("1 sheet(s) built, 0 cached") and leaves a
MateQuest diff that each brief running the cook has to leave out.

## Decisions

All settled. None is open.

- **Commit the cook's manifests as they come out.** The PNGs must stay byte-identical; if either one changes, stop:
  that is a different problem from this one.
- **The hash keeps covering the source text.** Hashing only what a recipe draws would need the cook to evaluate
  recipes before deciding to skip them; a stale manifest is cheap to fix and the test below catches it.
- **A test keeps the committed manifests current**, as `@engine/wasm-modules`' drift guard does for the compiled
  kernels: for every atlas config (Farm and MateQuest), the `inputsHash` of each committed sheet manifest and the
  `pagesHash` of `index.json` equal what the cook would compute from today's sources. It hashes files, cooks nothing,
  and its failure message names the command to run (`npm run atlas`) and the files to commit. It lives beside
  `cook.test.ts` in `tools/atlas-builder/src/`, using the same functions the cook calls, not a copy of them.

## What to do

1. Run `npm run atlas` on a clean tree. `git status` must show only the two MateQuest JSON files; `git diff` must
   show only the two hash lines. Commit them on their own.
2. Write the test. Prove it bites: change a comment in a MateQuest recipe source in your working tree, see the test
   fail with its message, then undo the change.
3. If the cook's hashing has to export a function for the test, keep the change to an export.
4. Run `npm run test -w @tool/atlas-builder`, then `npm run typecheck`, then the repo's full gate once at the end.

## Files you OWN

- `games/mathquest/client/public/atlas/combat.json`, `games/mathquest/client/public/atlas/index.json` (the cook
  writes them)
- `tools/atlas-builder/src/` (the new test, and an export if one is needed)
- `corpus/wiki/` (the page that describes the atlas cook gets a line about the test), `corpus/log.md`

## Files you must NOT touch

- Any recipe source, palette or PNG
- Farm's atlas output (it is current)
- The cook's caching rule

## Acceptance

- `npm run atlas` run a second time after the commit leaves `git status` clean and reports MateQuest's sheet cached.
- The new test passes; with a comment changed in a MateQuest recipe source it fails and names `npm run atlas`.
- `npm run typecheck` and the full gate exit 0.
- `bash corpus/lint.sh` is clean.
- The outcome names the owner step, if any: MateQuest's client serves `index.json` from `public/`, so a hash-only
  change is deployed with the next MateQuest client deploy, or not at all (the pixels are the same).

## Outcome (2026-12-20)

Built as written: the manifests in `10e18d3`, the test in `177d82b`.

- **The cook on a clean tree.** `npm run atlas` changed only `combat.json` (`inputsHash` 32e2adfe… → 33993f99…) and
  `index.json` (`pagesHash` 049bf526… → 73166d38…), one line each; `combat.png` and `page-0.png` came out
  byte-identical, and Farm's six sheets and page stayed cached. Committed on their own. Run again after the commit,
  the cook reports MateQuest's sheet and page cached, `index.json` unchanged, and leaves `git status` clean.
- **The test**, `tools/atlas-builder/src/committed-hashes.test.ts`, one case per config in `ATLAS_GAMES` (Farm,
  MateQuest). For each sheet in `sheetOrder` with recipes it computes `computeSheetHash(sheetId,
  config.hashInputs(sheetId, recipes))` and compares it with the committed manifest's `inputsHash`, then compares
  `pagesHashOf(config, sheetHashes)` with `index.json`'s `pagesHash`. The one source change is `export` on
  `pagesHashOf` in `cook.ts`. The test groups a sheet's recipes in config order, as the cook does. A missing file
  counts as stale.
- **It bites.** With `// drift probe` appended to `games/mathquest/atlas-recipes/src/assets/hero.ts`, the MateQuest
  case failed with "mathquest's atlas is stale: run `npm run atlas` and commit
  games/mathquest/client/public/atlas/combat.json, games/mathquest/client/public/atlas/index.json", and Farm's
  passed. The probe was undone.
- **Gate.** `npm run test -w @tool/atlas-builder` 35 of 35, `npm run typecheck` exit 0, and the full `npm run check`
  passed once at the end (typecheck, lint, format, conventions, every workspace's tests). Run in a fresh cloud
  checkout on Node 26.15.0; brief-board was not available there.

**Owner steps:** none needed. MateQuest's client serves `index.json` from `public/`, so the new hashes go out with the
next MateQuest client deploy; the pixels are the same, so there is no reason to deploy for this alone.
