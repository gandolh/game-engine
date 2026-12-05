---
summary: What MateQuest can borrow from Dead Cells and Slay the Spire (brief 37, research only). What it already has, eight judged patterns with a verdict each (a new seed per visit, hits that land, the unlock moment, rest or train, simulated players for balance, intents that change the right move, charms that trigger on a right answer, the run's class picked at the start), the misfits and why; the eight became briefs 38-45.
updated: 2026-12-05
---

# Research: what MateQuest can borrow from Dead Cells and Slay the Spire

[Brief 37](../briefs/done/37-research-what-matequest-can-borrow-from-dead-cells-and-slay-the-spire.md), read on
2026-12-02 against `main` at `0b8b1dff`. Every pattern is judged against MateQuest's pillar (solving the problem is
the action) and its players (grades I to IV, ages about 6 to 10). A pattern that adds reading, twitch timing or a
punishing loss doesn't fit, whatever it does for adults.

**Patterns only.** This page and its briefs take mechanics, structure and feel. No name, art, character, music,
item or level layout from either game comes into the repo. MateQuest keeps its Romanian-folklore theme, its words and
the Resurrect 64 palette.

## Verdict

MateQuest already took the right half of Slay the Spire: a telegraphed hit, a real HP bar, a branching map and a pick
of three. It took them thinly. The telegraph never changes which action is right, the three rewards differ only in
size, and every child climbs to a class IV boss. Dead Cells adds two things the game lacks entirely: hits you can
feel, and an unlock you see happen. Eight patterns, all small to medium, each a brief (38 to 45). The first one is
the plainest: every visit starts on the same seed.

## What MateQuest already has

| Pattern | From | Where it is today |
|---|---|---|
| A telegraphed enemy hit and a real HP bar | Slay the Spire | [`combat.ts`](../../games/mathquest/sim-core/src/combat/combat.ts) `runEnemyTurn`, [`combat-screen.ts:233`](../../games/mathquest/client/src/ui/combat-screen.ts). Weak, see 6 |
| A branching map shown whole, with a legend | Slay the Spire | [`map.ts`](../../games/mathquest/sim-core/src/run/map.ts) `generateMap`, [`map-screen.ts`](../../games/mathquest/client/src/ui/map-screen.ts) |
| Pick one of three rewards (MateQuest adds a skip) | Slay the Spire | [`loot.ts:66`](../../games/mathquest/sim-core/src/run/loot.ts) `rollLoot`, `chooseLoot(-1)` in [`sim-bootstrap.ts:290`](../../games/mathquest/sim-core/src/sim-bootstrap.ts). Weak, see 7 |
| Soft death that keeps the unlocks | Dead Cells | `newRun` in `sim-bootstrap.ts` resets the run and keeps the mastery store |
| Unlocks that join the loot pool | Dead Cells | `BLUEPRINTS`, `blueprintItemsFor` in [`mastery.ts`](../../games/mathquest/sim-core/src/run/mastery.ts). Silent, see 3 |
| The input is never the challenge | Dead Cells | keypad and multiple choice, the teach card and re-queue in `combat.ts`, three lifelines |

**Locked rows that aren't built.** The overview's table lists Archer and Mage companions, damage scaled by difficulty
and speed, gold, and five lifelines. The code has no companions, a flat `ATTACK_DAMAGE + mods.atk`, no gold, and three
lifelines (`hint`, `fifty`, `skip` in [`lifelines.ts`](../../games/mathquest/sim-core/src/run/lifelines.ts)). These
come from MateQuest's own design, not from the two games, so this page files nothing for them.

## The patterns

**1. A new seed for every run (both games).** Slay the Spire builds the map from the run's seed, fixed when the run
starts, and the same seed gives the same map. Dead Cells draws each biome's rooms afresh each run. Variety is what makes
a retry a new attempt. MateQuest posts `SEED = 1` on every page load and every language switch
([`main.ts:44,277,384`](../../games/mathquest/client/src/main.ts)). Runs inside one visit differ (`run:N` forks), but
every visit's first run has the same map, the same enemies and, on the same path, the same problems. *In MateQuest:*
the client draws a seed per visit, `?seed=N` replays one, and the bench keeps 1. A class II child who opens the game
each lesson meets a new first map instead of the same `34 + 21` on the same node. **Fits. Small, client only.
Brief 38.**

