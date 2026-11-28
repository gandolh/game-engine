# Task 14: MateQuest's combat sprites as pixel art

**Origin:** MateQuest's design page: "commission pixel art via the atlas-recipe pipeline once the
fun is confirmed". The game has been playable since 2026-07-23. The plan is
[frame-budget.md](../../wiki/frame-budget.md).

**Builder:** opus (pixel art, [routing.md](../../routing.md)).

**Depends on:** brief 12 (the creatures are recipes on an atlas) and brief 13 (which method draws
them).

## Context

After brief 12, the seven combat creatures are recipes ported from placeholder rectangles: blocky,
flat and unshaded. This brief redraws them as real pixel art, written by an agent straight into recipe
form: the method that won brief 13's blind trial for the 32 px strigoi (2026-11-28).

Today the combat screen draws its 26 px strigoi at 11×. A 32 px frame at 11× runs off the top at 1280×800,
so this brief settles the scale rule and the anchor. Brief 13's blind sheet used 8×.

The craft rules this repo already applies to Farm hold here too
([asset-pipeline.md](../../wiki/asset-pipeline.md), "Art direction"):

- a silhouette you can read in solid black;
- light from the top-left;
- hue-shifted shading ramps;
- selective outlines;
- small clusters, not single-pixel noise.

## Files you OWN

- `games/mathquest/atlas-recipes/` (the seven creature recipes and the allowlist)
- `games/mathquest/client/public/atlas/` (cooked output)
- `corpus/verify/<date>-mathquest-creatures/` (screenshots), and `corpus/` pages for this brief: the
  outcome, `log.md`, [mathquest-ui.md](../../wiki/mathquest-ui.md)

## Files you must NOT touch

- `games/mathquest/sim-core`, and the client's drawing code beyond a frame's size or anchor if a new
  drawing needs it.

## What to do

1. **Redraw the seven creatures** at 32 or 48 px, keeping each one's ground line and facing: the
   hero faces right, the enemies face left. Use the shared `MATE_PAL` colours with at least three
   shades per material. Each creature should read from its folklore.
2. **Check them** with brief 11's checks and the palette guard. Allowlist nothing new without a
   reason.
3. **Screenshots.** Take the combat screen with each enemy at 1280×800, plus a phone-sized
   390×844 view, under `corpus/verify/`.

## Acceptance

- Seven recipes pass the checks and the palette guard, and the atlas cooks.
- The verify folder holds the before and after screenshots for every enemy, at both sizes.
- `npm run check` exits 0, and `bash corpus/lint.sh` passes.

## Owner steps

- Look at the screenshots and say which creatures need another pass.
- Deploy: `node cli.ts mathquest deploy` from the vps-deploy checkout.

## Outcome

Built 2026-11-28 (e8817c91); waits on the owner's look. Seven new recipes in `games/mathquest/atlas-recipes/src/assets/`:
Făt-Frumos 22x32 (facing right, sword up, round shield), the Zmeu 40x26, the Balaur 34x30 (three heads), the Strigoi
32x32 (the agent's drawing from brief 13, the owner's pick), the Vârcolac 26x32, the Căpcăun 30x32 (one eye, a studded
club) and Muma Pădurii 24x34 (her staff lit), every enemy facing left. They were drafted with a throwaway shape
painter (three-step ramps lit from the top-left, then an outline pass: black on the bottom and right edges, each
part's own dark on the top and left) and revised by eye from renders in two passes. Each has its own frame size, so
brief 11's set checks never compare two creatures' heights; nothing new is allowlisted.

**The scale rule and anchor**, settled here: `frameScale(u, sprite)` in `client/src/ui/sprites.ts` draws a frame at
the largest whole scale that keeps it within its height in scene units (`HEIGHT_UNITS`, each creature's first
drawing's height), at least 2. At 1280x800 the Strigoi draws at 8 where it drew at 11. The ground shadows keep
`spriteScale(u)`. Each `ANCHOR_X` is the column between the creature's feet, so a tail or a staff doesn't move it.

Checks: `npm run check` passed (typecheck, lint, format, conventions, tests; the recipe package's 2 tests, the client's
4 sprite tests with a new one for `frameScale`, the atlas builder's 30 with the recipe checks); `npm run atlas --
mathquest` cooked 7 frames onto a 128x128 page, checked against Resurrect-64. Screenshots: before and after for
every enemy at 1280x800 and 390x844 in [verify/2026-11-28-mathquest-creatures/](../../verify/2026-11-28-mathquest-creatures/README.md),
drawn by the game's own `drawBattle` (the before renders match brief 12's real shots in all but 15-18 of 192,512
pixels), plus one real phone shot. Deviation: the shots are rendered, not played to each enemy; the phone's scene
bounds come from the real shot. On a phone the Zmeu's head sits behind the enemy's name panel, as the screen lays
the panel over the scene.
