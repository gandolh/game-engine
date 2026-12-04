# Task 41: MateQuest's rest node asks: rest or train

**Origin:** [the Dead Cells and Slay the Spire research](../../wiki/research-dead-cells-and-slay-the-spire.md) of
2026-12-02, pattern 4.

**Builder:** Sonnet. A new run mode modelled on the level-up card.

**Depends on:** nothing. It edits `sim-bootstrap.ts`, `strings.ts`, `main.ts` and the worker with briefs 40 and 45;
built together, they go in number order.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Slay the Spire's rest site offers two things and lets the player take one: heal 30% of max HP, or upgrade a card. A
stop on the map becomes a choice between now and later. A healthy player trains; a hurt one rests.

MateQuest's rest node heals by itself. `chooseNode` (`games/mathquest/sim-core/src/sim-bootstrap.ts:173`) adds
`REST_HEAL` (20) up to the maximum and moves on, so a child who arrives at 28 of 30 PS wastes the stop. The level-up
card (`games/mathquest/client/src/ui/levelup-screen.ts`, `offerUpgrades` in `run/progression.ts`) already offers two
stat upgrades after enough XP; training reuses it.

## Decisions

All settled. None of them is open.

- **A new run mode, `rest`.** Choosing a rest node enters it instead of healing. The snapshot is
  `{ mode: "rest"; run; heal }`, where `heal` is what resting would add now: `min(REST_HEAL, max PS − PS)`.
- **One new command, `chooseRest(option: "heal" | "train")`**, with a worker message `choose-rest`. Both options mark
  the node visited and set the reachable nodes to its `next`. `heal` adds `heal` PS and returns to the map. `train`
  queues one level-up (`pendingLevelUps += 1`) and goes through `proceed()`, so the level-up card appears and the map
  follows. Training gives no XP.
- **Resting at full PS is allowed** and adds 0, as in the source.
- **The card**, a new `games/mathquest/client/src/ui/rest-screen.ts` drawn like the level-up card, two buttons, each
  with a line under it. Romanian, then English:
  - title `Odihnă` / `Rest`;
  - `Odihnește-te` with `+${heal} PS` / `Rest` with `+${heal} HP`;
  - `Antrenează-te` with `Alege o îmbunătățire` / `Train` with `Pick one upgrade`.
- **The map's legend** reads `Odihnă` / `Rest` for the node (it said `Odihnă (vindecă)` / `Rest (heals)`, which is no
  longer the whole story). Shorter than today, so the legend's fit can't get worse. The node label `♥ Odihnă` /
  `♥ Rest` stays.
- **Text rules.** Inside the canvas font's glyph set, comma-below diacritics, no em dash
  ([ai-tells.md](../../wiki/ai-tells.md)). The card's labels reach the a11y mirror as they are.

## Files you OWN

- `games/mathquest/sim-core/src/sim-bootstrap.ts`, `snapshot-builder.ts`, and their tests
- `games/mathquest/client/src/ui/rest-screen.ts` and its test (new), `main.ts` (the mode's routing and keyboard, as
  for level-up), `worker/sim-worker.ts`, `strings.ts`, and their tests
- Corpus: the outcome, `log.md`, the brief-41 row of
  [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md), and the
  progression row of [mathquest-overview.md](../../wiki/mathquest-overview.md) (a rest node offers rest or one
  upgrade)

## Files you must NOT touch

- `REST_HEAL`, the upgrade amounts and `offerUpgrades`.
- The map generator: where rest nodes appear doesn't change.

## Steps

1. Sim: the mode, the command, the snapshot. Update the rest test in `sim-bootstrap.test.ts` (it expects the old
   automatic heal) to choose `heal`, and add tests: `train` shows two level-up offers and then the map with the node
   visited; resting at full PS adds 0; a `chooseRest` outside `rest` mode does nothing.
2. Worker: the message and its test.
3. Client: the card, its routing in `main.ts`, both locales, and a `MIN_VIEWPORT` test (`assertFitsViewport`).
4. The legend strings. No test asserted the old ones (grep on 2026-12-02: only `strings.ts` holds them).

## Acceptance

- [ ] The sim, worker and client tests pass, including the new ones.
- [ ] The rest card fits `MIN_VIEWPORT`.
- [ ] `npm run check` exits 0, and `bash corpus/lint.sh` passes.

## Owner steps

- From the vps-deploy checkout: `node cli.ts mathquest deploy`. Then reach a rest node and try both options.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs after a short research. Rest or
  train, training as one level-up pick, and the wording are the controller's calls.

## Outcome

Built 2026-12-04. `RunMode` gained `rest`, `GameSnapshot` the `{ mode: "rest"; run; heal }` arm, the sim
`chooseRest(option)` (exported type `RestOption`), the worker `choose-rest`, the client `ui/rest-screen.ts`. The bench
bot rests. Tests: sim (heal, train, capped heal, wrong-mode no-op), snapshot builder, worker, and a `MIN_VIEWPORT` fit
for the card. Deviation: no test reaches a rest node at exactly full PS (every reachable rest follows a fight that
costs PS), so the 0-heal case is covered by the formula and the capped-heal test only.
