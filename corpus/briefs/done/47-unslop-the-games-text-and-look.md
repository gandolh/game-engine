# Task 47: unslop the games' text and look

**Origin:** [the unslop todo](../../todos/unslop-the-ui.md), from the research in
[brief 36](36-find-the-ai-tells-in-the-ui-text.md) and [ai-tells.md](../../wiki/ai-tells.md). The owner approved it on
2026-12-05 with each owner call's recommendation.

**Builder:** Sonnet. 103 one-line text rows, one look row, the calls' lines and the tests that assert them.

**Depends on:** none.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Brief 36 read the portal and the four games for AI tells and changed nothing. Nearly all it found was one habit, the em
dash, plus some naming drift and one side stripe in Hollow's chronicle. Every row in the todo quotes its line and its
replacement, and every proposed text stays inside the canvas fonts' code points (`EXTRA_CODEPOINTS` in
`engine/ui/src/text/fonts.ts`).

## Decisions

All settled. The owner took each call's recommendation.

1. **Sim-core text that reaches the screen: included.** The 55 rows of the todo's last group (Farm 42, Citadel 13).
   Phrases other code matches stay as they are.
2. **Capitals typed into strings:** `[Locked: needs …]`, `Keep sacked` and ` • starving` in sentence case; the
   `PIP'S FARM` marker keeps its capitals.
3. **Emoji as icons:** replaced, in a brief of its own ([49](../todo/49-the-games-draw-no-emoji.md)).
4. **MateQuest's and Farm's exclamations:** kept, as game voice.
5. **`Nivel` for two things:** the mastery tier becomes `Treapta N` / `Tier N`, in a brief of its own
   ([48](48-mathquest-shows-a-topics-mastery-as-treapta.md)).
6. **`Pop` in Citadel's HUD:** `Villagers N/M`, with the fit checked in a browser.
7. **Title case on in-world names:** sentence case for Farm's tooltip heads; the goods after a label keep their
   capitals.

## Files you OWN

- Every file a todo row names, and the tests listed under "What the pass would do" in
  [ai-tells.md](../../wiki/ai-tells.md).
- `games/hollow/client/src/chronicle-panel.ts`, its test and `games/hollow/client/src/style.css` (the look row).
- Corpus: [the todo](../../todos/unslop-the-ui.md), [ai-tells.md](../../wiki/ai-tells.md),
  [portal.md](../../wiki/portal.md), [status.md](../../wiki/status.md), [log.md](../../log.md),
  [index.md](../../index.md).

## Files you must NOT touch

- `vendor/house-style/`, the palette files, the fonts, any phrase another line of code matches on.

## Acceptance

- [ ] Every Change row and every taken call is in the code; the tests that asserted the old text assert the new.
- [ ] The sim-core group changes no behaviour: Farm's `EXPORT=json` runs are identical, and Citadel's reports differ
  only in event text.
- [ ] `npm run gates` passes; `bash corpus/lint.sh` passes.

## Owner steps

- From the vps-deploy checkout: `node cli.ts games-portal deploy`, `node cli.ts citadel deploy`,
  `node cli.ts hollow deploy`, `node cli.ts mathquest deploy`, and `node cli.ts farm-valley all` (Farm's sim-core text
  runs on its server).

## Outcome

Built 2026-12-05, as written. A script read the todo's 103 rows (48 in the clients, portal and MateQuest, 55 in the
sim cores), found each "Today" text at or near its line and put the proposal in its place; Hollow's WebGL2 message,
which spans six lines, was rewritten by hand. The portal's warning now reads "This game needs a window at least 1280 by
640 pixels." and [portal.md](../../wiki/portal.md) records the owner's old sentence.

The calls: `build-controls.ts` says `[Locked: needs …]`, `siege-hud.ts` `Keep sacked`, Hollow's `inspect-panel.ts`
` • starving`; `resource-hud.ts` `Villagers N/M`; fourteen labels in `snapshot-builder/constants.ts` and four in
`sprites.ts` in sentence case (`Potted plant`, `Notice board`…). In Hollow's chronicle a row's category is now an 8 px
dot before its text (a new `.hollow-chronicle-swatch` rule, sized as the dashboard legend's swatch), not a 3 px stripe
down its side.

Tests that moved: `portal.test.ts`; Farm's `diegetic-hud.test.ts` and `event-feed.test.ts`; Citadel's
`inspect-panel.test.ts`, `villager-panel.test.ts`, `siege-hud.test.ts`, `resource-hud.test.ts`,
`disease-counterplay.test.ts` and `placement.test.ts`; Hollow's `inspect-panel.test.ts` and `dashboard-panel.test.ts`.
`chronicle-panel.test.ts` gained a case: a row is marked by a dot before its text, not a stripe.

- **Commits:** c1d87ea (the clients, the portal, MateQuest, the calls and the look), ff8dc91 (the sim cores).
- **Checks run:** the sim proof before and after: Farm seeds 1, 2 and 3 at 15 days with `EXPORT=json`, byte-identical;
  Citadel seeds 10 and 2a at 30 days with `REPORT=json`, three lines differ in each and every one is an event's
  `"text"`. `npm run check` failed once, on `placement.test.ts` asserting the old `off the map`; after the fix
  `npm run gates` passed all 11. In Chromium at 1280×800: Citadel's top row reads `Villagers 0/6` with room before
  Pause; Hollow's chronicle shows the dots, matching the metrics legend. `bash corpus/lint.sh`.
- **Checks skipped:** none.
- **Ticket:** none moved; the board was not reachable from this session.
- **Owner steps:** the five deploys above.
