# Task 82: Sound off is remembered, the frame counter is hidden, and Farm's picture holds still when asked

**Depends on:** none.

**Builder:** Sonnet: three small changes, each copied from a game that has it.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23. The owner's answer, 2026-12-23: yes to "games remember 'sound off'", "hide the frame counter in Farm
and Hollow" and "Farm's screen shake follows reduced motion". The code was read before filing. Line numbers are from
that day.

## Context

Three things one game does right and another doesn't.

- **Sound off lasts until the page closes.** Farm's M key (`games/farm/client/src/main.ts:274`) and Citadel's "Mute
  sound" (`games/citadel/client/src/main/settings.ts:77-82`) set `muted` on the game's audio class. It passes the value
  to the engine and keeps nothing (`games/farm/client/src/main/audio.ts:60-62`,
  `games/citadel/client/src/ui/audio.ts:58-60`). Hollow and MateQuest have no sound.
- **Every player sees the frame counter in Farm and Hollow.** Farm makes its `DebugOverlay` for everyone
  (`games/farm/client/src/main/panels.ts:90`), and Hollow starts with it shown
  (`games/hollow/client/src/mount.ts:291-292`). Citadel makes one only in a dev build, with `?profile` or with `?bench`
  (`games/citadel/client/src/main/debug-overlay-wiring.ts:7`).
- **Farm shakes the picture for someone who asked the system for less motion.** A dramatic event adds to `trauma`
  (`games/farm/client/src/main/juice.ts:259-262`), and nothing there reads `prefers-reduced-motion`. MateQuest asks on
  every frame (`games/mathquest/client/src/main.ts:64` and `:529`).

## Decisions

All settled. None is open.

- **The audio class remembers it.** `FarmAudio` and `CitadelAudio` read the stored value in the constructor and write it
  in the `muted` setter. The M key and the Settings box then need no change.
- **It is stored with `createPanelPrefs` and `safeLocalStorage` from `@engine/ui`**, which both games already use for
  their panels. They hold a yes or no under a name, and they survive blocked storage and a broken value. The keys are
  `farm.sound.v1` and `citadel.sound.v1`, the one id is `soundOff`, and it starts as `false`.
- **Each game keeps its own.** No game reads another's storage.
- **The counter follows Citadel's rule**: a dev build, `?profile` or `?bench`.
  - Farm still makes the overlay, because `render-loop.ts` uses it in four places, and hides it with
    `overlay.setVisible(import.meta.env.DEV || PROFILE_ENABLED)`. `PROFILE_ENABLED` (`main/config.ts:23-25`) covers both
    addresses.
  - Hollow's `showPerfHud` starts as `import.meta.env.DEV || profileRequested() || options.bench === true`, and the
    overlay gets the same value once. The backtick key still shows and hides it.
- **With reduced motion no shake is added.** The popups and the short stop on a change of leader stay: the setting is
  about movement. `JuiceLayer` gets a third constructor argument, `reducedMotion: () => boolean`, so that a test can
  answer for it. Its default asks `matchMedia("(prefers-reduced-motion: reduce)")` at each event, so a change in the
  system's settings works without a reload. Where `matchMedia` doesn't exist, as in the tests' page, it answers `false`.

## Files you OWN

- `games/farm/client/src/main/audio.ts`, `panels.ts`, `juice.ts`, and `audio.test.ts` and `juice.test.ts` beside them
- `games/citadel/client/src/ui/audio.ts` and its test
- `games/hollow/client/src/mount.ts`
- The "Per-game wiring" line in `corpus/wiki/architecture.md`

## Files you must NOT touch

- `games/farm/client/src/main.ts`: task 78 works there
- `engine/`

## What to do

1. Sound: a test for each class. A new instance after `muted = true` starts muted, and one after `muted = false`
   doesn't. Clear `localStorage` before each test: both `audio.test.ts` files set `muted`, and the value would reach the
   next test. Then the change.
2. Counter: Farm's line and Hollow's two.
3. Shake: a test that a festival win leaves `shake` at zero with `() => true` and still shows its popup. Then the change.
4. Say in the wiki line that the choice is remembered, and under which keys.

## Acceptance

- In the built games (`npm run serve-all -w @game-engine/portal`, with `npm run server` for Farm) Farm and Hollow show no
  counter, and with `?profile` both do. In Hollow the backtick key shows it. Take the screenshots and look at them.
- In Citadel's Settings "Mute sound" is still ticked after a reload, and after unticking it and a second reload it isn't.
  In Farm, M and a reload leave `farm.sound.v1` with `"soundOff":true`, and one more M turns the sound on.
- The cases already in `juice.test.ts` pass unchanged.
- `npm run check` exits 0. Deploy step: `farm-valley`, `citadel` and `hollow`, the owner's.

## Outcome (2026-12-23)

- **Done.** Farm and Citadel remember "sound off" under `farm.sound.v1` and `citadel.sound.v1`. Farm and Hollow show the
  frame counter only in a dev build, with `?profile` or with `?bench`. With reduced motion Farm adds no screen shake.
- **The two client test configs now pass `--no-experimental-webstorage`** (Citadel's, and Farm's `dom` project): Node 26's
  own `localStorage` hides jsdom's.
- **A stored value that isn't JSON is never written over.** `createPanelPrefs` stops using storage after one failed read,
  so the choice isn't remembered again in that browser until the key is removed. The engine was out of scope here.
- **Walked in the built games at 1280x640:** no counter in Farm or Hollow without `?profile`, both show it with it, the
  backtick key shows it in Hollow, and both sound choices survive a reload. Reduced motion is covered by tests alone.
- **Checks:** `check:fast` and the touched tests here; the full gate ran once, after brief 84, the other brief of this run.
- **Owner step:** deploy `farm-valley`, `citadel` and `hollow`.

