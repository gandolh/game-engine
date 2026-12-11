# Task 59: The block number reads against the sky

**Depends on:** Nothing. It edits `combat-fx.ts`, which [brief 56](56-mathquest-loses-its-import-cycles-and-its-source-assertions.md) may touch for assertions; either order works.

**Builder:** Sonnet. A colour constant and its tests.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Why

The board question on [brief 39](39-mathquest-hits-that-land.md): the block number (`◆ N`, the Scut's
stopped damage and a raised guard) is drawn in `MATE_PAL.skyBlue`, which is the sky's own fill
(`games/mathquest/client/src/ui/combat-screen.ts:548-549`), so it reads only by its ink outline. The owner, 2026-12-11:
give it "the MATE_PAL colour with the best contrast against the sky".

## The numbers

Contrast is the WCAG ratio, `(L1 + 0.05) / (L2 + 0.05)` on relative luminance, of each `MATE_PAL` colour
(`games/mathquest/client/src/render/mate-palette.ts:10`) against `skyBlue` `#4d9be6`, computed on 2026-12-11:

| Colour | Hex | Contrast with the sky |
|---|---|---|
| `black` | `#2e222f` | **5.16** |
| `bark` | `#45293f` | 4.35 |
| `navy` | `#323353` | 4.12 |
| `ink` | `#3e3546` | 3.96 |
| `woodDark` | `#6e2727` | 3.60 |
| `white` | `#ffffff` | 2.94 |
| `plum` | `#6b3e75` | 2.78 |
| `yellow` | `#fbff86` | 2.76 |

The rest are below 2.8 (`skyBlue` itself is 1.0). The winner is **`MATE_PAL.black`**, and it is the only one that clears
4.5 for text; the nearest is `bark` at 4.35.

## What to do

1. In `games/mathquest/client/src/ui/combat-fx.ts`, the four block popups (lines 141, 144, 154 and 159) use `MATE_PAL.skyBlue`.
   Give them one named constant, `BLOCK_NUMBER_COLOR = MATE_PAL.black`, so the next change is one line.
2. The outline stays as it is (`MATE_PAL.ink`, drawn in `combat-screen.ts`, `NUMBER_OUTLINE`, line 453). It is 1.3 to 1
   against `black`, so it no longer separates the number from anything: the number reads by its own 5.16 against the
   sky, and the outline only thickens it. Do not change the outline or add a light one: that is a look call the owner did
   not make.
3. The other uses of `skyBlue` stay (the block labels under the HP bars on the panel, `combat-screen.ts:48,134,151`, and
   the sky itself): only the floating number changes.
4. Update the colour assertions in `combat-fx.test.ts` (lines 276, 286, 288) to the constant.
5. One look in the dev server, as brief 39's step 5 did: fight with a Scut and a creature that hits, read the `◆ N`
   number over the sky, and say in the outcome what you saw (is it still clearly a block number next to the yellow `-N`
   and the red `-N`? A dark number is a change of meaning from "blue is block"; if it reads as a shadow or a mistake
   rather than a number, write that down for the owner instead of choosing another colour).
6. Corpus: [mathquest-ui.md](../../wiki/mathquest-ui.md) line 132-133 says "sky blue (block), each with an ink outline":
   it says the block number is dark (`MATE_PAL.black`, 5.16 against the sky) and why.

## Files you own

- `games/mathquest/client/src/ui/combat-fx.ts` and `combat-fx.test.ts`.
- Corpus: the outcome, [log.md](../../log.md), `wiki/mathquest-ui.md`.

## Acceptance

- [ ] The four block popups take their colour from one constant that is `MATE_PAL.black`; no other `skyBlue` use changed.
- [ ] `combat-fx.test.ts` passes with the new colour, and `combat-screen.test.ts` passes unchanged.
- [ ] Every colour still comes from `MATE_PAL` (the palette guard test passes).
- [ ] The browser look is done and its result is in the outcome.
- [ ] `npm run check` exits 0 (it keeps going after a failure; read the whole output), and `bash corpus/lint.sh` passes.

## Owner steps

None. Nothing changes in the games' behaviour, so these ride along with the next deploy of each game.

## Tried and held back (2026-12-11)

Built as written and looked at in the dev server; the code was not kept, because the number came out harder to read than
today's. "The outline only thickens it" (step 2) is wrong: the ink outline also fills the holes inside the digits, so a
black `8` or `6` becomes a dark block. At 1280x800 the digit is 8 px wide and its holes are 2 px.

| Number | What it looks like on the sky |
|---|---|
| Today: `skyBlue` + ink outline | An outlined digit with no fill. Readable, pale |
| This brief: `black` + ink outline | A dark block; `8` and `6` are told apart only up close |
| `black`, no outline | Readable, thin, the only number in the fight without an outline |
| `white` + ink outline | The clearest, and drawn like the yellow, red and green numbers |

`white` is 2.94 against the sky, but the edge that has to show is the ink outline (3.96) and then the fill against that
outline, where white is 11.6 and black 1.3. Ranking the fills against the sky measured the wrong pair.

**For the owner:** `white` with the outline (recommended), `black` without it, or leave it as it is. With an answer this is
one constant in `combat-fx.ts` and its tests; `black` without the outline also needs a condition in `combat-screen.ts`.

## Outcome (2026-12-11)

Built in c6f8b478 with the owner's pick. The first try (black, as written above) was held back: see "Tried and held back". Asked in the session on 2026-12-11 with the four-way comparison, the owner picked **white with the ink outline** (the recommendation).

- `combat-fx.ts` has `BLOCK_NUMBER_COLOR = MATE_PAL.white`; the four block popups use it. No other `skyBlue` use changed (the panel's block labels, the guard and subtraction tells, the sky).
- `combat-fx.test.ts` asserts the constant in its five places, pins it to `MATE_PAL.white`, and its three test titles say white instead of sky blue. `combat-screen.test.ts` passes unchanged; the palette guard passes.
- **Look:** the white variant was rendered in the dev server during the first try (1280x800, a fight with a Scut and a creature that hits; shots in a scratch folder outside the repo). The `◆ 6` reads clearly over the sky, outlined like the yellow `-N` and the red `-N`, and still reads as a block number beside them; an older `◆ 8` fading out turns grey as it goes. Not looked at again after the commit: the change is the same constant.
- `wiki/mathquest-ui.md` says the block number is white and why black lost.

**Checks run:** `npm run check` (exit 0: typecheck, lint, format, conventions, tests), `bash corpus/lint.sh`. **Checks skipped:** none. **Owner steps:** none; it rides along with the next deploy of each game.
