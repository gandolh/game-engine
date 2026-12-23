# Task 86: MateQuest's L works on the map only, and two tabs keep each other's progress

**Depends on:** none.

**Builder:** Sonnet: one condition and one small merge.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23. The owner's answer, 2026-12-23: yes to "MateQuest's L key switches the language only on the map" and to
"two MateQuest tabs: the higher number per topic stays". The code was read before filing. Line numbers are from that day.
Paths without a folder are under `games/mathquest/`.

## Context

**L in a fight ends the run.** The key works on every screen (`client/src/main.ts:413`), and a change of language starts
the run again (`:347-361`). The switch itself, with its note about that, is only on the map. Task 80 left the key as a
question for the owner.

**Two tabs overwrite each other.** A tab reads the stored progress once, at its start (`client/src/main.ts:165-167`), and
then writes its own whole record at each change (`:198` and `:205`). If one tab got to 10 right answers in addition and
the other to 7, the one that saves last decides.

## Decisions

All settled. None is open.

- **L switches the language only while the map shows**, the place where the switch can be seen. Anywhere else the key goes
  on to the screen like any other letter. No lifeline uses it (H, F and S do).
- **The condition is a small function in `client/src/game-key.ts`**, beside `isGameKey`, so that it has a test:
  `main.ts` runs on import and has none.
- **A save reads what is stored, joins it with its own and writes the result.** `mergeMastery(a, b)` goes beside
  `parseMasteryStore` in `sim-core/src/run/mastery.ts`:
  - for each topic it takes the pair with more right answers, and on a tie the one with more attempts. The two numbers stay
    together, because the page shows one divided by the other;
  - it keeps every blueprint of both, sorted, as `foldTopicOutcomes` does.
- **The two numbers aren't added up.** Both tabs start from the same record, so a sum would count it twice.
- **The class record is saved the same way:** every class won in either tab keeps its star, and `last` is the one being
  saved. It is the same loss, two lines above, and a player sees it sooner.
- **A running tab keeps its own numbers.** It shows the joined ones after a reload.

## Files you OWN

- `client/src/main.ts` (the key, `saveMastery` and `saveClasses`), `client/src/game-key.ts` and its test
- `sim-core/src/run/mastery.ts`, `sim-core/src/run/classes.ts`, their tests, and the exports in `sim-core/src/index.ts`

## Files you must NOT touch

- `foldTopicOutcomes`, the storage keys and their versions, the worker

## What to do

1. The tests for the two merges: the higher topic from each side, a tie, blueprints from both, an empty store on either
   side, and a class won on each side.
2. The merges, and the two save functions. What is stored goes through `parseMasteryStore` and `parseClassRecord` first,
   so a broken value counts as empty.
3. The key and its test: on the map, in a fight, and with no snapshot yet.

## Acceptance

- In two real tabs of one browser: tab A gets three right answers in a topic, tab B, opened before that, gets one. After B
  saves, a reload of either tab shows A's number.
- In the browser: L in a fight, on the class screen and on the loot screen changes nothing, and the run goes on. On the map
  it switches the language.
- The cases already in `mastery.test.ts` and `classes.test.ts` pass unchanged.
- `npm run check` exits 0. Deploy step: `mathquest`, the owner's.

## Outcome (2026-12-23)

- **Done.** L switches the language only while the map shows (`isLanguageKey` in `client/src/game-key.ts`). Both saves
  read what is stored, join it with their own and write, with `mergeMastery` and `mergeClassRecords` in the sim-core.
- **A stored record that is broken reads as empty**, through the parsers the start already used, and is written over.
- Walked in the built game at 1280x640 with two tabs of one browser: A got 3 of 3 in addition, B, opened before, 1 of 5.
  After B saved, a reload of either tab showed 3 of 3. A class won, written into storage from A by the walk, kept its
  star when B saved. L changed nothing on the class screen, in a fight and on the loot screen, and switched on the map.
- `npm run check` exits 0. Deploy step: `mathquest`, the owner's. Commit: the one ending in `(brief 86)`.
