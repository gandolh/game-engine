---
summary: What the unslop pass changed in the games' and portal's text and look: researched 2026-12-01 (brief 36), built 2026-12-05 (briefs 47 and 48) and 2026-12-09 (brief 49, the emoji). Words: 79 findings, 48 Change, 7 Owner, 24 Keep, plus 55 Change rows in sim-core text that reaches the screen (taken). Look: detector 0 hits on 19 files, 1 on 27 DOM-panel files; 11 judged findings, 1 Change, 10 Keep. The owner took every call's recommendation.
updated: 2026-12-09
---

# AI tells in the games' text and look

Research for [brief 36](../briefs/done/36-find-the-ai-tells-in-the-ui-text.md), which changed nothing outside `corpus/`. The
owner approved [the todo](../todos/unslop-the-ui.md) on 2026-12-05 with each owner call's recommendation, and
[brief 47](../briefs/done/47-unslop-the-games-text-and-look.md) built its rows, calls 1, 2, 4, 6 and 7 and the look row;
[brief 48](../briefs/done/48-mathquest-shows-a-topics-mastery-as-treapta.md) built call 5, and
[brief 49](../briefs/done/49-the-games-draw-no-emoji.md) built call 3 on 2026-12-09: Hollow's action glyphs and
the grave-digger's cue are `@engine/ui` icons on a `HOLLOW_PAL` ramp, and Farm's trophy pop reads `Won`. The page below
is the research as written; the before-and-after tables now describe the code's past and present.
Quoted strings are copied from the source as of 2026-12-01. The games were never on the redesign board, so no approved
design binds them. The only rulings read were [engine-ui.md](engine-ui.md), [mathquest-ui.md](mathquest-ui.md) and
[glossary.md](glossary.md).

## Summary

