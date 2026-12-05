---
summary: MateQuest's balance yardstick: a simulated player (seeded runs, a chance of a right answer per class, a fixed way of choosing) that reports win rate and where runs end, how to run it, brief 42's table, and the after-tables briefs 43-45 add (brief 43's: careful class IV 63.0%, intentAware 74.0%; brief 44's: 61.5% and 75.5%; brief 45's class rows: classIChild wins 57.0% at class I).
updated: 2026-12-05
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
- **Policy**: `alwaysAttack`; `careful` (Vindecă below 40% of max PS, else Atacă); `intentAware` (brief 43: Scut
  against a heavy hit; against a guard, Vindecă when PS is at most max minus 8, else Atacă; against a strike, the
  `careful` rule).
- **Fixed**: the first reachable node in id order, except a reachable rest node when PS is below half; the first
  level-up and loot offer (a charm included, when it falls first); no lifelines; the teach card acknowledged at once. At a rest node: heal below 60% of max PS,
  train otherwise.
- **Class**: a batch runs on the fixed ladder (no class record) or at a picked class (brief 45), one class per batch.
- **Output** per batch: runs, wins, win rate, and how many runs ended on each map row (row 6 is the boss: a run that
  ends there either won or lost to the boss, so read wins beside it).

## Run it

- `npm run test -w @mathquest/sim-core` runs the small check (100 seeds give the same summary twice; the `careful` win
  rate at flat accuracies 0.5, 0.8, 1.0 does not fall as accuracy rises).
- `npm run balance -w @mathquest/sim-core` prints the full table (200 seeds, seeds 1 to 200, every preset and policy).
  It simulates many runs: on a shared machine start it through the heavy-command lock.

## Brief 42's table

Run on the sim at commit a5c19b06 (the player and the script are test-side, so the sim is unchanged), 2026-12-04.
Re-run at 3bf77a0 on 2026-12-05 as brief 43's before-table: identical.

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

### Brief 43: creatures telegraph a strike, a heavy hit or a guard

Before: brief 42's table above (commit 3bf77a0). After, at commit 5812057, 2026-12-05:

| profile | policy | runs | wins | win rate | ended on row 0 / 1 / 2 / 3 / 4 / 5 / 6 |
| --- | --- | --- | --- | --- | --- |
| classIChild | alwaysAttack | 200 | 0 | 0.0% | 5 / 103 / 44 / 34 / 11 / 3 / 0 |
| classIChild | careful | 200 | 0 | 0.0% | 9 / 118 / 45 / 21 / 6 / 1 / 0 |
| classIChild | intentAware | 200 | 0 | 0.0% | 9 / 132 / 39 / 17 / 3 / 0 / 0 |
| classIIChild | alwaysAttack | 200 | 0 | 0.0% | 1 / 57 / 42 / 45 / 20 / 31 / 4 |
| classIIChild | careful | 200 | 0 | 0.0% | 2 / 42 / 11 / 67 / 30 / 43 / 5 |
| classIIChild | intentAware | 200 | 1 | 0.5% | 2 / 34 / 7 / 63 / 31 / 58 / 5 |
| classIVChild | alwaysAttack | 200 | 18 | 9.0% | 5 / 61 / 39 / 24 / 12 / 17 / 42 |
| classIVChild | careful | 200 | 126 | 63.0% | 9 / 42 / 12 / 6 / 2 / 2 / 127 |
| classIVChild | intentAware | 200 | 148 | 74.0% | 9 / 33 / 5 / 2 / 0 / 3 / 148 |

The bar held: `intentAware` wins at least as often as `careful` (classIVChild 74.0% against 63.0%, classIIChild 0.5%
against 0.0%), and `careful` lost 4.0 points (67.0% to 63.0%, inside the 10 allowed).

It held only with a third lever. The brief's numbers (strikes from 5, a heavy hit 5 more) cut classIVChild + `careful`
to 7.5% and `intentAware` to 10.0%: a heavy hit of up to 13 kills a child who heals below 12 PS. A sweep of
`HEAVY_EXTRA` 0 to 5 against `GUARD_BLOCK` 2 to 10 found no pair that met both halves of the bar: `careful` stays
within 10 points only at a heavy of 0 (63.0%), and `intentAware` beats it only from 3 (31.0% against 24.0%).
`GUARD_BLOCK` barely moved anything, because few runs reach an elite. Lowering every creature's strike base pays for
the heavy hit. The owner chose strikes from 3 and a heavy hit 6 more (2026-12-05); the other candidates were strikes
from 3 with 5 more (`careful` 76.5%, `intentAware` 83.0%) and strikes from 4 with 3 more (65.5%, 70.0%). Read with
care: 200 seeds give about 3.4 points of noise at these rates.

### Brief 44: charms that trigger on a right answer

Before: brief 43's after-table (commit 7f18571). After, at commit f8b3661, 2026-12-05:

| profile | policy | runs | wins | win rate | ended on row 0 / 1 / 2 / 3 / 4 / 5 / 6 |
| --- | --- | --- | --- | --- | --- |
| classIChild | alwaysAttack | 200 | 0 | 0.0% | 5 / 102 / 42 / 39 / 9 / 3 / 0 |
| classIChild | careful | 200 | 0 | 0.0% | 9 / 118 / 45 / 24 / 4 / 0 / 0 |
| classIChild | intentAware | 200 | 0 | 0.0% | 9 / 128 / 39 / 20 / 4 / 0 / 0 |
| classIIChild | alwaysAttack | 200 | 0 | 0.0% | 1 / 60 / 40 / 43 / 25 / 28 / 3 |
| classIIChild | careful | 200 | 0 | 0.0% | 2 / 46 / 12 / 61 / 23 / 50 / 6 |
| classIIChild | intentAware | 200 | 1 | 0.5% | 2 / 32 / 10 / 64 / 26 / 62 / 4 |
| classIVChild | alwaysAttack | 200 | 18 | 9.0% | 5 / 63 / 38 / 20 / 18 / 14 / 42 |
| classIVChild | careful | 200 | 123 | 61.5% | 9 / 45 / 12 / 5 / 4 / 1 / 124 |
| classIVChild | intentAware | 200 | 151 | 75.5% | 9 / 29 / 7 / 2 / 1 / 1 / 151 |

The bar held: with `careful`, classIIChild stayed at 0.0% and classIVChild moved 63.0% to 61.5%, far under the 15
points allowed, so the common-loot chance stays 0.2. The table barely moved because charms rarely reach the player
it measures: it takes the first offer, and the charm falls in any of the three places. In the classIVChild + `careful`
batch, 139 loot screens held a charm, 51 were taken, and 44 of 200 runs ended holding one. Those runs won 40 of 44
against 83 of 156 without, but a run that holds a charm survived long enough to be offered one, so that gap says little
about the charms. The -1.5 points are noise: the charm's own draw (`rng.fork("charm")`) moves every later loot draw.

### Brief 45: the player picks the run's class

Before: brief 44's after-table (commit f8b3661); the ladder rows are unchanged by this brief. After, at commit
63333ca, 2026-12-05, the class rows (`careful`, the class picked at the start):

| profile | class (careful) | runs | wins | win rate | ended on row 0 / 1 / 2 / 3 / 4 / 5 / 6 |
| --- | --- | --- | --- | --- | --- |
| classIChild | I | 200 | 114 | 57.0% | 9 / 45 / 17 / 7 / 4 / 4 / 114 |
| classIChild | II | 200 | 2 | 1.0% | 9 / 118 / 45 / 19 / 4 / 3 / 2 |
| classIChild | III | 200 | 0 | 0.0% | 9 / 118 / 45 / 24 / 4 / 0 / 0 |
| classIChild | IV | 200 | 0 | 0.0% | 9 / 118 / 45 / 24 / 4 / 0 / 0 |
| classIIChild | I | 200 | 164 | 82.0% | 2 / 20 / 8 / 5 / 0 / 1 / 164 |
| classIIChild | II | 200 | 125 | 62.5% | 2 / 46 / 12 / 6 / 4 / 3 / 127 |
| classIIChild | III | 200 | 30 | 15.0% | 2 / 46 / 12 / 61 / 23 / 21 / 35 |
| classIIChild | IV | 200 | 0 | 0.0% | 2 / 46 / 12 / 61 / 23 / 50 / 6 |
| classIVChild | I | 200 | 114 | 57.0% | 9 / 45 / 17 / 7 / 4 / 4 / 114 |
| classIVChild | II | 200 | 121 | 60.5% | 9 / 45 / 12 / 5 / 4 / 2 / 123 |
| classIVChild | III | 200 | 122 | 61.0% | 9 / 45 / 12 / 5 / 4 / 1 / 124 |
| classIVChild | IV | 200 | 123 | 61.5% | 9 / 45 / 12 / 5 / 4 / 1 / 124 |

The bar held: classIChild at class I wins 57.0% against 0.0% on the fixed ladder, and classIVChild at class IV is
the ladder's row exactly (123 wins, the same rows); an always-on test checks that equality over 40 seeds. A child who
picks their own class wins at a rate close to the one class IV children get at theirs (57.0%, 62.5%, 61.5%).

Two readings. A lower class is not easier for a child whose accuracy is flat: classIVChild wins less at class I
(57.0%) than at IV (61.5%), because a solve's XP grows with its class (`xpForSolve`), so a class I run levels up
less. And classIChild and classIVChild at class I give the same row: the simulated player starts each run with no mastery,
so elites (one class up) stay locked, a class I run asks only class I, and both profiles answer that at 0.9 with the
same draws.