**2. Hits that land (Dead Cells).** Dead Cells' feedback copies fighting games: "a lot of particles, stop frames, slow
downs", and a critical hit freezes the game for one frame, then slows it for a few tenths of a second, with a blood
spray and its own sound (Bénard, 2017). Pichlmair and Johansen's survey calls this amplification. The result reads in
the bodies on screen, before any text. MateQuest's correct answer changes a text cue (`Lovitură! -8`) and an HP bar.
The scene is still: `drawScene` draws the same picture whatever happened. Farm has a juice module (shake as trauma
squared, capped at 3 px; popups) that MateQuest may not import. When an answer ends a fight, the same command closes
it, so the client never sees the killing blow in a combat snapshot. *In MateQuest:* the hero lunges, the struck creature
recoils and holds, tinted, for about 90 ms, a number rises (damage, healing, block in their own colours), and a heavy
hit shakes the scene a little. Nothing moves under `prefers-reduced-motion`. A class I child types 6 for `4 + 2` and
the creature jerks back under a rising `-8`. **Fits: no reading, no timing, and it rewards the solve itself. Small to
medium: the client, plus one snapshot field for the fight's last blow. Brief 39.**

**3. The unlock you see happen (Dead Cells).** A Dead Cells blueprint found in a run goes to the Collector at the next
biome change, where cells unlock it into the pool, a stop the player walks through. MateQuest unlocks a topic's item
at 15 correct answers (`foldTopicOutcomes`, `mastery.ts:90`) and elite fights at total mastery tier 2
(`ELITE_UNLOCK_TIER`, `mastery.ts:53`), and the client never says so: no client file names a blueprint. The run-over
screen lists tallies (`Adunare: 12/15 · Nivel 1`). *In MateQuest:* the run-over screen names what this run unlocked
and the nearest next unlock: `Încă 3 adunări corecte: Sabie de maestru`. A lost run then ends on progress, which is
what soft death needs. **Fits. Small. Brief 40.**

**4. Rest or train (Slay the Spire).** A rest site offers to heal 30% of max HP or to upgrade a card, one of the two.
The stop becomes a choice between now and later. A MateQuest rest node heals 20 by itself, no choice
(`sim-bootstrap.ts:173`, `REST_HEAL`). *In MateQuest:* the node asks `Odihnă: +N PS` or `Antrenament` (one level-up
pick). A class III child at 26 of 30 PS trains instead of wasting the stop. **Fits: one choice, two short labels.
Small. Brief 41.**

**5. Balance from measured runs (Slay the Spire's makers).** Mega Crit logged every run on a metrics server (pick
rates, cards in winning decks, damage taken per enemy) and changed cards and a boss from it (Game Developer, 2018).
MateQuest's players are children, so telemetry is out. The same questions can go to a simulated player: seeded runs
with a set accuracy per class and a fixed way of choosing actions. Today tests drive single runs (`driveCombat` in
`sim-bootstrap.test.ts`) and nothing reports a win rate. *In MateQuest:* a test-side module plays 200 seeded runs and
prints win rate and where runs end, for a child "right 90% at class I, 60% at II, 30% at III, 10% at IV". It is the
yardstick for briefs 43 to 45. **Fits as a test tool. Small, no player-facing change. Brief 42.**

**6. An intent that changes the right move (Slay the Spire).** An icon over each enemy shows its next move: an attack
in seven damage tiers, defend, buff, debuff, their pairs, or unknown. The icon turns a turn into a small puzzle: block
the big hit, attack through a defend turn. MateQuest shows the hit, weakly. Every enemy only attacks: `base +
rng.int(0, roll)` with an exclusive upper bound gives 5 to 8 for common fights and 5 to 7 for elites and the boss
([`enemies.ts`](../../games/mathquest/sim-core/src/run/enemies.ts)). Shield blocks 8 and Heal heals 8, so Shield
always stops the whole hit and the number never changes which action is right. The label is also blank while the
child solves. *In MateQuest:* each creature cycles through three moves: a strike (`†`), a heavy strike (`★`, 5 more)
and a guard (`◆`, blocks part of the next Atacă), shown in every phase with one word. A class II child sees
`★ 12 lovitură grea`, picks Scut, solves `34 + 21`, and takes 4 instead of 12. **Fits: an icon, a number and a word.
Medium. Brief 43, after 42.**

