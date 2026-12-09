# Task 49: the games draw no emoji

**Origin:** owner call 3 in [ai-tells.md](../../wiki/ai-tells.md), approved 2026-12-05 with its recommendation
("replace") as part of [the unslop pass](../done/47-unslop-the-games-text-and-look.md), which left it to a brief of its
own because it touches rendering.

**Builder:** Opus. New pixel icons, authored with the icon sheet open, and a 3D overlay checked in a browser.

**Depends on:** none.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Emoji bring their own colours, which the fixed-palette rule forbids (see the root `CLAUDE.md`). Two places draw them:

- **Hollow's action glyphs.** `games/hollow/client/src/render3d/glyphs.ts` maps eleven actions to a glyph that
  `overlay.ts` draws with `fillText` over each villager: eight emoji (🍞 eat, 🎁 gift, 🤝 share, 🤛 help, 📖 teach,
  👕 steal, 💥 sabotage, 💬 rumor) and three symbols (⚒ work, ⚖ trade, ⚔ attack). Occupations already use letters
  (`F`, `M`, `C`, `T`, `K`, `+`), except the grave-digger's ⛏.
- **Farm's juice pops.** `games/farm/client/src/main/juice.ts` pops `🏆` when a farmer wins an auction and `✗` on a
  misfortune, beside the text pops `1st!` and `!`.

`@engine/ui`'s icon set (`engine/ui/src/icon/icons.ts`) is 16 px recipes of shade indices, never colours: the consumer
gives a three-colour ramp from its own palette. It already holds `bread` and `tools`. Its header comment sets the rule
for new icons: author each one with `npx tsx engine/ui/tools/icon-sheet.ts` open.

## Decisions

All settled.

- **Hollow draws its action glyphs from icon recipes**, through `@engine/ui/icon`, on a `HOLLOW_PAL` ramp. `eat` takes
  `bread` and `work` takes `tools`; the other nine actions and the grave-digger get new recipes in the same set.
  Hollow gains `@engine/ui` as a dependency (pinned, like the other games); the layering allows it.
- **Farm's trophy becomes text:** `Won`, in the positive pop's colour, as `1st!` is. `✗` stays: it is a text glyph
  drawn in the pop's palette colour, with no colour of its own.
- **No sim change.** The actions and occupations the snapshot carries stay as they are.

## Files you OWN

- `games/hollow/client/src/render3d/glyphs.ts`, `overlay.ts` and their tests; `games/hollow/client/package.json` (the
  dependency only).
- `engine/ui/src/icon/icons.ts` (new recipes only) and its tests.
- `games/farm/client/src/main/juice.ts` and its test.
- Corpus: [ai-tells.md](../../wiki/ai-tells.md), [hollow-overview.md](../../wiki/hollow-overview.md) if it names the
  glyphs, [log.md](../../log.md).

## Files you must NOT touch

- `vendor/house-style/`, the palette files, the existing icon recipes.

## Steps

1. Draw the eleven new recipes with the icon sheet, and look at each at 16 px and at 2x.
2. `glyphs.ts` returns an icon name instead of a string; `overlay.ts` bakes the recipes once on the overlay canvas and
   draws them where the text was.
3. Farm's trophy pop becomes `Won`.
4. In Chromium, a Hollow town at 8x for 30 seconds: the icons read over the villagers and nothing draws in colours
   outside `HOLLOW_PAL`.

## Acceptance

- [ ] No emoji is left in `glyphs.ts` or `juice.ts`, and a test fails if one comes back.
- [ ] Every new icon has been looked at on the icon sheet; Hollow's overlay shows them in a browser.
- [ ] `npm run gates` passes; `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts hollow deploy` and `node cli.ts farm-valley all` from the vps-deploy checkout.

## Outcome

Built 2026-12-09. `glyphs.ts` names an `@engine/ui` icon per action: `eat` takes `bread`, `work` takes `tools`, and ten
new recipes cover the rest. `gift` is a wrapped box, `share` is `people` (two figures, since a 16 px handshake read as a
bar or a roof), `help` is an open `hand`, `teach` an open `book`, `trade` the `scales`, `steal` a bandit `mask`,
`sabotage` a `burst`, `rumor` a `speech` bubble, `attack` crossed `swords`, and the grave-digger's job cue is a `spade`
drawn inside its job tile while the other jobs keep their letters. `overlay.ts` bakes those twelve icons once onto a
Canvas2D sheet in `HOLLOW_PAL`'s ink, cream and white (the ramp Citadel uses), then draws each with `drawImage`,
smoothing off and snapped to whole pixels. `mount.ts` bakes the sheet when the overlay starts. Farm's festival-win pop
reads `Won` in the `1st!` pop's colour; `✗` stays.

Ten recipes, not the eleven step 1 counts: the Decisions give `eat` and `work` existing icons, which leaves nine actions
and the grave-digger. The new tests failed on the old code first.

In Chrome (headless, the dev server, 8x for 30 s): `bread`, `tools` and the `spade` were drawn over the villagers. The
nine social actions last a tick and were not on screen at the five sample points, so all twelve icons were checked on a
sheet baked in Chrome by the overlay's own module: 1630 pixels, every one opaque and in `HOLLOW_PAL`. With job cues
off, every opaque overlay pixel was a `HOLLOW_PAL` colour in all five samples. With them on, the job letters'
antialiasing blends into their tiles, as it did before this brief.

- **Commits:** aab50a0, 8db2eff, b49623d.
- **Checks run:** `npm run gates` (all 11 gates, exit 0); `npm run build -w @hollow/client`; the icon sheet for each
  new icon; the Chrome look above; `bash corpus/lint.sh` at the closeout.
- **Checks skipped:** the deploys (owner steps).
- **Ticket:** ready_for_deploy.
- **Owner steps:** `node cli.ts hollow deploy` and `node cli.ts farm-valley all`, from the vps-deploy checkout.