| Part | Measure | Count |
|---|---|---|
| Words | UI strings read (a TypeScript-AST count of string and template literals, each ternary branch once, after dropping key codes, CSS, internal errors and name lists) | about 630 |
| Words | Files read | 295 source files in the brief's paths scanned; 61 hold UI strings; 5 `index.html` files read |
| Words | Findings in the brief's paths | 79: 48 Change, 7 Owner, 24 Keep |
| Words | Change, by pattern (a row can carry two) | 13 (dashes): 33. 11 (one thing, two names): 7. 14 (colon): 2. 17 (title case): 2. 20 (exclamation): 2. 27 (vague): 2. 29 (passive): 1. UI forms (capitals, one message two ways, one link three ways): 3 |
| Words | Sim-core text that reaches the screen (outside the brief's paths, labelled) | 55 Change rows: 54 em dashes, 1 em dash plus a shouted word and an exclamation |
| Words | Curly quotes, `…` quotes, emoji in UI strings | 0 curly quotes (straight apostrophes everywhere). 4 emoji sets, see owner call 3 |
| Look | Files given to the detector | 19 (9 `.ts`, 5 `.css`, 5 `.html`); 20 with `--no-config` |
| Look | Detector hits, by rule | 0 on the brief's paths, with config and with `--no-config`. 1 (`side-tab`) in an extra run over 27 DOM-panel `.ts` files |
| Look | Judged findings | 11: 1 Change, 10 Keep |

The games are clean of the loud tells: no AI vocabulary, no "Oops", no "Successfully", no title-case headings beyond two
labels, no gradients, glows or purple. Nearly all the slop is one habit, the em dash (32 lines in the clients, about 60 in the
sim cores) and the hyphen standing in for it. The second cluster is naming drift inside one screen (morale, mood and
happiness for one stat, a run called three things in Romanian). The look is flat, palette-bound and nearly clean.

## What was searched

- **Words.** `games/*/client/` (non-test `.ts`, `.css`, `.html`), `engine/ui/src/` (a11y mirror and widgets, which draw
  the labels the games pass in), `portal/`, each `index.html`, and MateQuest's `games/mathquest/client/src/strings.ts`.
  `games/mathquest/sim-core/src/i18n.ts` holds no UI text (a locale type and a default). There is no web manifest.
  Left out: tests, comments, logs, `atlas-recipes/`, `engine/ui/src/text/glyphs/`, and the sim cores' logic, except the
  labelled group below.
- **Greps.** Over every string the extractor found: `—`, `–`, `…`, `...`, `“ ” ‘ ’`, `!`, ` - ` as a dash, capitals of four
  letters or more, emoji and symbol ranges, the skill's AI-vocabulary and jargon lists plus the brief's list (additionally,
  crucial, delve, enhance, seamless, robust, leverage, utilize, empower, elevate, unlock, journey, vibrant, effortless,
  powerful), and `Oops|Whoops|Uh oh|Successfully|Something went wrong|Please |Welcome to|Get started|Let's|Click here`.
  The vocabulary, the phrases and the curly quotes matched nothing. Every string-bearing file was then read, and the names
  each game uses were set against [glossary.md](glossary.md).
- **Romanian.** MateQuest's strings were read for the patterns, not the word lists. Diacritics are comma-below
  everywhere (no cedilla ş or ţ). No English-style quotes. The two locales are both reachable (the
  RO/EN toggle in `games/mathquest/client/src/ui/map-screen.ts:788`).
- **The canvas font.** Farm, Citadel and MateQuest draw most text with `@engine/ui`'s bitmap font: ASCII plus the 22 code
  points in `engine/ui/src/text/fonts.ts:38` (comma-below Romanian letters, `×`, `†`, `★`, `♥`, `♠`, `✓`, `◆`, `←`, `→`, `·`,
  `—`, `…`). Anything else draws `?`. Every proposal stays inside the set. The widget labels also reach the page as
  hidden text through `engine/ui/src/a11y/mirror.ts`, so the canvas words are the screen-reader words.
- **Look.** On 2026-12-01 from the repo root:
  `node <run folder>/impeccable/scripts/detect.mjs --json portal/index.html portal/src games/farm/client/index.html
  games/citadel/client/index.html games/hollow/client/index.html games/mathquest/client/index.html games/*/client/src/*.css`.
  Stderr was empty, so it did not run degraded. Result `[]`. The same list plus `games/hollow/client/render3d-demo.html`
  with `--no-config --no-design-system --no-inline-ignores`: `[]`. The repo has no impeccable config and no `DESIGN.md`.
  The 19 files include `portal/src/portal.test.ts` and two `.d.ts` files. The detector reads `.html`, `.css`, `.tsx`,
  `.ts` and the like. Farm has no stylesheet and Hollow sets its colours in TypeScript, so a third run covered the 23
  non-test `.ts` files in `games/hollow/client/src/` plus Farm's `juice.ts`, `render-loop.ts`, `fault-banner.ts` and
  `fatal.ts`: one hit. JSON stayed in the session scratchpad.
- **Left out.** Rendered checks (contrast, overflow, motion). The canvas HUDs are not judged for look. Canvas motion the
  detector cannot read, named for the owner: the pulsing Pip's-farm marker (`games/farm/client/src/main/pip-farm-marker.ts:77`),
  an overshoot ease on a leaderboard rank bump (`games/farm/client/src/ui/canvas/leaderboard.ts:124`) and the pulsing
  catchment tint (`games/citadel/client/src/render/citadel-renderer.ts:524`).

## The words, before and after

All 48 Change rows, with the tests that move, are in the todo. The ones that show each pattern best:

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `portal/src/main.ts:58` | `` `${game.title} — Games` `` | `` `${game.title} · Games` `` (also lines 79, 100) | 13 |
| `games/farm/client/src/main/render-loop.ts:140` | `"Connection lost — reload the page to reconnect."` | `"Connection lost. Reload the page to reconnect."` | 13 |
| `games/farm/client/src/ui/canvas/inventory.ts:86` | `"Drag items to rearrange - top row is the hotbar - E or Esc to close"` | `"Drag items to rearrange. The top row is the hotbar. E or Esc closes."` | 13 |
| `games/citadel/client/src/ui/inspect-panel.ts:252` | `"Slowed — needs a worker"` | `"Slowed: needs a worker"` (lines 253, 254 the same) | 13 |
| `games/citadel/client/src/ui/inspect-panel.ts:191` | `"Rate: —"` (a blank) | `"Rate: none"`; the Citadel HUD already says `Keep: none` | 13 |
| `games/citadel/client/src/ui/siege-hud.ts:79` | `building(s) burning!` | `building(s) burning` (line 87: `sick!` loses its mark) | 20 |
| `games/citadel/client/src/ui/new-game-modal.ts:18` | `"A living town is waiting for you."` | `"The town is already running."` (the Cozy start opens on a town, [citadel-decisions.md](citadel-decisions.md) #25) | 27 |
| `games/citadel/client/src/ui/new-game-modal.ts:19` | `"Setbacks pass: fires burn out, the sick recover,"` | `"Setbacks pass. Fires burn out, the sick recover,"` | 14 |
| `games/citadel/client/src/ui/building-info.ts:23` | `Boosts villager morale nearby.` | `Raises villager happiness nearby.` (line 37 says `mood`) | 11 |
| `games/farm/client/src/ui/canvas/diegetic-hud.ts:34` | `"Notice Board"` | `"Notice board"` (`panels.ts:194` already says so) | 17 |
| `portal/src/fit.ts:8` | `"This game is unavailable for phones or tablets."` | `` `This game needs a window at least ${MIN_WIDTH} by ${MIN_HEIGHT} pixels.` `` (the check is a window size, line 5) | 27 |
| `games/hollow/client/src/render3d/app.ts:136` | `"3D rendering could not start — WebGL2 is unavailable in this browser. This is "` (lines 136-141) | "3D rendering could not start because WebGL2 is unavailable. Browsers have shipped WebGL2 since 2017, so the usual cause is disabled hardware acceleration or a VM or sandbox with no GPU. Turn on hardware acceleration in your browser's settings, or open the page in another browser or on another machine. The simulation and chronicle keep running." | 13, 29 |
| `games/hollow/client/src/inspect-panel.ts:151` | `"this agent"` | `"this villager"` (the glossary reserves agent for the engine sense) | 11 |
| `games/mathquest/client/src/strings.ts:220` | `` `${nodes} noduri vizitate — PS Războinic: ${hp}/${maxHp}` `` ("N nodes visited, Warrior HP") | `` `${nodes} locuri vizitate. PS Războinic: ${hp}/${maxHp}` `` ("N places visited"); the a11y status at line 204 already says `Locuri trecute` | 13, 11 |
| `games/mathquest/client/src/strings.ts:286` | `"(repornește rulajul)"` ("restarts the run") | `"(repornește rularea)"`; the run is `Rulare nouă` at line 214, and line 288 calls it `drumul` | 11 |

**Sim-core text that reaches the screen** (55 rows, a group to take or drop with owner call 1). Same fix, the em dash:

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `games/farm/sim-core/src/systems/event-feed/system.ts:419` | `Final stretch — ${leaderName} and ${secondName} separated by ${gapStr}%` | `Final stretch: ${leaderName} and ${secondName} separated by ${gapStr}%` | 13 |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:26` | `A storage barrel — just scenery.` | `A storage barrel. Just scenery.` (24 tooltips in this file) | 13 |
| `games/citadel/sim-core/src/systems/placement.ts:252` | `Day ${state.day}: can't build a ${buildingType} there — outside your territory.` | `... there. Outside your territory.` (13 toasts in six files) | 13 |

## Keep, with the reason

| Where | Text | Reason |
|---|---|---|
| `portal/src/games.ts:15,17-18` | Farm pitch and description | Plain, and the numbers (twenty, a hundred) match `home-screen.ts:69` |
| `portal/src/games.ts:26,28-29` | Citadel pitch ("cozy", "road by road") | `Cozy` is the mode's name, and the road line says how the game plays |
| `portal/src/games.ts:37,39-41` | Hollow pitch | The four verbs are the four systems in [hollow-overview.md](hollow-overview.md) |
| `portal/src/games.ts:52-53` | MateQuest description | States the language and the curriculum |
| `portal/src/main.ts:48`, `portal/index.html:6,11` | Intro, meta description, `noscript` | Plain; the colon precedes a list |
| `games/farm/client/src/ui/canvas/playback-controls.ts:8-48` | Help text, 32 strings | One imperative fact per line |
| `games/farm/client/src/main/fatal.ts:4`, `games/farm/client/src/ui/canvas/fatal.ts:35` | `Failed to boot: ${msg}` | Names the cause |
| `games/farm/client/src/main.ts:226,254,337` | `Loading assets…`, `Building world…`, `Starting sim…` | Real waits, one ellipsis form |
| `games/farm/client/src/main.ts:295,298,302` | Share status | Says what happened |
| `games/citadel/client/src/ui/build-bar.ts:178-182` | `Road: drag to connect buildings` and four more | Label then action, the panel's idiom |
| `games/citadel/client/src/ui/building-info.ts:15-39` (22 lines other than 16, 23, 37) | Building descriptions | Plain, one job each; numbers in them are under Found while reading |
| `games/citadel/client/src/ui/new-game-modal.ts:27-29,56-57` | `An empty valley, and no grace period.`, `Survive, or be sacked.`, the heading | State the rules |
| `games/citadel/client/src/main/sim-client.ts:109` | `Every home is prospering.` | In-world toast; `toast.ts:21` matches `prosper` for its tone |
| `games/citadel/client/src/ui/inspect-panel.ts:135,142` | `Cost: ... (Needs ...)`, `(can't afford)` | Plain |
| `games/hollow/client/src/chronicle-format.ts:152-277` | Chronicle lines (`Famine strikes: ...`) | In-world voice, no mechanical tell; the colon precedes data |
| `games/hollow/client/src/dashboard-panel.ts:28-65` | `wealth gini`, `Gene drift (mean)` | Terms of art on a research instrument |
| `games/hollow/client/src/persona-setup-panel.ts:96` | `Choose your founders' archetypes, fine-tune their genes, set a seed, then start the town.` | A list of the form's real steps |
| `games/hollow/client/src/export-panel.ts:40` | `events.jsonl is missing the oldest ... (chronicle buffer cap reached)` | Says what and why |
| `games/hollow/client/src/render3d-demo.ts:138,331`, `render3d-demo.html:6` | Demo page text with `—` | `npm run demo3d` page, not shipped |
| `games/mathquest/client/src/strings.ts:106-285` and `292-471` (rest) | The other 120 strings, both locales | Parallel, plain, comma-below diacritics |
| `games/mathquest/client/src/strings.ts:288,474` | `localeSwitchNote` | Drawn nowhere; only `strings.test.ts:39` reads it |
| `games/mathquest/client/src/strings.ts:186-196,253-260` | Zone names (`Pădurea Adâncă`), topic names | Proper names and in-world voice |
| `games/*/client/index.html` `<title>` | `Farm Valley`, `Citadel`, `Hollow`, `MateQuest` | Proper names |
| `games/citadel/client/src/main/settings.ts:18-63` | `keywords:` strings | Search keywords, never shown |
| `games/citadel/client/index.html:24-27` | `Settings`, `Save`, `Load` | Plain labels |

## The look, before and after

| File and line | What is there | Verdict | Rule or test point |
|---|---|---|---|
| `games/hollow/client/src/chronicle-panel.ts:122` | A 3 px left stripe in the category colour on every chronicle row | Change: swap for the 8 px swatch the dashboard legend draws (`style.css:111-117`) | `side-tab` (detector) |
| `games/hollow/client/src/inspect-panel.ts:47`, `dashboard-panel.ts:94`, `chronicle-panel.ts:54` | 2 px navy one-sided borders | Keep: docked-rail dividers against the canvas, not a card accent | Side border |
| `games/hollow/client/src/style.css:53-60` | Round-cornered filter chips | Keep: toggle buttons with `aria-pressed`, not an eyebrow chip | Eyebrow chip |
| `games/hollow/client/src/style.css:55,130,158,174,183,203,223,279` | Eight button classes, each `border: none; border-radius: 3px` | Keep: identical shape, sizes 10 to 14 px by role, one large Start button | One control styled many ways |
| `games/hollow/client/src/style.css:111-117` | 8 px round legend swatch | Keep: a chart key, not a pulsing dot | Pulsing dot |
| `portal/src/style.css:93-98` | Game cards: 2 px border, card art, pixel heading, pitch, no shadow | Keep: a grid of games has to show each game | Thin border with soft shadow |
| `portal/src/style.css:131-137` | `Computer only` tag after the pitch | Keep: states a fact, not a kicker above a heading | Eyebrow chip |
| `portal/src/main.ts:25` | Headings drawn as pixel canvases with the text kept hidden beside them | Keep: the games' own font, real text for readers | Display font in labels |
| `games/farm/client/src/main/render-loop.ts:140-154` | Fixed bold monospace banner, flat colour | Keep: plain error band, no icon or glow | Product slop test |
| `games/farm/client/src/main/juice.ts:358` | `text-shadow: 0 1px 2px` on floating popups | Keep: legibility on a moving world, one pixel of shadow | Glows |
| `games/citadel/client/src/style.css:18-45` | HUD strip of flat 1 px buttons | Keep: three controls, nothing decorative | Product slop test |

Searched and not found: gradient text, glows or halos, purple-to-blue, numbered section labels, icon tiles over headings,
cards in cards, bounce easing in the DOM, all-caps body text, display fonts (the type is monospace or the pixel font).
Emoji as icons is owner call 3.

## Owner calls

Answered 2026-12-05: the owner took each recommendation.


1. **Sim-core text that reaches the screen.** 55 rows in the todo's last group (Farm 42, Citadel 13). The brief leaves
   sim cores out, yet these show on screen as written. Phrases other code matches stay unchanged.
   - Include the group: one pass fixes every dash.
   - Leave it: the pass stays in the clients, and the sim cores keep their text.
   - Recommendation: include. Farm's sim runs on the server, so it adds a Farm server deploy (see below).
2. **Capitals typed into strings.** `[LOCKED: needs ${reqTier}]` (`games/citadel/client/src/main/build-controls.ts:75`),
   `KEEP SACKED` (`games/citadel/client/src/ui/siege-hud.ts:68`), ` • STARVING` (`games/hollow/client/src/inspect-panel.ts:66`),
   `PIP'S FARM` (`games/farm/client/src/main/pip-farm-marker.ts:23`).
   - Sentence case: `Locked: needs Village`, `Keep sacked`, `starving`, `Pip's farm`. `siege-hud.test.ts:71,79,84,87,88` move.
   - Keep: an alert state is meant to stand out, and the marker is tiny.
   - Recommendation: change the three panel texts (the colour already marks the alert), keep the marker.
3. **Emoji as icons.** `games/hollow/client/src/render3d/glyphs.ts:2-12,25` tags actions with 🍞 🎁 🤝 🤛 📖 👕 💥 💬 ⚒ ⚖ ⚔
   ⛏ while occupations use letters, and `games/farm/client/src/main/juice.ts:93,105` pops 🏆 and ✗. Emoji bring their own
   colours, which the fixed-palette rule forbids ([CLAUDE.md](../../CLAUDE.md)).
   - Keep: readable at a glance.
   - Replace with letters or the engine's icon atlas, in a brief of their own since it touches rendering.
   - Recommendation: replace. Farm's pair can take text (`1st!` sits beside them).
4. **Exclamations in MateQuest's combat cues.** `Victorie!`, `Lovitură!`, `Vindecare!`, `Scut!`, `Ratat!`, `Ai învins!`,
   `Ai avansat!`, `Pradă!` (`games/mathquest/client/src/strings.ts:123,148-150,153,215,223,225`) and the English eight
   (lines 309, 334-336, 339, 401, 409, 411). Farm's `Drought!` and `1st!` (`games/farm/client/src/main/juice.ts:69,97`) are the same kind.
   - Keep: one word each, the reward beat of the game.
   - Drop the marks.
   - Recommendation: keep. They are game voice, and each says what happened.
5. **`Nivel` for two things.** `strings.ts:245` shows the hero's level as `Nivel N`, and `strings.ts:278` shows a topic's
   mastery tier as `· Nivel N` (English `Level` at 431 and 464). The glossary says mastery is not a level.
   - Rename the tier: `Treapta N` and `Tier N`.
   - Keep both as `Nivel`.
   - Recommendation: rename. The owner reads the Romanian.
6. **`Pop` in Citadel's HUD.** `games/citadel/client/src/ui/resource-hud.ts:56,107` says `Pop N/M`. The glossary avoids `pop`.
   - `Villagers N/M`, which may not fit the HUD row.
   - Keep `Pop`, the genre's usual short form.
   - Recommendation: change, and check the fit in the pass.
7. **Title case on in-world names.** Farm's tile labels (`games/farm/sim-core/src/snapshot-builder/constants.ts:28,29,31,33,43,47,49,50`:
   `Potted Plant`, `Lamp Post`, `Hay Bale`...) and Citadel's goods after a label (`games/citadel/client/src/ui/villager-panel.ts:44`
   `Carrying: Bread`, `inspect-panel.ts:240` `Flow: Grain → Flour`).
   - Sentence case: `Potted plant`, `Carrying: bread`.
   - Keep the capitals.
   - Recommendation: sentence case for tooltip heads, keep the goods after a label.

