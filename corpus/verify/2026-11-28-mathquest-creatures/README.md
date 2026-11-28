# MateQuest's creatures redrawn (brief 14)

Each `<enemy>-<size>.png` is the combat scene with that enemy, **before on the left, after on the right**, at
1280x800 and 390x844. Today's hero is in every one.

- **How they are drawn.** [shots.ts](shots.ts) runs MateQuest's own `drawBattle` into a software surface, once with
  the recipes from before brief 14 ([before/](before/), copied from the commit before e8817c91) at the old scale
  `max(2, floor(u))`, once with the new ones as the client draws them. Rerun it from the repo root with
  `node_modules/.bin/tsx corpus/verify/2026-11-28-mathquest-creatures/shots.ts`.
- **How close to the game.** The before renders match brief 12's real 1280x800 screenshots in all but 15-18 of the
  192,512 pixels around each enemy, on the platforms' curved edges. The sky top and ground bottom are 24 and 676.1 at
  1280x800, and 24 and 448 at 390x844, read off [real-phone-390x844-zmeu-after.png](real-phone-390x844-zmeu-after.png),
  a real browser shot of the bench's first combat turn with the new art. The name panels and the command box are
  the screen's widgets, drawn after the scene, so the shots leave them out; the real phone shot has them.
- **Each enemy's HP** sets its size: 24 for the regular fights (Zmeu, Strigoi, Căpcăun), 26 for the elites
  (Muma Pădurii, Vârcolac, Balaur).

## Result

Written at the closeout, 2026-11-28. The owner looks at the pairs and says which creatures need another pass.
