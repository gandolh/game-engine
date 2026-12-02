# Task 44: MateQuest's charms trigger on a right answer

**Origin:** [the Dead Cells and Slay the Spire research](../../wiki/research-dead-cells-and-slay-the-spire.md) of
2026-12-02, pattern 7.

**Builder:** Opus. New item rules inside combat, with a balance bar.

**Depends on:** brief 42 (the simulated player measures the change). It edits `combat.ts`, `combat-screen.ts` and
`strings.ts` after brief 43 if that is built; built together, they go in number order.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Slay the Spire's relics last the whole run, and many fire on an event with a visible counter: one makes every 10th
attack deal double, another heals 6 after each fight. Elites always drop one. Because rewards differ in kind, a pick
of three is a real choice.

MateQuest has the pick of three (`rollLoot` in `games/mathquest/sim-core/src/run/loot.ts`, skipped with
`chooseLoot(-1)`), but every item is a flat stat bonus (`+2 Atac`) or lifeline charges, so the three offers differ
only in size. The pillar says solving is the action, so the triggers here are solving events: a right answer, the
first right answer of a fight, a right answer after a miss.

## Decisions

All settled. None of them is open.

- **Five charms**, an optional `charm` field on `Item` (with `bonus: {}`), defined in a new
  `games/mathquest/sim-core/src/run/charms.ts`. Name and rule, Romanian then English:

  | Charm | Name | Rule |
  |---|---|---|
  | `fourth-double` | `Ban de argint` / `Silver Coin` | `Al 4-lea răspuns bun: dublu` / `Every 4th right answer: double` |
  | `first-strong` | `Mărțișor` / `Spring Token` | `Primul răspuns bun din luptă: +4` / `First right answer each fight: +4` |
  | `mend-on-solve` | `Fir de busuioc` / `Basil Sprig` | `Fiecare răspuns bun: +1 PS` / `Each right answer: +1 HP` |
  | `shield-mends` | `Fir roșu` / `Red Thread` | `Scut reușit: și +2 PS` / `Landed Shield: also +2 HP` |
  | `comeback` | `Apă vie` / `Water of Life` | `După o greșeală, următorul bun: +4` / `After a miss, the next right answer: +4` |

- **What "+4" and "double" act on:** the landed action's amount (Atacă damage, Vindecă healing, Scut block). Order:
  the amount with stat bonuses, then every `+4`, then the doubling. The two healing charms heal after the action,
  capped at max PS.
- **What counts.** A right answer counts; a lifeline skip doesn't (it isn't a solve). `fourth-double`'s count runs
  across the whole run, never resets on a miss, and doubles the answer that brings it to 4 (then starts again at 0).
  `comeback` arms on a miss and fires on the next right answer, in the same fight or the next.
- **The run owns the counters.** `CombatOpts` takes the owned charms and the count and the armed `comeback` in;
  `CombatResult` hands them back out; `newRun` clears them.
- **Where charms come from.** Elite loot always has one charm the player doesn't own among its three offers. Common
  loot has one with chance 0.2. The charm comes from `rng.fork("charm")`. The player can still skip. An owned charm
  is never offered again.
- **What the screens show.** The loot card shows a charm's rule where an item's bonus goes (`MATE_PAL.cyan`). While
  `Ban de argint` is owned, the combat screen shows its count under the hero's block: `Ban de argint ${n}/4` /
  `Silver Coin ${n}/4`. Other charms show nothing in combat: the bigger number is the signal.
- **The simulated player** takes the first offer as before, so the balance table measures charms as they fall.
- **The bar it must clear** (brief 42's `npm run balance`, 200 seeds): with `careful`, for both `classIIChild` and
  `classIVChild`, the win rate rises by no more than 15 points against the table before this brief. Charms should help, not turn the run into a
  walk. If it rises more, lower the common-loot chance (and only that) until it doesn't.
- **Names.** The names are MateQuest's own, from Romanian folk tradition (a silver coin, the spring mărțișor, basil,
  the red thread against the evil eye, the water of life). A search of both games' wikis on 2026-12-02 found none of
  them as an item.
- **Text rules.** Inside the canvas font's glyph set, comma-below diacritics, no em dash
  ([ai-tells.md](../../wiki/ai-tells.md)).

## Files you OWN

- `games/mathquest/sim-core/src/run/charms.ts` (new), `run/loot.ts`, `combat/combat.ts`, `combat/types.ts`,
  `sim-bootstrap.ts`, `snapshot-builder.ts`, and their tests
- `games/mathquest/client/src/ui/loot-screen.ts`, `ui/combat-screen.ts`, `strings.ts`, and their tests
- Corpus: `wiki/mathquest-balance.md` (the after-table), the loot row of
  [mathquest-overview.md](../../wiki/mathquest-overview.md) (charms that fire on solving), the outcome, `log.md`, the
  brief-44 row of [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md)

## Files you must NOT touch

- The existing items, their bonuses and the blueprint items.
- Hero and creature numbers.

## Steps

1. Run `npm run balance -w @mathquest/sim-core` before your first change and keep the table.
2. Sim: the charms, their triggers and the run's counters. Tests per charm, including the order of `+4` and doubling,
   the count crossing fights, a skip that doesn't count, `comeback` armed across a fight, and elite loot always
   holding one unowned charm.
3. Client: the loot card's rule line, the combat count, both locales; `MIN_VIEWPORT` tests for the loot card with the
   longest rule and the combat screen with the count showing.
4. The balance run, the bar, and the tables on `mathquest-balance.md`.

## Acceptance

- [ ] The sim and client tests pass, the new ones included; both screens fit `MIN_VIEWPORT`.
- [ ] The balance bar above holds, with both tables on `mathquest-balance.md`.
- [ ] `npm run check` exits 0, and `bash corpus/lint.sh` passes.

## Owner steps

- From the vps-deploy checkout: `node cli.ts mathquest deploy`. Then play until a charm is offered, take it, and see
  it fire.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs after a short research. The five
  charms, their names and numbers, where they drop and the balance bar are the controller's calls.
