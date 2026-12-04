---
summary: MateQuest's balance yardstick: a simulated player (seeded runs, a chance of a right answer per class, a fixed way of choosing) that reports win rate and where runs end, how to run it, and today's table. Briefs 43-45 add after-tables here.
updated: 2026-12-04
---

# MateQuest balance

No real player's run is recorded (the players are 6 to 10 years old). A simulated player stands in: it plays seeded
runs through the sim's public commands and reports how they end. Code:
[simulated-player.ts](../../games/mathquest/sim-core/src/balance/simulated-player.ts), always-on check in
`simulated-player.test.ts` beside it. Tests only; no game rule changed.

## What the player does

- **Profile**: a chance of a right answer per class (grade). `classIChild` I 0.9, II 0.6, III 0.3, IV 0.1;
  `classIIChild` 0.95, 0.9, 0.6, 0.3; `classIVChild` 0.9 at every class. The roll uses its own `Rng`, forked from the
  run seed with the label `player`, so it never moves the sim's draws.
- **Policy**: `alwaysAttack`; `careful` (Vindecă below 40% of max PS, else Atacă).
- **Fixed**: the first reachable node in id order, except a reachable rest node when PS is below half; the first
  level-up and loot offer; no lifelines; the teach card acknowledged at once. At a rest node: heal below 60% of max PS,
  train otherwise.
- **Output** per batch: runs, wins, win rate, and how many runs ended on each map row (row 6 is the boss: a run that
  ends there either won or lost to the boss, so read wins beside it).

## Run it

- `npm run test -w @mathquest/sim-core` runs the small check (100 seeds give the same summary twice; the `careful` win
  rate at flat accuracies 0.5, 0.8, 1.0 does not fall as accuracy rises).
- `npm run balance -w @mathquest/sim-core` prints the full table (200 seeds, seeds 1 to 200, every preset and policy).
  It simulates many runs: on a shared machine start it through the heavy-command lock.

## Today's table

Run on the sim at commit a5c19b06 (the player and the script are test-side, so the sim is unchanged), 2026-12-04.

| profile | policy | runs | wins | win rate | ended on row 0 / 1 / 2 / 3 / 4 / 5 / 6 |
| --- | --- | --- | --- | --- | --- |
| classIChild | alwaysAttack | 200 | 0 | 0.0% | 5 / 107 / 42 / 36 / 9 / 1 / 0 |
| classIChild | careful | 200 | 0 | 0.0% | 11 / 130 / 38 / 18 / 3 / 0 / 0 |
| classIIChild | alwaysAttack | 200 | 0 | 0.0% | 1 / 46 / 63 / 41 / 18 / 25 / 6 |
| classIIChild | careful | 200 | 0 | 0.0% | 3 / 32 / 11 / 59 / 27 / 63 / 5 |
| classIVChild | alwaysAttack | 200 | 15 | 7.5% | 5 / 51 / 60 / 19 / 17 / 14 / 34 |
| classIVChild | careful | 200 | 134 | 67.0% | 11 / 30 / 12 / 5 / 3 / 3 / 136 |

Reading it: a child who answers class IV problems at 0.9 wins two runs in three when careful and almost never when
only attacking, so healing matters. Class I and class II profiles never win a run; class II profiles reach the boss
(row 6) only in a few runs. The number briefs 43 to 45 should watch is the `classIVChild` and `classIIChild`
win rate under `careful` (today 67.0% and 0.0%), and where `classIIChild` runs end.

## After-tables

Briefs 43 to 45 add theirs below, with the commit they ran on.
