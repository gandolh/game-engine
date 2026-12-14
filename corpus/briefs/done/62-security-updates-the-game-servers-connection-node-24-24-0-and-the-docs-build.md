# Task 62: Security updates: the game servers' connection, Node 24.24.0 and the docs build

**Depends on:** Step 1 waits for my-personal-skills 70 (house-style 1.9.0); the other steps don't.

**Builder:** Sonnet: pinned versions and the checks that prove them.

**Before you start:** run `brief-board guide`.

## Context

Farm Valley and Citadel keep a WebSocket open for each player, and the `ws` version they run lets one client use up the server's memory. Both are on the internet. This brief fixes that, moves the image's Node past two security releases and takes `npm audit` from 50 findings to zero.

It comes from an audit of every dependency in the estate on 2026-12-12. A package moves for one of three reasons: a known fault, the end of its support, or a fix this repo needs. A newer version alone is not a reason.

## What reaches the running app

In the running servers: `ws`. Anyone who can open the game can open the socket. The other findings, 17 of them critical, are in the docs site's build, which runs only on the deploying machine.

## What changes

| Folder | `npm audit` today | After |
|---|---|---|
| root | 50 (17 critical, 4 high, 29 moderate) | 0 |

The After column was tested on a copy of each lockfile. On 2026-12-12 that lockfile also went through an install, the typecheck, the tests and a build in a container on Node 26.15.0; Task 63 has the result. No lint, no image build and no run on Node 24 yet; that is this brief's job.

| Package | Now | To | Where | Why |
|---|---|---|---|---|
| `ws` | 8.21.0 | 8.23.2 | `games/citadel/server/package.json`, `games/farm/server/package.json` | a client can exhaust the server's memory with pings whose answers it never reads |

Add to `overrides` in the root `package.json` (the block may not exist yet):

```json
{
  "@docusaurus/core": {
    "tinypool": "^2.1.2"
  },
  "serialize-javascript": "^7.0.5",
  "postcss-selector-parser": "^7.1.6",
  "sockjs": {
    "uuid": "^11.1.1",
    "websocket-driver": "^0.8.3"
  },
  "css-what": "^8.1.0"
}
```

- `@docusaurus/core`: `tinypool`, **critical**: code execution through polluted worker options, in the docs' build
- `serialize-javascript`: code execution through a crafted object, in the docs' build
- `postcss-selector-parser`: a crafted selector overflows the parser, in the docs' build
- `sockjs`: the docs' dev server (`websocket-driver`, **critical**, `uuid`)
- `css-what`: a crafted CSS selector overflows the parser, under the docs' build tools

These follow inside the ranges the lockfile already allows: `cross-spawn` 7.1.2, `http-proxy-middleware` 2.0.12, `image-size` 2.3.0, `minimatch` 11.0.12, `serialize-javascript` 7.1.5, `terser` 5.51.4, `tinypool` 2.2.0, `uuid` 11.1.1, `websocket-driver` 0.8.3.

| Image | Now | To | Why |
|---|---|---|---|
| Node, in `infrastructure/Dockerfile`, `infrastructure/README.md`, `docs/getting-started.md` | 24.22.1 | 24.24.0 | two security releases (2026-11-10 and 2026-12-07): faults in the HTTP parser, HTTP/2 and TLS that a request can reach |

## Decisions

All settled. None is open.

- **This repo had none of the docs overrides the others got on 2026-10-23**, so it takes the whole set.
- **The documents say `node:24-alpine`** while the image names an exact version. Write the exact version, with the line that the image is the place to change it.
- **Node 26 comes next, in Task 63.** 24.24.0 is the safe stop on the way, and the fallback. Built in one run, the two need one image build, after Task 63.
- **If one new version breaks something a small change can't fix, leave that one at its old version**, finish the rest, and say so in the outcome and in a todo. Nothing here is worth a rewrite.
- **Never `npm audit fix --force`.** What it offers here are downgrades.

## What to do

1. House-style first, as its own commit: `npm run house-style:sync -- house-style-v1.9.0`, then `eslint` 10.17.0 and `typescript-eslint` 8.75.0 in the `package.json` beside it. Fix what the newer lint finds without lowering a rule.
2. Set the versions and the overrides above. Then `npm install --ignore-scripts`, and `npm update --ignore-scripts tinypool serialize-javascript postcss-selector-parser uuid websocket-driver minimatch image-size css-what`, because a plain install keeps the old copies the lockfile already holds. Then `npm audit fix --ignore-scripts`.
3. The image, as its own commit: the new Node in the files named above. Then `grep -rn '24\.22\.1\|bookworm' --include='*.md' docs corpus/wiki README.md`: change the lines that say what runs today, and leave the dated ones.
4. Run `npm run check` at the root, and the docs build in `docs`.
5. Don't build the image: the controller does that after the hand-back.

## Files you OWN

