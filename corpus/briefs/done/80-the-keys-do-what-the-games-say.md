# Task 80: Farm names the keys that work, and MateQuest leaves browser shortcuts alone

**Depends on:** none.

**Builder:** Sonnet: some words and one condition.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Farm tells the player to press a key that does something else. MateQuest takes keys that were meant for the browser,
and one of them ends the run.

Farm's home screen says "E to act", and its help says "E: Use the selected hotbar tool on the tile you face" and
"Tools (select 1-8, use with E)". E opens the bag. The tool works with a right click on the tile, which no screen
mentions. So a new player finds no way to farm. Walked in a copy: E and a left click sent nothing to the server, and a
right click sent the action. The help also leaves out Tab (leaderboard), J (panels) and M (sound).
`corpus/wiki/player-and-interaction.md` says left click, E and Space in four places, and `docs/getting-started.md:33`
says "E acts".

MateQuest's `keydown` handler (`games/mathquest/client/src/main.ts:402-465`) doesn't look at Ctrl, Alt or the Mac's
command key. Ctrl+L, which goes to the address bar, switches the language, and a switch starts the run again. Walked
in a copy: Ctrl+L in a fight led back to the choice of class, and the run was gone. By the code, Ctrl+S and Ctrl+F
spend the Skip and the 50/50 lifeline, and Alt with a digit types it (read, not run). Citadel already ignores such
keys (`client/src/main/input.ts:493`).

## Decisions

All settled. None is open.

- **Farm's keys stay as they are.** Only the words change. Home: "WASD or arrows to move, right click to use a tool, E
  for your bag, Space to find yourself."
- **Farm's help lists every key that works**: right click, E, Tab, J and M join the list, and the tools' heading says
  "Tools (select 1-8, use with a right click)".
- **MateQuest ignores a key pressed with Ctrl, Alt or the command key**, before anything else, and lets the browser
  have it.
- **L alone keeps switching the language**, in a fight too. That is a question for the owner.

## Files you OWN

- `games/farm/client/src/ui/canvas/home-screen.ts`, `ui/canvas/playback-controls.ts` and their tests
- `games/mathquest/client/src/main.ts`
- `docs/getting-started.md`, `corpus/wiki/player-and-interaction.md`

## Files you must NOT touch

- `games/farm/client/src/main/render-loop.ts`, MateQuest's `strings.ts`

## What to do

1. Change Farm's words and the two documents. Read the key handling in `render-loop.ts` and `playback.ts` and list
   what is there.
2. Add a test that every key the help names has a handler, if the two lists can share one table without moving the
   handling.
3. Add the condition in MateQuest, with a test on a small function that decides whether a key is the game's.

## Acceptance

- No text in Farm, its docs or its wiki says that E acts.
- In the browser, Ctrl+L, Ctrl+S and Ctrl+F in a MateQuest fight leave the fight as it was, and L alone still switches
  the language.
- `npm run check` exits 0. Deploy step: `farm-valley` and `mathquest`, the owner's.

## Outcome (2026-12-22)

- **Done.** Farm's home screen, help, getting-started line and wiki page say that a right click uses the tool and E
  opens the bag. The help also lists Tab, J and M.
- **The keys that work in Farm:** WASD and the arrows, Space, 1 to 8, E, Tab, J, R, F, O, T, G, Esc (closes the bag,
  help, standings or end panel), P, `.`, H, M, a right click, a drag and the wheel. Enter starts from the home screen.
  Esc is not in the help's list, which the brief fixed.
- **No shared table** between the help and the handlers: they are separate calls in three files, and one table would
  mean moving the handling.
- **MateQuest** drops a key held with Ctrl, Alt or the command key first (`game-key.ts`). Seen in a browser fight:
  Ctrl+S, Ctrl+F, Alt+5 and Ctrl+L changed nothing, and L alone still switched the language and restarted the run.
- The help panel was already higher than a 1280x800 window. Five more rows push more of it out of sight.