Curly apostrophes: 0 lines, nothing to decide.

## What the pass would do

- **Files.** The 48 Change rows touch 26 client, portal and MateQuest files, listed per row in the todo. The Hollow stripe is
  one more (`chronicle-panel.ts`). Owner call 1 adds 13 sim-core files, calls 2 to 7 add their lines.
- **Tests that move.** `portal/src/portal.test.ts:67`; in `games/farm/client/src/ui/canvas/`: `event-feed.test.ts:27`,
  `diegetic-hud.test.ts:39`; in `games/citadel/client/src/ui/`: `inspect-panel.test.ts:84,91,97,125,138`,
  `villager-panel.test.ts:55`, `siege-hud.test.ts:98,109`; in `games/hollow/client/src/`: `inspect-panel.test.ts:137`,
  `dashboard-panel.test.ts:46`. Fixtures that copy a string and pass either way: `siege-hud.test.ts:124-125`,
  `main-renderer-unavailable.test.ts:22-27`, and for call 1 `audio.test.ts:41,79`, `juice.test.ts:87,97`; call 1 also moves
  `games/citadel/sim-core/src/systems/disease-counterplay.test.ts:280`. No e2e specs exist.
- **Deploy.** Static stacks from vps-deploy: `node cli.ts <stack> deploy` with `games-portal`, `citadel`, `hollow` and
  `mathquest` (the sim runs in a Worker, so Citadel's sim-core text ships with it). Farm's sim-core text runs on the Farm
  server, so call 1 adds `node cli.ts farm-valley all`. MateQuest has been live since 2026-11-28 (brief 14);
  [status.md](status.md) still lists the portal as not deployed.
- **Size.** Sonnet, two commits: the client, portal and MateQuest rows with their tests, then the sim-core group if
  taken. Calls 3 and 5 are separate briefs. `npm run check` once at the end.

## Found while reading

No pattern, so outside the counts.
- `games/mathquest/client/index.html:2` says `lang="en"` and the default locale is Romanian (`sim-core/src/i18n.ts:3`).
  No code sets `documentElement.lang`, so a screen reader reads the Romanian mirror as English.
- `games/citadel/client/src/ui/building-info.ts:19,27,30` say `Needs 2 workers` for the woodcutter, quarry and mine, but
  `games/citadel/sim-core/src/entities/building.ts:154,208,232` give each `workerSlots: 1`. A wrong fact, not a tell.
  Lines 15, 33-35 copy `6`, `5`, `10` and `8` from that file's `housingCapacity` and `defenseStrength`; they match today.
- `games/mathquest/client/src/strings.ts:282,468` hard-code `/12` (four topics at tier 3, `run/mastery.ts:36-41`).
- `games/farm/sim-core/src/run-recap/index.ts:44` draws `⚔`, which is outside the font's set, so the rivalry line would
  show `?` on the game-over canvas (`games/farm/client/src/ui/canvas/game-over.ts:137`).
- `games/hollow/client/src/chronicle-format.ts:277` prints `Event: ${o}` with a raw ontology key for an unknown event.
