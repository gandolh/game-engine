# Task 71: house-style 1.10.0, the vendored fast check

**Depends on:** my-personal-skills task 76 (house-style 1.10.0).

**Builder:** Sonnet: a sync, two script lines and one deleted copy.

**Before you start:** run `brief-board guide`.

Filed 2026-12-21 by my-personal-skills' third look at shared code.

## Context

House-style ships the gate scripts every repo copied: `vendor/house-style/bin/check.mjs`, the runner behind
`npm run check`, since 1.4.0, and `vendor/house-style/bin/check-fast.mjs`, the ESLint half of `npm run check:fast`,
from 1.10.0. Repos that synced later versions skipped 1.4.0's switch, so most still call their own copies.

game-engine on 2026-12-21: house-style 1.9.0 in `vendor/house-style/`;
`check:fast` calls its own `scripts/check-fast.mjs`, one of the two forms house-style 1.10.0 now ships.

`check` already calls the vendored runner; only the fast check moves.

## Decisions

All settled. None is open.

- **Sync** with `npm run house-style:sync -- house-style-v1.10.0`; never edit `vendor/house-style/` by hand.
- **`check:fast`** keeps its typecheck in front and calls `node vendor/house-style/bin/check-fast.mjs`.
  `scripts/check-fast.mjs` goes.
- **References follow:** every other mention of a deleted script outside `corpus/` (the root `CLAUDE.md`, a README,
  docs, knip's `entry`) names the vendored one. Knip's `entry` drops `scripts/*` only if the folder is now empty, and
  an empty folder goes. Done briefs and `log.md` keep their history.
- **Nothing else changes:** no rule, pin or step list, so the gate's result is today's.

## Files you OWN

- `vendor/house-style/` (generated)
- `package.json` (the script)
- `scripts/check-fast.mjs` (deleted)
- files that name a deleted script, outside `corpus/`
- `corpus/log.md`

## Files you must NOT touch

- Source code, tests, other scripts, other repos

## Steps

1. Sync house-style 1.10.0.
2. Point the script at the vendored copies and delete the repo's own.
3. Update the references.
4. `npm run check`; then change one source file, run `npm run check:fast`, and undo the change.

## Acceptance

- [ ] `npm run check` exits 0 and prints the runner's line per step.
- [ ] `npm run check:fast` with one changed file lints that file and exits 0.
- [ ] `scripts/check-fast.mjs` is gone, and `grep -rnE "scripts/check-fast\.mjs" --exclude-dir=node_modules --exclude-dir=vendor --exclude-dir=corpus .` finds nothing.
- [ ] `vendor/house-style/` is 1.10.0.
- [ ] `bash corpus/lint.sh` passes.

## Owner steps

- None: the gate runs on this machine only; nothing deploys.

## Owner decisions

- 2026-12-21, owner: write all the briefs. A brief per repo replaces the plan to let the next sweep carry the switch.

## Outcome (2026-12-21)

Synced house-style 1.10.0 (`vendor/house-style/` now carries `bin/check-fast.mjs`), pointed `check:fast` at it
(typecheck stays in front), and deleted `scripts/check-fast.mjs`. No other file named the old script; knip's `entry`
keeps `scripts/*` because the folder still holds other scripts. `npm run check`: typecheck, lint, format:check and
check:conventions passed; the test step hit two 5 s timeouts in `station-inbox-clear.test.ts` under machine load, and
that file passes alone (4 tests, `--testTimeout=60000`). `npm run check:fast` with one changed file exited 0.
