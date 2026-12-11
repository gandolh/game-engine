# Task 58: `no-circular` and `no-non-null-assertion` are errors again

**Depends on:** [Briefs 52 to 57](../done/52-farm-loses-its-import-cycles-and-its-client-and-server-assertions.md), all built (check the tally in step 1).

**Builder:** Sonnet. A config change that goes red unless the six briefs finished their work.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Why

The last step of the split ([todo](../../todos/the-rules-and-flags-left-lowered-for-now.md)): once no source file has a
`!` and no cycle is left, the two rules go back to the house default. The controller's call, which the owner's "Both, split
by area" (the owner, 2026-12-11) left open: tests keep their assertions. A test fixture indexes a known array, and a wrong
index fails the test anyway at the line that broke. So the rule is an error for source and off for tests. (The house
default for tests is a warning, `vendor/house-style/eslint.config.js:292`, and the 3,004 test assertions would keep
`npm run lint` capped forever; "off" is this repo's choice.)

## What to do

1. Check the tally first: `npx eslint . -f json` has no `no-non-null-assertion` message on a non-test file, and
   `npx depcruise "engine/*/src" "games/*/*/src" "tools/*/src" portal/src --config .dependency-cruiser.cjs` lists no
   `no-circular`. If either is not zero, stop: name the files in the outcome, do not turn the rule back.
2. `eslint.config.js`: delete the `game-engine/non-null-warns` block (the one that sets the rule to `"warn"` for every
   file). The house preset then sets it to `error` for source (`vendor/house-style/eslint.config.js:141`). After the
   `houseStyle(...)` spread, add a block named `game-engine/tests-non-null`: `files` are the files the house style counts
   as tests (`**/*.test.{{ts,tsx,mts,cts}}`, `**/*.spec.{{ts,tsx,mts,cts}}`, `**/*-spec.{{ts,tsx,mts,cts}}` and
   `**/{{test,tests,__tests__,testing,e2e}}/**`), `rules: {{ "@typescript-eslint/no-non-null-assertion": "off" }}`. It has to
   come after the house block that sets the rule to a warning for tests, or it does nothing.
3. `.dependency-cruiser.cjs`: delete the `forbidden` override. The file is then the `extends` line alone, and the house
   `no-circular` is an error (`vendor/house-style/.dependency-cruiser.cjs:16`).
4. Root `package.json`: `lint` becomes `eslint . --max-warnings 0`, since nothing is left to warn about.
5. Prove both rules bite: add `const probe = [1][0]!;` to a source file and a cycle between two scratch source files,
   see `npm run lint` and `npm run check:conventions` fail, and remove both.
6. Corpus: the todo's two bullets become a closing sentence, and its `status:` is `done`; `wiki/decisions.md`'s bullet
   "dependency-cruiser runs, with `no-circular` a warning" (under "The house style, formatted and checked") is rewritten
   to say the rule is an error and the 39 cycles were untangled by briefs 52 to 57; add the tests-only block and the
   reason to the same section.

## Files you own

- `eslint.config.js`, `.dependency-cruiser.cjs`, root `package.json` (the `lint` script).
- Corpus: the todo, `wiki/decisions.md`, [log.md](../../log.md), the outcome.

## Acceptance

- [ ] `npm run lint` exits 0 with zero warnings; `eslint.config.js` has no `non-null-warns` block and has the tests-only block after the house block.
- [ ] `.dependency-cruiser.cjs` has no `forbidden` override, and `npm run check:conventions` passes.
- [ ] The probe in step 5 failed lint, the scratch cycle failed `check:conventions`, and both were removed (say so in the outcome).
- [ ] `npm run check` exits 0 (it keeps going after a failure; read the whole output), and `bash corpus/lint.sh` passes.
- [ ] The todo is closed with a link to this brief and `decisions.md` no longer says `no-circular` is a warning.

## Owner steps

None. Nothing changes in the games' behaviour, so these ride along with the next deploy of each game.
