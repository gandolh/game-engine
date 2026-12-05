# Task 45: the player picks the run's class

**Origin:** [the Dead Cells and Slay the Spire research](../../wiki/research-dead-cells-and-slay-the-spire.md) of
2026-12-02, pattern 8.

**Builder:** Opus. A change to a locked design row, a new run mode and a new stored record.

**Depends on:** brief 42 (the simulated player measures the change). It edits `sim-bootstrap.ts`, `main.ts`, the
worker, `run-over-screen.ts` and `strings.ts` after briefs 38, 40 and 41 if those are built; built together, they go
in number order.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Slay the Spire's Ascension and Dead Cells' Boss Cells are the same idea: beating the game opens a harder setting, and
the player picks the setting before a run. Slay the Spire lets the player pick any level already opened. The player
sets the stakes and sees a ladder of wins.

MateQuest's ladder is fixed for every child. The map's rows are classes I, II, II, III, III, IV and the boss node is
class IV (`ROW_BASE_GRADE` and `BOSS_NODE_GRADE`, `games/mathquest/sim-core/src/run/map.ts:30-32`). A first grader's
run therefore ends on `10..99 × 10..99` and sums up to 4999. The locked design
([mathquest-overview.md](../../wiki/mathquest-overview.md), Audience row) says the player chooses the difficulty and
the climb is "not forced". This brief brings the code to that row, in the shape of the two games' start-of-run pick.
The adult form of the pattern, where each level makes enemies hit harder, makes losing harsher for children and is
not taken.

## Decisions

All settled. None of them is open.

- **The run's top class.** `generateMap` takes `topClass: Grade`. A row's class is `min(ROW_BASE_GRADE[row],
  topClass)`, an elite is one above its row (clamped to IV, as today), and the boss is at `topClass`. `topClass` IV
  gives today's map exactly, draw for draw.
- **All four classes are open from the start.** A class IV child must not grind class I to reach their own work. A
  won class gets a `★`; nothing is locked.
- **A new run mode, `choose_class`,** and a command `chooseClass(cls)` with a worker message `choose-class`. The map is
  generated when the class is picked, from the same fork labels as today (`map` for the first run, `run:N` after), so
  a given seed and class IV give today's runs. `newRun` and a language switch lead to `choose_class`.
- **Without a class record the game is today's.** `MathquestSimOptions` takes an optional `classes` record. Without
  it, the sim boots straight onto a class IV map, as now, so existing tests don't move. The client passes one,
  except under `?bench`, which keeps today's game so its numbers stay comparable.
- **The record**, `{ last: Grade; won: Grade[] }`, rides in `RunView` as `classes`. Winning a run at class `c` adds
  `c` to `won`; picking a class sets `last`. The client stores it under a new key, `mathquest.classes.v1`, with a
  tolerant parser (anything malformed reads as `{ last: 1, won: [] }`). The mastery store, its version and its key
  don't change.
- **The card**, a new `games/mathquest/client/src/ui/class-screen.ts`. Romanian, then English: title `Alege clasa` /
  `Choose your class`; one line `Lupta finală e la clasa aleasă` / `The final fight is at the class you pick`; four
  buttons `Clasa I` to `Clasa IV` / `Class I` to `Class IV`, with ` ★` after a won class. Focus starts on `last`; a
  new player starts on I.
- **The next unlock (if brief 40 is built)** considers only topics the chosen class can ask (`TOPICS_FOR_GRADE` for
  classes up to `topClass`), so a class I run never points at multiplication.
