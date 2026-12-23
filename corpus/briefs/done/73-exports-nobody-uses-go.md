# Task 73: Exports nobody uses go

**Depends on:** none.

**Builder:** Sonnet: deletions with a check after each.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

Thirteen exported names in the games and the engine appear nowhere but in their own file. They go.

Found on 2026-12-22 by listing every export and searching the repo for its name, tests included:

- `engine/ui/src/text/glyphs/unscii16.ts`: `UNSCII16_WIDTH`, `UNSCII16_HEIGHT`
- `games/citadel/client/src/render/citadel-fx.ts`: `bobbedVillagerQuad`
- `games/citadel/client/src/render/quads.ts`: `VILLAGER_COLORS`
- `games/citadel/client/src/render/sprites/recipes/draw.ts`: `makeFort`, `crossOnTop`, `sailsX`, `awningStripes`
- `games/citadel/sim-core/src/systems/fire-system.ts`: `FIRE_BURN_TICKS`
- `games/farm/client/src/render/lights.ts`: `_TILE`
- `games/farm/sim-core/src/snapshot/observer-types.ts`: `FarmerRowEls`
- `games/hollow/client/src/render3d/humanoid.ts`: `AgentMaterialKey`
- `games/mathquest/sim-core/src/combat/constants.ts`: `ADDITION_ANSWER_MAX`

## Decisions

All settled. None is open.

- **Delete the code, or only the word `export`** where the same file uses the name.
- **A generated file is changed at its generator**, or left with a line in the outcome note.

## Files you OWN

- The files above

## Files you must NOT touch

- Any other file of the four games

## What to do

1. For each name, search the whole repo again, then delete.
2. Follow what becomes unused because of it, one level down.

## Acceptance

- None of the names is left, except where the file itself uses it.
- `npm run check` exits 0. Nothing to deploy.

## Outcome (2026-12-23)

- **Done.** The thirteen names are gone: the code where nothing else used it, or only the `export` line.
- **What went with them:** `FortPalette` (only `makeFort` took it), the `villagerQuad` import in `citadel-fx.ts` and the
  `TILE` import in `lights.ts`.
- **The glyph tables are generated**, so the change is in `engine/ui/tools/hex-to-glyphs.ts`. It writes both tables, so
  `UNSCII8_WIDTH` and `UNSCII8_HEIGHT` went too. Nothing used them.
- **Left:** `makeBuilding`, `chimney` and `banner` in Citadel's `recipes/draw.ts` have no callers either. They were not on
  the list and nothing here made them unused; only `Grid` is imported from that file.
- `npm run check` exits 0. Nothing to deploy. Commit: the one ending in `(brief 73)`.
