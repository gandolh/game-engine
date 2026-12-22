# Task 75: A running game survives a smaller window in the portal

**Depends on:** none.

**Builder:** Sonnet: one page keeps its frame, with a test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

In the games portal, a window that gets a little too small throws the running game away. When it is large again, the
game starts from the beginning.

The portal needs 1280 by 640 pixels. `portal/src/main.ts:120-128` checks this on every resize and replaces the page
when the answer changes. That removes the frame, and the game in it is gone: a Citadel town that wasn't saved, a Farm
run, a fight in MateQuest. The way back makes a new frame. Walked in a copy with a stand-in for the game: at 1366x700
it had counted to 17, at 1366x630 it was gone, and back at 1366x700 it was loaded a second time and counted from the
start.

It takes little. By `corpus/wiki/decisions.md` a small laptop leaves 640 to 660 pixels of height, so a bookmarks bar,
a message from the browser or one step of zoom is enough. So is moving the window to half of the screen.

`corpus/wiki/portal.md` says "a resize never reloads a running game". That holds only while the answer stays the same.

## Decisions

All settled. None is open.

- **A game that has started keeps its frame** for as long as its page is open.
- **Under the size, the warning lies over the frame**, with the same words and one more line: "Your game is still
  here." The frame stays in the page, so the game may go on under it.
- **A page opened in a small window shows the warning alone**, as today, and loads the game once the window is large
  enough.
- **The size stays 1280 by 640.**

## Files you OWN

- `portal/src/main.ts`, `portal/src/style.css`, `portal/src/portal.test.ts`, `corpus/wiki/portal.md`

## Files you must NOT touch

- `portal/src/fit.ts`, the games

## What to do

1. Build the play page once, and let the resize only show or hide the warning.
2. Hide the frame from the keyboard and from screen readers while the warning is up, and give it the focus again
   afterwards.
3. Correct the sentence in the wiki.

## Acceptance

- At 1366x700, then 1366x630, then 1366x700, the frame is the same element and its game was not loaded again.
- A page opened at 412x915 loads no game.
- `npm run check` exits 0. Deploy step: `games-portal`, the owner's.

## Outcome (2026-12-22)

- **Done.** The play page is built once. Under 1280×640 the warning and "Your game is still here." lie over the frame,
  the frame is `inert` and the focus moves to the warning; when the window fits, the frame gets the focus back. A page
  opened small shows the warning alone and adds the frame when the window fits.
- **Tests:** two in `portal/src/portal.test.ts`, on jsdom (now a dev dependency of the portal, at the engine's version).
  The first failed against the page as it was.
- **Walk** (headless Chromium, the built portal, a stand-in game that counts): at 1366×700, 1366×630 and 1366×700 the
  frame was the same element, the game loaded once and counted on, and keys pressed under the warning did not reach it.
  At 412×915 the page loaded no game.
- **Checks:** the portal's tests and `npm run check:fast` pass.

**Owner step**, from the vps-deploy checkout: `node cli.ts games-portal deploy`.
