# Task 78: Farm's page finds its run again, and says why a run didn't start

**Depends on:** none.

**Builder:** Opus: a connection that comes back, on both sides.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by the second, deeper improvements sweep over the estate's repos. The code was read again before
filing. Line numbers are from that day.

## Context

Farm's page opens its connection once. If it drops for a second, the game is over, and if the server refuses the run
the page waits for ever.

The server keeps a run for 10 seconds after its last player leaves, so that the player can come back. The page never
does: `games/farm/client/src/net/sim-client/client.ts` has no second `new WebSocket`. The banner says "Connection
lost. Reload the page to reconnect." That isn't true. A reload makes a new client id (`main/host-client-id.ts`), so it
starts a new run on day 0. Walked in a copy: the server stopped at tick 1066 and came back 8 seconds later, the page
stayed still, and a reload showed the home screen.

While the connection is down each key press goes into a list that nothing empties.

A refusal is only written to the console. A seed with eleven digits is out of the server's range, and the page then
stays on "Starting sim…" with no message. The same happens at the limit of 32 runs. A start that throws is only
written to the server's log.

## Decisions

All settled. None is open.

- **The page connects again by itself**, after 1, 2 and 4 seconds and then every 5. It sends the same `init` with the
  same client id and a new field `resume: true`.
- **With `resume`, the server only joins a run that exists.** If there is none it refuses with the code `run-gone` and
  starts nothing.
- **A page that joins with `resume` owns the run**, and the server closes the old socket. After a sleep the server may
  still hold that socket as the owner, and the page would come back as a watcher who can't steer Pip. The run's key
  holds the client id, so it is the same page.
- **The banner says what is happening:** "Connection lost. Trying again…", then nothing once the run is back. For
  `run-gone` it says "This run has ended on the server." with a button that starts the same seed again.
- **Input given while disconnected is dropped.** After joining, the page sends the direction that is held now, so Pip
  doesn't walk on.
- **A refused `init` shows its reason on the page** with a way back to the home screen. A start that throws sends the
  `fault` message that a failing tick already sends.
- **The seed field takes 0 to 4294967295 or 0x and up to eight hex digits.** For anything else it says so and Start
  does nothing. Today a word quietly starts the default seed.
- **The 10 seconds stay.** How long a run should wait is a question for the owner.

## Files you OWN

- `games/farm/client/src/net/sim-client/`, `main/render-loop.ts` (the banner), `main.ts` (the start),
  `ui/canvas/home-screen.ts` and their tests
- `games/farm/server/src/run-registry.ts`, `validate-inbound.ts`, the start in `sim-host.ts`, and the message types in
  `games/farm/sim-core/src/protocol/`

## Files you must NOT touch

- The simulation's systems, and `onInterval` in `sim-host.ts`

## What to do

1. Add `resume` and `run-gone` to the protocol and the registry, with tests.
2. Give the client the reconnect, with a fake socket and a fake clock in its tests.
3. Change the banner, the refusals and the seed field.
4. Correct `corpus/wiki/player-and-interaction.md` where it describes the connection.

## Acceptance

- In the browser: close the socket for 3 seconds, and the same run goes on from a later tick with Pip still steerable.
  Restart the server, and the page offers to start again.
- Moving for 30 seconds while disconnected sends no old input after the join.
- A seed above the range can't be started, and a full server shows its reason.
- `npm run check` exits 0. Deploy step: `farm-valley`, the owner's.

## Outcome (2026-12-23)

- **Done.** The page comes back to its run by itself. The connection is one state, the type `ConnectionState` in
  `net/sim-client/connection.ts`; what each state shows is in
  [player-and-interaction.md](../../wiki/player-and-interaction.md), "The connection".
- **Who may take a run over:** only a socket whose `init` says `resume: true` and names the run's seed, day length, days
  and client id. The old owner's socket is closed with code 4001. The server refuses a `resume` without a client id.
  Without `resume`, a second socket on the same run watches, as before.
- **A page whose live socket is closed with 4001 stops** and says that the run goes on in another window. Otherwise two
  pages with one client id would take the run from each other for ever.
- **After each join the page also tells the run its pause and speed**, not only the direction. The buttons change while the
  connection is lost, and the run would otherwise go on at another speed than they show. A Skip that was running ends.
- **The first `init` may go unanswered.** The page then asks to resume, and sends the plain `init` again after `run-gone`.
- **"Start this seed again" reloads the page** and carries the run in the history entry (`main/restart.ts`).
- **The server keeps a run's last fault** and sends it to a page that joins later.
- **New files:** `connection.ts`, `main/connection-banner.ts` (the banner has left `render-loop.ts`) and `main/restart.ts`.
  The loading panel says "Not started" when the run was refused.
- **An empty seed field** counts as "anything else": Start says what a seed is.
- **What 10 seconds mean:** the page tries at 1, 3, 7 and 12 seconds. A connection that comes back later than the third
  try finds the run gone. [Task 83](../todo/83-farms-end-panel-starts-a-new-run.md) makes it two minutes.
- Walked in a headless browser at 1280x800 and 1280x640: a cut of 3 seconds, 30 seconds of keys while the server held the
  old socket, a server restart, a full server, and the same button in the portal's frame.
- `npm run check` exits 0. Deploy step: `farm-valley`, the page and the server together, the owner's. Commit: the one
  ending in `(brief 78)`.
