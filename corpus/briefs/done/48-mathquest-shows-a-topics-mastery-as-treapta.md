# Task 48: MateQuest shows a topic's mastery as Treapta N

**Origin:** owner call 5 in [ai-tells.md](../../wiki/ai-tells.md), approved 2026-12-05 with its recommendation as part
of [the unslop pass](47-unslop-the-games-text-and-look.md).

**Builder:** Sonnet. Two strings and one test.

**Depends on:** none.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

`games/mathquest/client/src/strings.ts` uses `Nivel` for two things: the hero's level (`Nivel N`) and, on the run-over
screen, a topic's mastery tier (`Adunare: 12/15 · Nivel 2`). English says `Level` for both. The glossary's
**Mastery** entry avoids "level", and the code already calls the step `masteryTier`.

## Decisions

All settled.

- **The tier is `Treapta N` in Romanian and `Tier N` in English.** The hero keeps `Nivel` / `Level`.
- **No sim change.** `masteryTier` and the stored record stay as they are; only the two labels move.

## Files you OWN

- `games/mathquest/client/src/strings.ts` (the two `masteryLine` labels), `games/mathquest/client/src/ui/run-over-screen.test.ts`.
- Corpus: [glossary.md](../../wiki/glossary.md) (the Mastery entry), [log.md](../../log.md).

## Files you must NOT touch

- `games/mathquest/sim-core/`.

## Acceptance

- [ ] The run-over screen's topic line reads `Adunare: 12/15 · Treapta 1` and carries no `Nivel`.
- [ ] `npm run check:fast` and MateQuest's client tests pass; `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts mathquest deploy` from the vps-deploy checkout (the same deploy as brief 47's).

## Outcome

Built 2026-12-05, as written. `masteryLine` says `· Treapta ${tier}` and `· Tier ${tier}`. The run-over test now
expects `Treapta 1` and checks that no topic line carries `Nivel`. The glossary's Mastery entry names the tier.

- **Commits:** b573884.
- **Checks run:** MateQuest's client tests, 191 of 191; `npm run check:fast`; `bash corpus/lint.sh`.
- **Checks skipped:** the full `npm run gates`: one client string changed, after brief 47's full gates run.
- **Ticket:** none moved; the board was not reachable from this session.
- **Owner steps:** `node cli.ts mathquest deploy`.
