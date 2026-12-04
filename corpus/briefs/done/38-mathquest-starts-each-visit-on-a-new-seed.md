# Task 38: MateQuest starts each visit on a new seed

**Origin:** [the Dead Cells and Slay the Spire research](../../wiki/research-dead-cells-and-slay-the-spire.md) of
2026-12-02, pattern 1.

**Builder:** Sonnet. One pure helper, one call site, one doc line.

**Depends on:** nothing. It edits `main.ts`, as briefs 39 and 45 do; built together, they go in number order.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Both games build every run from a fresh seed. Slay the Spire fixes the seed when a run starts, and the same seed gives
the same map. MateQuest's client posts `SEED = 1` (`games/mathquest/client/src/main.ts:44`) on every page load and on
every language switch (`main.ts:277`, `main.ts:384`). Inside one visit, `newRun` forks `run:N`, so later runs differ.
But every visit's first run has the same map, the same enemies and, on the same path, the same problems. A child who
opens the game each lesson replays one run.

The sim stays deterministic: the seed is its input, and drawing that input in the client is outside the sim's rule
against `Math.random()`. The README's MateQuest GIF steps (`docs/images/shots.md`) rely on the default run, so they
need the seed spelled out.

## Decisions

All settled. None of them is open.

- **Where the seed comes from.** A new client module, `games/mathquest/client/src/seed.ts`, exports
  `pickSeed(search: string, draw: () => number): number`. `?seed=N` with `N` a whole number from 0 to 4294967295 returns
  `N`. `?bench` returns 1, so the bench stays comparable. Anything else returns `draw() >>> 0`. `main.ts` calls it once
  per page load with `() => crypto.getRandomValues(new Uint32Array(1))[0] ?? 1` and keeps the result for the page's
  life.
- **A language switch keeps the page's seed.** It restarts the run on the same map in the other language, as it does
  today with seed 1.
- **No seed on screen.** The URL is enough for a teacher who wants a whole class on one run. The `?profile` overlay
  already prints the seed it is given; pass it the picked one.
- **`?card`** (dev only) doesn't use the seed and is not touched.

## Files you OWN

- `games/mathquest/client/src/seed.ts` and `seed.test.ts` (new)
- `games/mathquest/client/src/main.ts` (the `SEED` constant and its three uses only)
- `docs/images/shots.md` (the MateQuest rows: open the page with `?seed=1`)
- Corpus: the outcome, `log.md`, the brief-38 row of
  [research-dead-cells-and-slay-the-spire.md](../../wiki/research-dead-cells-and-slay-the-spire.md)

## Files you must NOT touch

- Anything under `games/mathquest/sim-core/`.
- The README images (no retakes).

## Steps

1. Write `seed.ts` and its tests: `?seed=42` gives 42, `?seed=0` gives 0, `?seed=-1`, `?seed=1.5`, `?seed=abc` and
   `?seed=4294967296` fall through to `draw`, `?bench` gives 1, an empty search calls `draw` once.
2. Replace `SEED` in `main.ts` with the picked seed: the `init` posts and the `FrameProfile` option.
3. In `docs/images/shots.md`, add `?seed=1` to the MateQuest page URL in both places the steps open it (the dev
   server in the table, the served build under "MateQuest."), so a retake meets the same `5 - 2` and `10`/`7`
   problems.

## Acceptance

- [ ] `npm run test -w @mathquest/client` passes, including the new `seed.test.ts`.
- [ ] Two loads of the dev page without `?seed` show different first maps; two loads with `?seed=7` show the same one.
      Checked once by hand (two screenshots are enough, kept out of the repo).
- [ ] `npm run check` exits 0, and `bash corpus/lint.sh` passes.

## Owner steps

- From the vps-deploy checkout: `node cli.ts mathquest deploy`. Then open MateQuest twice and see two different first
  maps.

## Owner decisions

- Asked 2026-12-02 (owner): borrow some of Dead Cells' or Slay the Spire's designs after a short research. The seed
  source, `?seed=` and the bench rule are the controller's calls.

## Outcome

Built 2026-12-04. `games/mathquest/client/src/seed.ts` exports `pickSeed(search, draw)`: `?bench` gives 1, `?seed=N` (a whole number 0 to 4294967295) gives N, anything else gives `draw() >>> 0`. `main.ts` calls it once per page load with `crypto.getRandomValues`, and the three former uses of `SEED` (both `init` posts and the `FrameProfile` option) take the picked value, so a language switch keeps the page's map. `docs/images/shots.md` opens MateQuest with `?seed=1`. Checked by hand on the dev page: two loads without `?seed` gave different first maps, two loads with `?seed=7` gave identical screenshots. Checks: `npm run test -w @mathquest/client` exit 0 (131 tests), `npm run check` exit 0, `bash corpus/lint.sh` exit 0. Commit `db0f0f66`.