**7. Charms that trigger on a right answer (Slay the Spire's relics).** Relics last the run, and many fire on an event
with a visible counter: every 10th attack deals double, or heal 6 after each fight. Elites always drop one. Because
rewards differ in kind, a pick of three is a real choice. MateQuest has the pick of three, weakly: each item is a flat
stat or lifeline charges, so the offers differ only in size. *In MateQuest:* five charms fired by solving: every 4th
right answer counts double, the first right answer in a fight +4, each right answer heals 1, a landed Scut heals 2,
and after a miss the next right answer +4. Elite loot always holds one. With `Apă vie`, a class I child who misses
`9 - 4` sees the next right answer land 4 stronger. **Fits: the trigger is the pillar, and a rule is six words.
Medium. Brief 44, after 42.**

**8. The run's class, picked at the start (Slay the Spire's Ascension, Dead Cells' Boss Cells).** Beating Slay the
Spire's act 3 boss unlocks the next of 20 Ascension levels, and the player picks any unlocked level when a run
starts. Dead Cells' Boss Cells, earned the same way, are put in or taken out before a run, each adding difficulty.
The player sets the stakes and sees a ladder. MateQuest's rows are fixed at classes I, II, II, III, III, IV and the
boss at IV ([`map.ts:30-32`](../../games/mathquest/sim-core/src/run/map.ts)) for every child, so a first grader's run
ends on `10..99 × 10..99` and sums up to 4999. The locked design says the player chooses the difficulty. *In
MateQuest:* the run's top class (I to IV) is picked before the map; rows stop at it, elites sit one above, the boss
is at it, and a won class gets a `★`. All four are open from the start, since a class IV child must not grind class I.
Class IV gives today's map exactly. **Fits in its math form. The adult form, enemies that hit harder, makes losing
harsher and doesn't fit. Medium. Brief 45, after 42. It changes a locked row.**

## Not taken

- **Timed doors (Dead Cells).** A door between biomes locks if you arrive after 2 to 26 minutes. A clock makes the math
  a race for a 6-year-old. The overview's "scaled by speed" row isn't built either, and this research doesn't
  recommend building it.
- **Real-time combat (Dead Cells).** There reflexes are the challenge. Bénard's own rule, as GAME Watch reported
  it, is that the controls shouldn't be the challenge, and MateQuest keeps that rule.
- **Text events (Slay the Spire's unknown rooms).** A paragraph of story and a choice. Too much reading for classes I
  and II.
- **Losing what you carry (Dead Cells).** A blueprint not yet delivered is lost on death. MateQuest keeps everything a
  child learned, and should.
- **Shops and gold (Slay the Spire).** It needs an economy MateQuest doesn't have. Charms give the choice for less.
- **Mutations (Dead Cells).** Perks picked between biomes into three slots: the same shape as the level-up pick.
- **Choosing the next biome (Dead Cells).** The map already chooses the path, and zones by topic would let a child
  route around a weak topic.

## What became briefs

| Brief | Pattern | Size | Touches |
|---|---|---|---|
| [38](../briefs/done/38-mathquest-starts-each-visit-on-a-new-seed.md) | 1, a new seed per visit | small | client |
| [39](../briefs/done/39-mathquest-hits-that-land.md) | 2, hits that land | small to medium | client, one snapshot field |
| [40](../briefs/done/40-mathquest-shows-what-a-run-unlocked.md) | 3, the unlock you see | small | sim-core, client |
| [41](../briefs/done/41-mathquest-rest-or-train.md) | 4, rest or train | small | sim-core, client |
| [42](../briefs/done/42-mathquest-a-simulated-player-measures-balance.md) | 5, simulated players | small | sim-core tests |
| [43](../briefs/done/43-mathquest-enemies-telegraph-three-kinds-of-move.md) | 6, intents | medium | sim-core, client; built with strikes from 3 and a heavy hit 6 more ([balance](mathquest-balance.md)) |
| [44](../briefs/done/44-mathquest-charms-that-trigger-on-a-right-answer.md) | 7, charms | medium | sim-core, client; built as written |
| [45](../briefs/done/45-mathquest-the-player-picks-the-runs-class.md) | 8, the run's class | medium | sim-core, client, overview; built as written |

All eight deploy with `node cli.ts mathquest deploy` (the sim runs in the browser's Worker), except 42, which ships
nothing. Several share `strings.ts`, `combat-screen.ts`, `main.ts` or `sim-bootstrap.ts`; built together, they go in
number order.

## Sources

- Sébastien Bénard, [The level design of Dead Cells: a hybrid approach](https://deepnight.net/tutorial/the-level-design-of-dead-cells-a-hybrid-approach/)
  (Gamasutra 2017, republished 2020): a fixed world frame, hand-made rooms, a concept graph per biome.
- Joel Couture, [Designing each of the 50 weapons in Dead Cells to feel distinctive](https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive)
  (Game Developer, 2017-07-07): the stop frames, slowdowns and fighting-game references quoted above.
- Shunsuke Yasuda, [report of Bénard's GDC 2019 talk](https://game.watch.impress.co.jp/docs/news/1176126.html)
  (GAME Watch, 2019-03-23, Japanese): the controls shouldn't be the challenge; forgiving ledges, auto-aim.
- [How cheating and making player life easier helped Dead Cells shine](https://gamedeveloper.com/design/video-how-cheating-and-making-player-life-easier-helped-i-dead-cells-i-shine)
  (Game Developer, 2019-06-12) and [80.lv on its hidden tricks](https://80.lv/articles/dead-cells-hidden-tricks-that-make-the-game-feel-fair) (2019-05-08).
- Dead Cells wiki: [Blueprints](https://deadcells.wiki.gg/wiki/Blueprints), [Boss Stem Cells](https://deadcells.wiki.gg/wiki/Boss_Stem_Cells),
  [Mutations](https://deadcells.wiki.gg/wiki/Mutations), [time, killstreak and no-hit doors](https://deadcells.wiki.gg/wiki/Time,_killstreak_and_no-hit_doors).
- [How Slay the Spire's devs use data to balance their roguelike deck-builder](https://gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder)
  (Game Developer, 2018-02-27); Joel Couture, [Road to the IGF: Slay the Spire](https://www.gamedeveloper.com/disciplines/road-to-the-igf-mega-crit-games-i-slay-the-spire-i-) (2020-01-22): paths "add a lot of richness and depth".
- Slay the Spire wiki: [Intent](https://slaythespire.wiki.gg/wiki/Intent), [Rest Site](https://slaythespire.wiki.gg/wiki/Rest_Site),
  [Relics](https://slaythespire.wiki.gg/wiki/Relics), [Pen Nib](https://slaythespire.wiki.gg/wiki/Pen_Nib),
  [Ascension](https://slaythespire.wiki.gg/wiki/Ascension), [Map Locations](https://slaythespire.wiki.gg/wiki/Map_Locations),
  [Map Generation](https://slaythespire.wiki.gg/wiki/Map_Generation).
- Martin Pichlmair and Mads Johansen, [Designing game feel. A survey](https://arxiv.org/abs/2011.09201) (2020).

## Not verified

- Both GDC talks, Bénard's (2019, [video](https://www.youtube.com/watch?v=OfSpBoA6TWw)) and Anthony Giovannetti's
  "Slay the Spire: metrics driven design and balance" (2019), were read through the write-ups above, not watched.
- How the intent icons came about (Ars Technica's "War Stories" with Mega Crit) was found only in secondary coverage.
- Game Maker's Toolkit's "Why synergies are the secret to Slay the Spire's fun" and "Secrets of game feel and juice"
  were found by title; their transcripts weren't reachable.
