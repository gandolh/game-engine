# Task 81: Hollow's chronicle has words for every event

**Depends on:** none.

**Builder:** Sonnet: eleven sentences and a test that keeps them complete.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

About three lines in ten of Hollow's chronicle show a code name instead of a sentence, such as "Event:
jobs.role-changed".

`bodyLine` in `games/hollow/client/src/chronicle-format.ts` has no case for 11 kinds of event, so they reach its last
line, `Event: ${o}`. They are the three of governance, the four of mortality, the three of feuds and the change of a
job. In a run of 8 years with the default seed, 378 of 1,290 events were of these kinds. `chronicleEventActors`
doesn't know them either, so a click on such a line selects nobody, and the filter puts them all under "other".

`causeLabel` has no "disease", so a death by disease reads "unknown cause".

The test at `chronicle-format.test.ts:138` only tries a made-up name, so nothing noticed.

## Decisions

All settled. None is open.

- **The words**, with the names the chronicle already uses:
  - leader-changed: "{Name} leads community #3". norm-changed: "Community #3 shares more" or "shares less", "expects
    more help" or "expects less help", "welcomes strangers more easily" or "less easily".
  - sanctioned: "Community #3 fines {Name}" or "Community #3 expels {Name}".
  - infected: "{Name} falls ill". recovered: "{Name} recovers". treated: "{Name} treats {Name}". buried: "{Name}
    buries {Name}".
  - role-changed: "{Name} becomes a food gatherer", and for "unassigned" "{Name} has no job now". Feuds: "{Name} holds
    a grudge against {Name}", "{Name}'s grudge against {Name} grows", "{Name} forgives {Name}".
  - death by disease: "{Name} dies (disease)".
- **The filters stay as they are.** Leaders, norms and fines go under community, feuds under antagonism, treating and
  burying under cooperation. The rest stay under "other".
- **The plain line stays** for a kind nobody has written yet.
- **A test lists every ontology of `@hollow/sim-core/protocols`** and fails when one that the chronicle records has no
  words.

## Files you OWN

- `games/hollow/client/src/chronicle-format.ts` and its test

## Files you must NOT touch

- `games/hollow/sim-core/`, the chronicle's list and its filter buttons

## What to do

1. Write the test that walks all the ontologies. See it fail for 11 kinds.
2. Add the sentences, the actors and the categories.
3. Look at the list in the browser after a few years.

## Acceptance

- No event of an 8 year run reads "Event: …", and no death reads "unknown cause" when the simulation gave a cause.
- A click on a fine, a feud or a burial selects the first named person.
- `npm run check` exits 0. Deploy step: `hollow`, the owner's.

## Outcome (2026-12-22)

- **Done.** The 11 kinds have the brief's words, their actors and their filters. A death by disease reads "disease".
- A test walks every ontology of `@hollow/sim-core/protocols` and fails on one with no words. It failed for the 11
  kinds before the change.
- A higher admission policy asks a stranger for more trust, so a rise reads "welcomes strangers less easily".
- A job other than "unassigned" reads "becomes a" and the role's name with spaces, such as "a grave digger".
- **Not done:** the look at the list in a browser after a few years, and the full `npm run check` after this change.
  The run was stopped for the night.
