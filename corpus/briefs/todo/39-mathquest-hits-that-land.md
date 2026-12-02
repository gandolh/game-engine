# Task 39: MateQuest's hits land

**Origin:** [the Dead Cells and Slay the Spire research](../../wiki/research-dead-cells-and-slay-the-spire.md) of
2026-12-02, pattern 2.

**Builder:** Opus. The event detection has six paths through the sim's phases, one of them across the end of a
fight, and the feel needs one look in a browser.

**Depends on:** nothing. It edits `main.ts` (brief 38), `combat-screen.ts` (briefs 43 and 44) and `sim-bootstrap.ts`
(briefs 40, 41, 44 and 45); built together, they go in number order.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Dead Cells takes its hit feedback from fighting games: "a lot of particles, stop frames, slow downs", and a critical
hit freezes the game for one frame and then slows it for a few tenths of a second (Bénard, Game Developer, 2017). The
result of an action reads in the bodies on screen before any text.

In MateQuest a correct answer is the swing of the sword, and today it changes a text cue (`Lovitură! -8`) and an HP
bar. `drawScene` (`games/mathquest/client/src/ui/combat-screen.ts`) draws a still picture through `drawBattle`,
whatever happened. Farm has a juice module (`games/farm/client/src/main/juice.ts`: shake as trauma squared, capped at
3 px; floating popups), and no game may import another, so MateQuest gets its own small module with the same numbers.
Easing comes from `@engine/core/animation`. Nothing in the repo reads `prefers-reduced-motion` yet.

The sim resolves a correct answer and the enemy's reply in one step, so one snapshot carries both results. The client
plays them in order. When an answer ends the fight, the same command also closes it (`resolveCombatIfOver` in
`games/mathquest/sim-core/src/sim-bootstrap.ts`): the next snapshot is already the loot, level-up or run-over screen,
so the client never sees a combat snapshot in `won` or `lost`, and the killing blow's numbers are gone.

## Decisions

All settled. None of them is open.

- **Client, plus one snapshot field.** `RunView` gains `lastFight: { lastPlayer: PlayerResult; lastEnemy:
  EnemyResult } | null`: the final results of the fight that just ended, set in `resolveCombatIfOver` from the combat's
  last snapshot and cleared when the next node is chosen or a new run starts. No game rule changes.
- **What fires, read from two consecutive game snapshots** (a new pure function, `detectFxEvents(prev, next)`, where
  "results" are the combat snapshot's `lastPlayer`/`lastEnemy` while the fight goes on and `next.run.lastFight` once it
  has ended):
  - entering `teach`: the player's fizzle;
  - `turn` grew, or the fight ended, and the previous phase was `teach`: the enemy's hit only (the fizzle already
    played);
  - `turn` grew, or the fight ended, otherwise: the player's landed action, then the enemy's hit if the results hold
    one (a killing blow has none; a fatal hit is the enemy's);
  - a lifeline skip lands like a correct answer and follows the same rule.
- **The last scene stays for its effects.** When the mode leaves `combat`, the client keeps drawing the last combat
  scene for 700 ms to play the final events, then shows the next screen. A click or a key during that hold ends it at
  once.
- **The timeline** (`combat-fx.ts`, pure, driven by `performance.now()` from `main.ts`'s frame). The player's event
  starts at 0 ms, the enemy's at 450 ms.
  - Lunge: on a landed Atacă the hero moves 10 px toward the creature over 80 ms and back over 160 ms.
  - Recoil and hold: the struck sprite steps 6 px back at contact, holds for 90 ms tinted `MATE_PAL.salmon` (the sprite
    quad takes a tint), then eases back over 150 ms.
  - Shake: on a hit of 8 or more, trauma `min(1, amount / 12)`, displacement `trauma² × 3 px`, decaying to zero over
    250 ms.
  - Numbers, drawn at scale 2, rising 24 px over 700 ms and fading over the last 300 ms: damage to the creature `-N`
    in `MATE_PAL.yellow`, damage to the hero `-N` in `MATE_PAL.red`, healing `+N` in `MATE_PAL.green`, block `◆ N`
    in `MATE_PAL.skyBlue` (also for the part of a hit the Scut stopped). A fizzle shows no number; the teach card
    follows.
- **Reduced motion.** Under `prefers-reduced-motion: reduce` there is no lunge, recoil or shake. The tint hold and the
  numbers stay, fading in place without rising.
- **Input never waits during a fight.** The effects are cosmetic, and a new event replaces whatever is still playing.
  The only wait is the 700 ms hold after the last answer, and any click or key skips it.
- **Signatures stay callable.** `drawBattle` takes an optional trailing offsets-and-tints argument, so `card.ts` and
  the verify scripts under `corpus/verify/` keep working unchanged. `drawHero` and `ENEMY_SPRITE_DRAW` take an optional
  `tint`.
- **Words.** No new strings. The cue labels keep carrying the result in words, and the a11y mirror reads them.

## Files you OWN

- `games/mathquest/client/src/ui/combat-fx.ts` and `combat-fx.test.ts` (new)
- `games/mathquest/client/src/ui/combat-screen.ts`, `ui/sprites.ts`, `main.ts` (the frame time, the reduced-motion
  query and the hold), and their tests
- `games/mathquest/sim-core/src/sim-bootstrap.ts` and `snapshot-builder.ts` (the `lastFight` field only), and their
  tests
- Corpus: the outcome, `log.md`, the brief-39 row of
  [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md), and a short
  section on [mathquest-ui.md](../../wiki/mathquest-ui.md)

## Files you must NOT touch

- Any sim rule, and the rest of `games/mathquest/sim-core/`; `games/farm/`, `engine/`.
- `strings.ts`.

## Steps

1. Add `lastFight` to the snapshot, with tests: set after a won and a lost fight, `null` again on the next node and
   on a new run.
2. Write `detectFxEvents` and its tests: one per path above (correct, wrong then Mai departe, a killing blow, the
   hero's death after a correct answer, the hero's death after Mai departe, a skip), plus "no event when nothing
   changed".
3. Write the timeline and its tests: positions, tints, shake and numbers at chosen times, and the reduced-motion
   variant.
4. Wire it: `createCombatScreen` keeps the previous snapshot and the running timeline; `drawScene` and `drawFx` take
   the frame time; `main.ts` passes `performance.now()` and the `matchMedia` result, and holds the last scene.
5. Look at it once in the dev server (`npm run mathquest`): a correct Atacă, a Vindecă, a Scut against a hit, a wrong
   answer, a killing blow, and the same with reduced motion emulated. Stop the server afterwards.

## Acceptance

- [ ] The detection and timeline tests pass, and `combat-screen.test.ts` passes unchanged (the widget tree and the
      `MIN_VIEWPORT` fit don't move).
- [ ] Every colour comes from `MATE_PAL`; the palette guard test passes.
- [ ] The browser look in step 5 is done, with what was seen written in the outcome.
- [ ] `npm run check` exits 0, and `bash corpus/lint.sh` passes.

## Owner steps

- From the vps-deploy checkout: `node cli.ts mathquest deploy`. Then play one fight and say whether the hits feel
  right or need to be bigger or smaller.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs after a short research. The
  timings, sizes and colours are the controller's calls, copied from Farm's juice where Farm has one.
