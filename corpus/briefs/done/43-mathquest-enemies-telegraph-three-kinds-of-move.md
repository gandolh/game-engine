# Task 43: MateQuest's creatures telegraph three kinds of move

**Origin:** [the Dead Cells and Slay the Spire research](../../wiki/research-dead-cells-and-slay-the-spire.md) of
2026-12-02, pattern 6.

**Builder:** Opus. A rule change in combat with a balance check before and after.

**Depends on:** brief 42 (the simulated player measures the change). It edits `combat-screen.ts` after brief 39 and
`strings.ts` after briefs 40 and 41 if those are built; built together, they go in number order.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Slay the Spire shows an icon over each enemy for its next move: an attack in seven damage tiers, defend, buff,
debuff, their pairs, or unknown. The icon turns each turn into a small puzzle: block the big hit, attack through a
defend turn.

MateQuest has the telegraph and it decides nothing. Every creature only attacks, for `intentBase + rng.int(0,
intentRoll)` (`games/mathquest/sim-core/src/combat/logic.ts`, `run/enemies.ts`). `Rng.int`'s upper bound is exclusive,
so hits are 5 to 8 in common fights and 5 to 7 for elites and the boss. Shield blocks 8 and Heal heals 8
(`combat/constants.ts`), so Shield always stops the whole hit and the number never changes which action is right. The
label (`games/mathquest/client/src/ui/combat-screen.ts:233`) is also blank while the child solves. `EnemyView.block`
exists and is always 0.

## Decisions

All settled. None of them is open.

- **Three kinds of move.** `IntentKind = "strike" | "heavy" | "guard"`. `EnemyView` gains `intentKind`; `intent`
  stays the amount, so existing readers keep working.
  - strike: today's hit, `intentBase + rng.int(0, intentRoll)`;
  - heavy: a strike roll plus `HEAVY_EXTRA` = 5;
  - guard: no hit; the creature gains `GUARD_BLOCK` = 6 block.
- **A learnable cycle per kind**, on `EnemyArchetype.intentCycle`: common `strike, strike, heavy`; elite `strike,
  guard, heavy`; boss `strike, heavy, guard, strike`. Each fight starts at a position drawn from
  `rng.fork("intent-start")`, then steps through the cycle in order.
- **Creature block** works like the hero's, mirrored. A guard sets the creature's block. Atacă's damage goes through
  that block first; whatever is left of it ends when the creature's next turn starts.
- **Results.** A guard turn reports a new `EnemyResult`, `{ kind: "enemy_guard"; block }`. A landed Atacă reports
  `blocked` (the part the creature's block stopped) beside `amount`.
- **The label shows in every phase while the creature lives** (`await_action`, `await_answer`, `teach`), with an icon,
  the number and one word. Romanian, then English: `† ${n} lovitură` / `† ${n} hit` in `MATE_PAL.gold`, `★ ${n}
  lovitură grea` / `★ ${n} heavy hit` in `MATE_PAL.red`, `◆ ${n} apărare` / `◆ ${n} guard` in `MATE_PAL.skyBlue`.
  The creature's block shows under its HP bar as `◆ ${block}`, like the hero's.
- **Cues.** A guard: `${name} se apără (◆ ${n})` / `${name} guards (◆ ${n})`. An Atacă into block: `Lovitură!
  -${amount} (${blocked} blocat)` / `Hit! -${amount} (${blocked} blocked)`, the shape the hero's blocked hit already
  uses.
- **If brief 39 is built,** a guard plays no recoil and raises `◆ N` over the creature in `MATE_PAL.skyBlue`.
- **The simulated player** gains an `intentAware` policy: Scut against heavy; against guard, Vindecă when PS is at
  most max minus 8, else Atacă; against strike, the `careful` rule.
- **The bar it must clear** (brief 42's `npm run balance`, 200 seeds): with `classIIChild` and `classIVChild`,
  `intentAware` wins at least as often as `careful` (the telegraph now matters), and `careful` loses no more than 10
  points of win rate against today's table (the children who ignore it aren't punished for it).
- **Text rules.** Inside the canvas font's glyph set, comma-below diacritics, no em dash
  ([ai-tells.md](../../wiki/ai-tells.md)).

## Files you OWN

- `games/mathquest/sim-core/src/combat/` (types, constants, logic, combat), `run/enemies.ts`, `balance/`, and their
  tests
- `games/mathquest/client/src/ui/combat-screen.ts`, `strings.ts`, `ui/combat-fx.ts` if brief 39 is built, and their
  tests
- Corpus: `wiki/mathquest-balance.md` (brief 42 creates it; add the after-table), the core-loop row of
  [mathquest-overview.md](../../wiki/mathquest-overview.md) (creatures telegraph a strike, a heavy strike or a
  guard), the outcome, `log.md`, the brief-43 row of
  [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md)

## Files you must NOT touch

- Hero numbers: `ATTACK_DAMAGE`, `HEAL_AMOUNT`, `SHIELD_BLOCK`, `WARRIOR_MAX_HP`.
- Creature HP, names, titles and sprites.

## Steps

1. Run `npm run balance -w @mathquest/sim-core` on the commit before your first change and keep the table.
2. Sim: the kinds, the cycle, creature block, the results. Tests: each kind's amount, the cycle order from a drawn
   start, a guard's block absorbing an Atacă and ending on the creature's next turn, a heavy hit against Scut.
3. Client: the label in every phase, the creature's block, the cues, both locales; a `MIN_VIEWPORT` test with the
   longest label (`★ 13 lovitură grea`) and a block showing.
4. The `intentAware` policy, then the balance run. If the bar isn't met, change `HEAVY_EXTRA` or `GUARD_BLOCK` (and
   only those) until it is, and say so in the outcome.