- **The simulated player** takes a `topClass` per batch, and the balance table gains one row per class.
- **The bar it must clear** (brief 42's `npm run balance`, 200 seeds, `careful`): `classIChild` at class I wins more
  often than `classIChild` on today's fixed ladder, and `classIVChild` at class IV matches today's table exactly.
- **Text rules.** Inside the canvas font's glyph set, comma-below diacritics, no em dash
  ([ai-tells.md](../../wiki/ai-tells.md)).

## Files you OWN

- `games/mathquest/sim-core/src/run/map.ts`, `run/enemies.ts` (`BOSS_GRADE`), a new `run/classes.ts` (the record and
  its parser), `sim-bootstrap.ts`, `snapshot-builder.ts`, `index.ts`, `balance/`, and their tests
- `games/mathquest/client/src/ui/class-screen.ts` and its test (new), `main.ts`, `worker/sim-worker.ts`, `strings.ts`,
  and their tests
- Corpus: [mathquest-overview.md](../../wiki/mathquest-overview.md) (the Audience and Map rows, and the scope table's
  boss line), `wiki/mathquest-balance.md`, the outcome, `log.md`, the brief-45 row of
  [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md)

## Files you must NOT touch

- The problem generators and `TOPICS_FOR_GRADE`.
- Creature numbers, the elite unlock rule and the mastery store.

## Steps

1. Run `npm run balance -w @mathquest/sim-core` before your first change and keep the table.
2. Sim: `topClass` in the map, the mode, the command, the record. Tests: class IV equals today's map for several seeds;
   class I has no row above I except elites at II; the boss sits at the chosen class; a won run marks its class; the
   record's parser on good, partial and broken input; booting without a record is today's game.
3. Client: the card, the stored record, the routing in `main.ts` (boot, new run, language switch); a `MIN_VIEWPORT`
   test.
4. The balance run with the class rows, and the tables on `mathquest-balance.md`.
5. The overview's rows, so the design of record says what the game does.

## Acceptance

- [ ] The sim and client tests pass, the new ones included; the card fits `MIN_VIEWPORT`.
- [ ] The balance bar above holds, with the tables on `mathquest-balance.md`.
- [ ] `npm run check` exits 0, and `bash corpus/lint.sh` passes.

## Owner steps

- From the vps-deploy checkout: `node cli.ts mathquest deploy`. Then start a run at class I and one at class III, and
  win one to see its `★`.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs after a short research. Picking the
  class at the start, every class open, the `★`, the new storage key and the balance bar are the controller's calls.
  The change follows the locked Audience row ("chosen by the player", "not forced"); it doesn't reopen it.

## Outcome

Built 2026-12-05, as written. `games/mathquest/sim-core/src/run/classes.ts` holds the record (`{ last, won }`), its
tolerant parser (a bad `last` reads as I, bad `won` entries are dropped, anything broken is a new player's record),
`markClassWon` and the key `mathquest.classes.v1`. `generateMap` takes `topClass` (default `BOSS_GRADE`, so the fixed
ladder draws exactly as before); the run gains the `choose_class` mode and `chooseClass`, draws the map when the
class is picked from the same `map` / `run:N` forks, and marks the class won on a boss win. Without a record the sim
boots onto the fixed ladder. The next unlock looks only at the topics of the classes up to the chosen one. The client
adds the class card (`ui/class-screen.ts`, focus on `last`), the worker's `choose-class`, and the stored record in
`main.ts`; `?bench` sends no record. Checked in Chromium: the card shows, Enter picks the focused class, the map's rows
follow it, and a pick of class III stores `{"last":3,"won":[]}`.

Balance: classIChild at class I 57.0% against 0.0% on the ladder; classIVChild at class IV equals the ladder row
exactly. The class table is on [mathquest-balance.md](../../wiki/mathquest-balance.md).

Small calls: `nextBlueprintUnlock` in `run/mastery.ts` gained an optional topic list (the store, its version and its
key are unchanged). `RunView.classes` is `null` when the sim runs without a record. During `choose_class` the run's
map is empty (`EMPTY_MAP`).

- **Commits:** 63333ca (the code), cbbe2cc (a test's mode switch the new mode left short), and this close.
- **Checks run:** `npm run check` (exit 0), `bash corpus/lint.sh`, the MateQuest sim-core and client suites, `npm run
  balance -w @mathquest/sim-core` with the class rows, the class card in headless Chromium against `npm run
  mathquest`.
- **Checks skipped:** `npm run gates` (build, the startup smokes and pack-smoke): MateQuest has no startup smoke, and
  the engine is unchanged.
- **Owner steps:** from the vps-deploy checkout, `node cli.ts mathquest deploy`, then start a run at class I and one
  at class III, and win one to see its `★`.