- Every `package.json` named above, and `package-lock.json`
- `vendor/house-style/`, through the sync only
- `infrastructure/Dockerfile`, `infrastructure/README.md`, `docs/getting-started.md`
- `corpus/wiki/status.md`, the pages that name a version, `corpus/log.md`

## Files you must NOT touch

- The app's source, except where a new version's types or lint force a change. Name each one in the outcome.
- The lint rules and the compiler's flags, and any `.env`

## Acceptance

- `npm audit` reports 0, and `npm ci` passes with install scripts still blocked.
- The checks of the last step all exit 0, and the docs build reports no broken link.
- `npm ls ws` shows 8.23.2 or later and nothing older, apart from the 7.5.15 under the docs' dev server.
- A two-client session in each game: both players move, and the second one can leave and come back.
- The controller's image build passes, its container answers its health check, and `node --version` in it says v24.24.0.
- The outcome names the owner step: deploy `farm-valley` and `citadel` and its docs.
- `bash corpus/lint.sh` is clean.

## Outcome (2026-12-14)

Built as written; nothing left at an old version. Commits: house-style 1.9.0 with eslint 10.17.0 and typescript-eslint 8.75.0 (the newer lint found nothing, and check-base-ui has no web root here); `ws` 8.23.2 in both servers plus the five overrides, then `npm install`, the `npm update` of the named packages and `npm audit fix` (no `--force`); the image's Node 24.24.0 in `infrastructure/Dockerfile`, `infrastructure/README.md`, `docs/getting-started.md` and the status page's line. No app source changed.

- `npm audit` at the root: 0 (was 50). `npm ci --ignore-scripts`: exit 0. `npm ls ws`: 8.23.2 in both servers and under webpack-dev-server; the only older copy is 7.5.15 under webpack-bundle-analyzer, the docs' build tool.
- `npm run check`: exit 0 (typecheck, lint, format:check, check:conventions, test). The docs build (`npm run docs` in `docs`): exit 0, no broken link.
- **Tests the full check ran** (test files, tests; `@engine/wasm-modules` runs its sha256 drift script, not Vitest, and `@mathquest/sim-core` has 1 skipped test):

| Workspace | Files | Tests |
|---|---|---|
| `@citadel/client` | 42 | 612 |
| `@citadel/server` | 6 | 38 |
| `@citadel/sim-core` | 42 | 332 |
| `@engine/core` | 74 | 817 |
| `@engine/ui` | 16 | 232 |
| `@farm/atlas-recipes` | 2 | 8 |
| `@farm/client` | 40 | 301 |
| `@farm/server` | 6 | 123 |
| `@farm/sim-core` | 92 | 937 |
| `@game-engine/portal` | 1 | 12 |
| `@hollow/client` | 41 | 375 |
| `@hollow/sim-core` | 48 | 342 |
| `@mathquest/atlas-recipes` | 1 | 2 |
| `@mathquest/client` | 16 | 191 |
| `@mathquest/sim-core` | 13 | 389 |
| `@tool/atlas-builder` | 4 | 30 |
| `@tool/citadel-sim` | 1 | 8 |
| `@tool/hollow-sim` | 5 | 68 |
| `@tool/image-patches` | 1 | 3 |
| `@tool/recipe-export` | 1 | 2 |
| `@tool/recipe-import` | 2 | 19 |
| `@tool/run-sim` | 2 | 27 |
| Total | 456 | 4868 |

- **Two-client sessions** (dev servers and headless Chromium, software rendering, so about 1 to 8 frames a second; the browsers were scripted to share one client id, because Farm's client makes a fresh id per page and so never shares a run by itself).
  - Farm: client A started the run and got `attach owner:true`; client B joined the same run and got `owner:false`. Both received the snapshot stream (A 333 snapshots in the first stretch, B 98 after joining at tick 213). A's `D` key sent input and Pip's x moved 2120 to 2280 on both clients. B's own key presses sent no input (a non-owner sends none). B closed its page, opened a new one and reattached to the same run at tick 714 with Pip still at x 2280, `owner:false`, and the world kept moving for A.
  - Citadel (`?mp`, server on 8788): A got `isHost:true`, player 0; B joined mid-run (tick 173) as player 1; both got a snapshot and a roster every tick. B closed and reopened and joined as player 2 at tick 468; A kept receiving. No failure, so no recorded breakage in citadel-mp-deprecated.md came up. Not tried: placing a building from either client (the server's own tests cover the socket).
- **Not run here:** the image build, its health check and `node --version` in it (the controller's step).

**Owner steps:** from the vps-deploy checkout, `node cli.ts farm-valley server` (the sim server's `ws` and the image's Node; `all` only if the Farm client's built output changed, and nothing in it changed here) and `node cli.ts game-engine-docs deploy`. Citadel's server is not deployed, so `citadel` needs nothing for this brief. Task 63 follows and names its own steps once for both.
