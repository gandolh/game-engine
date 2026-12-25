# Game Engine

A small TypeScript game engine and the four browser games built on it: a farming sim, a town builder, a 3D village that
lives for generations, and a math game for primary school.

<p align="center">
  <img src="docs/images/four-games.webp" width="100%" alt="The four games. Top left, Farm Valley: pixel-art farm islands joined by bridges, with a panel listing each farmer's gold and crops. Top right, Citadel: an isometric village with a mill, a field, houses and a chapel along a road. Bottom left, Hollow: red-roofed 3D houses beside a chronicle and charts. Bottom right, MateQuest: a knight facing a dragon above the problem 6 - 2 = ?">
</p>
<p align="center"><sub>Farm Valley, Citadel, Hollow, MateQuest</sub></p>

**Status:** Personal project, in development since May 2026. All four games are live, and so is a portal that lists
them. The [status page](corpus/wiki/status.md) says where each one stands.

## The games

| Game | What you do | Path |
|---|---|---|
| Farm Valley | Farm as Pip among 20 AI farmers, or only watch. The richest after 100 days wins | `/farm-valley/` |
| Citadel | Place homes, fields, a mill and roads, and watch the town live. In cozy mode setbacks pass, in challenge mode a fire or a raid can end you | `/citadel/` |
| Hollow | Found a village, then follow its friendships, births, thefts, leaders and deaths. It's also a research tool with exports | `/hollow/` |
| MateQuest | Fight through a map where solving the problem is the attack. Romanian grades I to IV, in Romanian or English | `/mathquest/` |

They need a computer. A phone's screen is too small for all four.

## Screenshots

MateQuest: pick a grade and a path, choose Attack, and the answer lands as damage. The dragon shows its next strike
before it comes.

<img src="docs/images/mathquest-combat.gif" width="100%" alt="MateQuest: the grade picker, the map, then a fight. The player picks Atacă and answers 6 - 2 with 4, and the dragon drops from 24 to 16 as it hits back. Then 4 - 4 is answered with 0, and it drops to 8">

| Hollow: what happened, and the numbers | Farm Valley: the farmers |
|---|---|
| ![Hollow's left panel: year-19 events such as Wrenfield shares materials with community #1 and Jorwick steals from Pellmund, above charts of population, births and deaths](docs/images/hollow-chronicle.webp) | ![Farm Valley's Farmers panel on the first morning: Cora, Atticus and Hannah with their gold, crops, action points and skills](docs/images/farm-farmers-panel.webp) |

![The portal, with a card for each of the four games](docs/images/portal.webp)

[docs/images/shots.md](docs/images/shots.md) says how each image was made.

## How it works

The engine has an entity-component system, a fixed-step loop, a WebGL2 renderer for 2D and 3D, input and animation. No
game imports another and the engine imports no game; a test fails if one does.

Each game's simulation runs apart from the drawing, in a Web Worker or, for Farm Valley, a Node server, and the browser
draws the snapshots it sends. It uses no clock and no `Math.random`, so the same seed always gives the same run. You can
check that without a browser:

```console
$ CHECK_DETERMINISM=1 MAX_DAYS=5 TICKS_PER_DAY=20 npm run sim
Determinism check — 1 seed(s), 5 days @ 20 ticks/day (parallel, up to 2 workers)
  seed 0xc0ffee: MATCH (5 day snapshots, 21 farmers)
DETERMINISM CHECK PASSED — all seeds reproduced identically.
```

The art is code too: sprites are grids of characters and Citadel's buildings are meshes, drawn into an atlas.

There's no editor, no npm package and no API reference. To ship your own game, use Phaser or Godot. This one is for
reading: a small engine with the reason for each decision written down.

## Run it locally

You need Node 26 and npm 11.21.3 or later.

```bash
npm install
npm run dev          # Farm Valley on http://localhost:5173, its simulation on port 8787
npm run citadel      # http://localhost:5174
npm run hollow       # http://localhost:5175
npm run mathquest    # http://localhost:5176
```

[docs/getting-started.md](docs/getting-started.md) covers the portal, other ports, the checks and the simulations
without a browser.

## Project layout

| Path | What lives there |
|---|---|
| `engine/` | The engine, its in-canvas UI kit, and pathfinding and noise in WebAssembly |
| `games/` | One folder per game: `sim-core`, `client`, and a `server` where there is one |
| `portal/` | The page that lists the games |
| `tools/` | Simulations without a browser, and the atlas builder |
| `examples/` | A small project outside the workspace that installs the packed engine |
| `infrastructure/` | The container image for Farm Valley's server |
| `docs/` | The docs site, the guides, and the images used here |
| `corpus/` | The design wiki: decisions, status and the work that built it |

## Docs

- [docs/](docs/README.md): setup, and [the four games](docs/games.md) in more detail
- [The engine](docs/docs/architecture.mdx) and [its patterns](docs/docs/patterns.mdx), from the docs site at
  `/game-engine/docs/`
- [corpus/](corpus/index.md): the design wiki

## License

[MIT](LICENSE)