5. Write the before and after tables into `mathquest-balance.md`.

## Acceptance

- [ ] The sim and client tests pass, the new ones included; the combat screen fits `MIN_VIEWPORT`.
- [ ] The balance bar above holds, with both tables on `mathquest-balance.md`.
- [ ] `npm run check` exits 0, and `bash corpus/lint.sh` passes.

## Owner steps

- From the vps-deploy checkout: `node cli.ts mathquest deploy`. Then play a fight and check that `★` reads as "use
  Scut now" without being told.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs after a short research. The three
  kinds, the cycles, the numbers, the words and the balance bar are the controller's calls.

## Outcome

Built 2026-12-05. `IntentKind` (`strike`, `heavy`, `guard`), `EnemyArchetype.intentCycle` with a start drawn from
`rng.fork("intent-start")`, creature block that an Atacă goes through first and that ends when the creature's next
turn starts, `EnemyResult` `enemy_guard`, and `blocked` on a landed Atacă. The client shows the label in every phase
with an icon, the number and one word in its colour, the creature's block under its HP bar, both cues in both
locales, and brief 39's effects: a guard raises `◆ N` over the creature with no recoil; an Atacă into block shows
what got through and what the block took. The simulated player gains `intentAware`.

**Deviation (owner's call, 2026-12-05).** The bar could not be met with `HEAVY_EXTRA` and `GUARD_BLOCK` alone: the
brief's numbers cut classIVChild + `careful` from 67.0% to 7.5%, and a sweep of both constants found no pair that
kept `careful` within 10 points while `intentAware` beat it. Asked, the owner chose to lower every creature's
`intentBase` from 5 to 3 and set `HEAVY_EXTRA` to 6 (`GUARD_BLOCK` stays 6). Common strikes are now 3 to 6 and heavy
hits 9 to 12; elites and the boss strike 3 to 5 and hit 9 to 11. After: classIVChild `careful` 63.0%, `intentAware`
74.0%; classIIChild 0.0% and 0.5%. Both tables and the sweep are on
[mathquest-balance.md](../../wiki/mathquest-balance.md). A test pins the three numbers.

Smaller calls: the `MIN_VIEWPORT` test keeps the brief's `★ 13 lovitură grea`, one wider than the longest label the
new numbers can show. Brief 42's `bench.test.ts` walker learned the rest screen (`choose-rest`) so its 40 steps stay
in fights; the sim-bootstrap driver finishes a creature it can kill instead of healing into heavy hits forever.

- **Commits:** 5812057 (the code), and this close.
- **Checks run:** `npm run check` (exit 0), `bash corpus/lint.sh`, the MateQuest sim-core and client suites, `npm run
  balance -w @mathquest/sim-core` at 3bf77a0 and at 5812057.
- **Checks skipped:** `npm run gates` (build, the startup smokes and pack-smoke): MateQuest has no startup smoke, and
  the engine is unchanged.
- **Owner steps:** from the vps-deploy checkout, `node cli.ts mathquest deploy`, then play a fight and check that `★`
  reads as "use Scut now" without being told.
