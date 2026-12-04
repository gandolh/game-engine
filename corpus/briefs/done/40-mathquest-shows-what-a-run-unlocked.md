# Task 40: MateQuest shows what a run unlocked

**Origin:** [the Dead Cells and Slay the Spire research](../../wiki/research-dead-cells-and-slay-the-spire.md) of
2026-12-02, pattern 3.

**Builder:** Sonnet. The rules are below; the work is one snapshot field and three labels.

**Depends on:** nothing. It edits `sim-bootstrap.ts` and `strings.ts` with briefs 39 and 41 to 45; built together, they go in
number order.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

In Dead Cells a blueprint found in a run is handed to the Collector at the next biome change, and the player watches
it join the pool. The unlock is a stop on the way, so even a lost run ends on progress.

MateQuest has the unlocks and hides them. `foldTopicOutcomes` (`games/mathquest/sim-core/src/run/mastery.ts`) adds a
topic's blueprint item to the loot pool at 15 correct answers (`MASTERY_TIER_THRESHOLDS[1]`), and elite fights join
the map once the total mastery tier reaches `ELITE_UNLOCK_TIER` (2). No client file names a blueprint. The run-over
screen (`games/mathquest/client/src/ui/run-over-screen.ts`) shows the banner, a summary and four tallies such as
`Adunare: 12/15 · Nivel 1`, so a child never learns that the next sword is three additions away.

## Decisions

All settled. None of them is open.

- **The sim keeps the store as it was when the run started** (in memory, set at boot and in `newRun`), and `RunView`
  gains two read-only fields built in `snapshot-builder.ts`:
  - `unlocks: { blueprints: readonly ItemView[]; elites: boolean }`: the blueprint items in the store now and not at
    run start, and whether the total tier crossed `ELITE_UNLOCK_TIER` during the run;
  - `nextUnlock: { topic: MathTopic; correctLeft: number; item: ItemView } | null`: among topics whose blueprint isn't
    unlocked, the one with the fewest correct answers left to 15 (ties in the order addition, subtraction,
    multiplication, comparison); `null` once all four are unlocked.
- **Nothing new is persisted.** The store's format and key don't change.
- **The run-over screen adds up to three lines** under the summary, before the tallies, in this order, each only when
  it applies. All blueprints share one line. Romanian, then English:
  - `Nou în pradă: ${names}` / `New in the loot: ${names}` (names joined with `, `), `MATE_PAL.gold`;
  - `De la următoarea rulare apar lupte de elită` / `Elite fights appear from the next run`, `MATE_PAL.gold`;
  - `Încă ${n} ${topic plural} corecte: ${item}` / `${n} more correct ${topic plural}: ${item}`, `MATE_PAL.cream`,
    with the singular for 1: `Încă o adunare corectă: …` / `1 more correct addition: …`.
  Topic words: adunare/adunări, scădere/scăderi, înmulțire/înmulțiri, comparație/comparații; addition(s),
  subtraction(s), multiplication(s), comparison(s). `n` is at most 15, so the Romanian `de` (from 20 up) never
  applies.
- **Text rules.** Every new string stays inside the canvas font's glyph set (ASCII plus the 22 code points in
  `engine/ui/src/text/fonts.ts`), with comma-below diacritics and no em dash, as
  [ai-tells.md](../../wiki/ai-tells.md) asks. The labels reach the a11y mirror as they are.

## Files you OWN

- `games/mathquest/sim-core/src/sim-bootstrap.ts`, `snapshot-builder.ts`, `run/mastery.ts` (a helper for the next
  unlock), and their tests
- `games/mathquest/client/src/ui/run-over-screen.ts`, `strings.ts`, and their tests
- Corpus: the outcome, `log.md`, the brief-40 row of
  [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md)

## Files you must NOT touch

- The mastery thresholds, the blueprint items and the elite rule: what unlocks, and when, stays as it is.
- The store's version and storage key.

## Steps

1. Sim: keep the run-start store, add the two fields, and test them: a run that crosses 15 additions lists the
   addition item; a run that crosses tier 2 sets `elites`; a fresh store's `nextUnlock` is addition with 15 left; a
   store with all four blueprints gives `null`; a lost run reports its unlocks too.
2. Client: the three lines, both locales, and tests for each line and the singular form.
3. Add a `MIN_VIEWPORT` test for the run-over screen with all three lines showing (`assertFitsViewport`).

## Acceptance

- [ ] The new sim and client tests pass; the existing `sim-bootstrap.test.ts` and `run-over-screen.test.ts` pass.
- [ ] The run-over screen with all three lines fits `MIN_VIEWPORT`.
- [ ] `npm run check` exits 0, and `bash corpus/lint.sh` passes.

## Owner steps

- From the vps-deploy checkout: `node cli.ts mathquest deploy`. Then finish a run and read the new lines.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs after a short research. The lines,
  their wording and the next-unlock rule are the controller's calls.

## Outcome

Built 2026-12-04. The sim keeps the mastery store as it was when the run began (set at boot, reset in `newRun`).
`RunView` gained `unlocks` (blueprint items new this run, and whether the total tier crossed `ELITE_UNLOCK_TIER`) and
`nextUnlock` (nearest locked blueprint, ties in the order addition, subtraction, multiplication, comparison; `null`
when all four are unlocked). `nextBlueprintUnlock` in `run/mastery.ts` does the pick, `snapshot-builder.ts` builds both
fields, and a lost run reports them too, because the fold runs before the loss check. Nothing new is persisted.
The run-over screen puts up to three lines under the summary, built from `strings.unlockedLoot`,
`strings.unlockedElites` and `strings.nextUnlockLine`. A line that doesn't apply is left out of the column, so it
takes no gap. The fit test passes at `MIN_VIEWPORT` in both locales. The two `RunView` fixtures and the snapshot-builder
inputs gained the new fields. Not seen in a browser: the brief asks for tests only.

Checks: the new sim and client tests pass, `npm run check` exits 0, `bash corpus/lint.sh` exits 0. Commit `0b9a3b36`.
