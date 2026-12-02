# Task 37: Research what MateQuest can borrow from Dead Cells and Slay the Spire

**Depends on:** nothing.

**Builder:** Opus (web research, a judgement against MateQuest's locked design, follow-up briefs to the bar).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner wrote: "For the mathquest inspire a little from the style of deadcells or slay the spire. You
can take some of their game designs or patterns for a better experience. Read online articles about it and make a
short research."

MateQuest's locked design ([mathquest-overview.md](../../wiki/mathquest-overview.md)) already takes Slay the Spire's
turn stakes (telegraphed enemy intent, a real HP bar) and its branching node map, with easy/hard forks, in-run XP and
upgrades, persistent per-topic mastery, and lifeline loot. The screens are `@engine/ui` retained trees
([mathquest-ui.md](../../wiki/mathquest-ui.md)); the client is `games/mathquest/client`, the rules
`games/mathquest/sim-core`. So the question is what the two games do that MateQuest doesn't yet, and which of those
help a grades I-IV player.

## Decisions

All settled. None of them is open.

- **Research first, no code in this task.** The output is one wiki page and the follow-up briefs it recommends,
  each in `briefs/todo/` with a board ticket and no open question. The owner said "a little" and "a short research":
  aim for the 5 to 8 patterns that would change the most, not a catalogue.
- **Patterns, never assets or names.** Borrow mechanics, structure, feel and UI patterns. No art, names, characters,
  music or level layouts from either game; MateQuest keeps its Romanian-folklore theme and Resurrect 64 palette.
- **Judged for the audience.** Every pattern is checked against MateQuest's pillar (solving the problem is the
  action) and its players (ages about 6 to 10): a pattern that adds reading load, twitch timing or punishing loss is
  recorded as "doesn't fit" with the reason. Dead Cells' real-time action is the obvious misfit; its run structure,
  feel and meta-progression may not be.
- **Already built is not new.** The page marks which patterns MateQuest already has (intent, branching map, soft
  death) and only recommends what is missing or done weakly, naming the file that does it today.

## Files you OWN

- `corpus/wiki/research-dead-cells-and-slay-the-spire.md` (new; under the corpus page-size limit)
- New briefs in `corpus/briefs/todo/` and their board tickets
- `corpus/wiki/status.md` (one dated line), `corpus/log.md`, `corpus/index.md` (catalog, through the lint script)

## Files you must NOT touch

- Any code under `games/` or `packages/`.

## Steps

1. Read: design talks and postmortems (Motion Twin on Dead Cells' "roguevania" structure and combat feel; Mega Crit's
   GDC talk on Slay the Spire's data-driven balancing), well-known design analyses (Game Maker's Toolkit, Game
   Developer articles), and each game's wiki for the systems themselves (Slay the Spire: card rewards as a pick of
   three, relics and their synergies, map node types and the path preview, events, ascension; Dead Cells: biome
   branching, blueprints and cells as meta-progression, boss-cell difficulty, timed doors, hit-stop and screen
   shake, mutations). Cite every source on the page.
2. Read MateQuest's combat, map, reward and progression code enough to say, per pattern, what exists today.
3. Write the page: per pattern, what it is, why it works there, whether MateQuest has it, how it would work in
   MateQuest (with a grades I-IV example), the fit verdict and the size of the change.
4. Write the follow-up briefs for the recommended patterns, smallest useful first, each with its files, steps,
   acceptance and owner steps (`node cli.ts mathquest deploy` from the vps-deploy checkout for client-only changes).

## Acceptance

- [ ] The page lists 5 to 8 judged patterns with sources, and marks what MateQuest already does.
- [ ] Each recommended pattern is a brief in `briefs/todo/` with a ticket; none has an open question.
- [ ] `bash corpus/lint.sh` exits 0.

## Owner steps

- Read the page and pick which follow-up briefs to run.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs for a better experience, after a
  short research. Research-first, the pattern count and the fit rules are the controller's calls.

## Outcome

Done 2026-12-02 (research only). [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md)
holds the result: what MateQuest already has (a telegraphed hit, the branching map, a pick of three, soft death,
blueprints), eight judged patterns, and the misfits with their reasons. The code reading found three things the
overview doesn't say: hits are 5 to 8 against a Shield of 8, so the telegraph never changes the right move; every run
climbs to a class IV boss; and every visit starts on seed 1. Each pattern became a brief with a ticket, 38 to 45; the
smallest useful set is 38, 39 and 40, and 45 changes a locked design row. Three sources were read only through
write-ups (both GDC talks, the intent system's history) and two videos only by title; the page lists them under Not
verified. Checks: `bash corpus/lint.sh` exit 0. Commits `1c11f9aa`, `98400cc6`.
