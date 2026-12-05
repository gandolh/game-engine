# Task 46: the WebSocket hosts take their settings from a config.ts

**Origin:** [the rules and flags left lowered for now](../../todos/the-rules-and-flags-left-lowered-for-now.md), its
third item, promoted 2026-12-05 on the owner's ask to take work from the backlog.

**Builder:** Sonnet. Two small files, their tests and one lint block.

**Depends on:** none.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

The house style turns `n/no-process-env` on everywhere but a `config.ts` (the vendored `houseStyle()`'s `env` option,
default `**/config.ts`). This repo lowered it to a warning for the two WebSocket hosts on 2026-11-11, because their
entry points read the environment themselves: `games/farm/server/src/index.ts` reads `PORT` and `NODE_ENV`,
`games/citadel/server/src/index.ts` reads `PORT`. The block that lowers it is `game-engine/process-env-warns` in
`eslint.config.js`.

## Decisions

All settled. None of them is open.

- **One `config.ts` per host**, beside its `index.ts`, exporting `readConfig(env = process.env)`. The entry point
  calls it once and reads nothing else. No shared helper: the engine stays free of server settings, and no game
  imports another.
- **`PORT` is checked.** Unset or empty is the host's default (8787 for Farm, 8788 for Citadel); anything else must
  be a whole number from 1 to 65535, or the host stops at start with a message naming the value. Before, `PORT=abc`
  reached `ws` as `NaN`.
- **Farm keeps `NODE_ENV=production` as the switch that makes a missing pathfinder wasm fatal**, now named
  `requireWasm`. The image sets it (`infrastructure/Dockerfile`), so a new variable would be a deploy change; the
  house style's check-structure rule against `NODE_ENV` covers only its server roots, and these hosts are not one.
- **The lint block goes**, so a `process.env` in either host outside its `config.ts` is an error again.

## Files you OWN

- `games/farm/server/src/config.ts`, `games/citadel/server/src/config.ts` and their tests, the two `index.ts` files,
  `eslint.config.js` (the block only), `package.json` (the lint ceiling only).
- Corpus: [the todo](../../todos/the-rules-and-flags-left-lowered-for-now.md), [log.md](../../log.md).

## Files you must NOT touch

- `vendor/house-style/`, `infrastructure/`, the sim hosts.

## Acceptance

- [ ] Neither host reads `process.env` outside its `config.ts`, and `npm run lint` has no `n/no-process-env` finding.
- [ ] Each host starts on its default port, on a given `PORT`, and refuses a bad one at start.
- [ ] `npm run check` exits 0; `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts farm-valley server` from the vps-deploy checkout: the image reads `PORT=8787` and
  `NODE_ENV=production` as before, so nothing else changes. Citadel's online room takes it at its next deploy; a
  valid `PORT` behaves as before.

## Outcome

Built 2026-12-05, as written. Each host's `config.ts` holds `readConfig`, a private `readPort` and the host's
default; the Farm one also sets `requireWasm` from `NODE_ENV`. Both `index.ts` files call `readConfig()` once at the
top and use `config.port` (and Farm `config.requireWasm`). `game-engine/process-env-warns` is gone from
`eslint.config.js`, and the lint ceiling in `package.json` is 3 lower, the three warnings it covered.

- **Commits:** this commit.
- **Checks run:** `config.test.ts` in each server (8 and 7 cases: defaults, an empty `PORT`, a given one, five bad
  ones, Farm's `NODE_ENV`); both hosts started under tsx on a given port, and Farm refused `PORT=abc` with the new
  message; `npm run build -w @farm/server` and its `dist/index.mjs` started on a given port; `npm run check` (exit 0);
  `bash corpus/lint.sh`.
- **Checks skipped:** `npm run gates` (the client build, the startup smokes and pack-smoke): no client, sim or engine
  file changed.
- **Ticket:** none moved; the board was not reachable from this session.
- **Owner steps:** `node cli.ts farm-valley server` from the vps-deploy checkout.
