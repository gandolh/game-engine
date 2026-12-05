---
title: Unslop the games' text and look
created: 2026-12-01
status: promoted (briefs 47 and 48 done, 49 in todo, 2026-12-05)
---

The findings and the reasons are in [the wiki page](../wiki/ai-tells.md). The owner approved it on 2026-12-05 with
each owner call's recommendation: [brief 47](../briefs/done/47-unslop-the-games-text-and-look.md) built every row
below, [brief 48](../briefs/done/48-mathquest-shows-a-topics-mastery-as-treapta.md) call 5, and
[brief 49](../briefs/todo/49-the-games-draw-no-emoji.md) waits with call 3. Every quoted string is copied from the source as of 2026-12-01.
Canvas text can draw only ASCII plus the code points in `EXTRA_CODEPOINTS` (`engine/ui/src/text/fonts.ts:38`), and
every proposed text below stays inside that set. Each row is one source line. A row whose fix needs more than the
quoted part says so in its last cell.

## The words


### Portal

| File and line | Today | Proposed | Pattern | Moves with it |
|---|---|---|---|---|
| `portal/src/main.ts:58` | `` `${game.title} — Games` `` | `` `${game.title} · Games` `` | 13 | nothing asserts it |
| `portal/src/main.ts:79` | `` `${game.title} — Games` `` | `` `${game.title} · Games` `` | 13 | nothing asserts it |
| `portal/src/main.ts:100` | `"Not found — Games"` | `"Not found · Games"` | 13 | nothing asserts it |
| `portal/src/main.ts:66` | `"Back to all games"` | `"See all games"` | UI form: one link worded three ways (the bar says "← All games" at line 54, the missing page "See all games" at line 107) | nothing asserts it |
| `portal/src/fit.ts:8` | `"This game is unavailable for phones or tablets."` | `` `This game needs a window at least ${MIN_WIDTH} by ${MIN_HEIGHT} pixels.` `` | 27 (vague, and the check at line 5 is a window size, not a device) | `portal/src/portal.test.ts:67` (asserts `WARNING`) |
| `portal/src/games.ts:49` | `"Solve the sum to strike: a math roguelike for grades I to IV."` | `"A math roguelike for grades I to IV. Solve the sum to strike."` | 14 | nothing asserts it |

### Farm Valley

| File and line | Today | Proposed | Pattern | Moves with it |
|---|---|---|---|---|
| `games/farm/client/src/main.ts:189` | `"Farm Valley — start a run"` | `"Start a Farm Valley run"` | 13 | nothing asserts it |
| `games/farm/client/src/main/render-loop.ts:140` | `"Connection lost — reload the page to reconnect."` | `"Connection lost. Reload the page to reconnect."` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/home-screen.ts:69` | `BDI rivals - plant, trade, and outwit them across 100 days.` | `BDI rivals. Plant, trade and outwit them across 100 days.` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/inventory.ts:86` | `"Drag items to rearrange - top row is the hotbar - E or Esc to close"` | `"Drag items to rearrange. The top row is the hotbar. E or Esc closes."` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/inventory.ts:163` | `` `Inventory - ${inv.gold}g` `` | `` `Inventory: ${inv.gold}g` `` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/relationship-matrix.ts:46` | `"Who trusts whom - each row toward each column."` | `"Who trusts whom. Read each row toward each column."` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/playback-controls.ts:29` | `Fish - stand on a fishing isle and cast into adjacent water` | `Fish from a fishing isle by casting into adjacent water` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/playback-controls.ts:44` | `Sensing the world - crops, prices, weather, neighbours` | `Sensing the world: crops, prices, weather, neighbours` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/observer-panel.ts:151` | `` `Day ${snapshot.day} — ${seasonLabel}` `` | `` `Day ${snapshot.day}, ${seasonLabel}` `` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/observer-panel.ts:154` | `"Forecast: -"` | `"Forecast: none"` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/event-feed.ts:52` | `` `${prefix}Day ${row.day} — ${row.text}` `` | `` `${prefix}Day ${row.day}: ${row.text}` `` | 13, 11 (the notice board shows the same rows as `Day N: text`, diegetic-hud.ts:47) | `event-feed.test.ts:27` in the same folder |
| `games/farm/client/src/ui/canvas/game-over.ts:113` | `(seed ${formatSeed(state.seed)})  —  final standings after ${state.finalDay} days` | `(seed ${formatSeed(state.seed)}), final standings after ${state.finalDay} days` | 13 | nothing asserts it |
| `games/farm/client/src/ui/canvas/diegetic-hud.ts:34` | `"Notice Board"` | `"Notice board"` | 17 (panels.ts:194 already says "Notice board") | `diegetic-hud.test.ts:39` in the same folder |
| `games/farm/client/src/ui/canvas/slate-billboard.ts:77` | `"Shop Slate"` | `"Shop slate"` | 17 | nothing asserts it |
| `games/farm/client/src/ui/canvas/loading-screen.ts:17` | `"Loading..."` | `"Loading…"` | UI form: one message worded two ways (main.ts:226 and 254 use the ellipsis character) | nothing asserts it |

### Citadel

| File and line | Today | Proposed | Pattern | Moves with it |
|---|---|---|---|---|
| `games/citadel/client/src/main/build-controls.ts:67` | `` `Mode: Upgrade — ${b.type} is max level (L${b.level})` `` | `` `Mode: Upgrade. ${b.type} is at max level (L${b.level})` `` | 13 | nothing asserts it |
| `games/citadel/client/src/main/build-controls.ts:84` | `` ` — ${n} tile${n === 1 ? "" : "s"}${blocked}` `` | `` `, ${n} tile${n === 1 ? "" : "s"}${blocked}` `` | 13 | `siege-hud.test.ts:124-125` (a fixture; passes either way) |
| `games/citadel/client/src/main/input.ts:316` | `"No clear road route — blocked"` | `"Road route blocked"` | 13 | nothing asserts it |
| `games/citadel/client/src/main/input.ts:349` | `` `${type} covers 0 homes — move it closer` `` | `` `${type} covers 0 homes. Move it closer.` `` | 13 | nothing asserts it |
| `games/citadel/client/src/main/input.ts:490` | `"Coverage overlay ON — faith/safety/goods"` | `"Coverage overlay on: faith, safety, goods"` | 13 | nothing asserts it |
| `games/citadel/client/src/main/input.ts:490` | `"Coverage overlay OFF"` | `"Coverage overlay off"` | UI form: capitals typed for emphasis | nothing asserts it |
| `games/citadel/client/src/ui/building-info.ts:16` | `Yield varies by season — reduced (never zero) in winter.` | `Yield varies by season. Winter reduces it, but never to zero.` | 13 | nothing asserts it |
| `games/citadel/client/src/ui/building-info.ts:23` | `Boosts villager morale nearby.` | `Raises villager happiness nearby.` | 11 (the HUD, resource-hud.ts:108, says Happy; line 24 says happiness) | nothing asserts it |
| `games/citadel/client/src/ui/building-info.ts:37` | `Lifts mood for nearby homes with no worker or upkeep.` | `Raises happiness for nearby homes with no worker or upkeep.` | 11 | nothing asserts it |
| `games/citadel/client/src/ui/inspect-panel.ts:191` | `"Rate: —"` | `"Rate: none"` | 13 | `inspect-panel.test.ts:125,138` in the same folder |
| `games/citadel/client/src/ui/inspect-panel.ts:252` | `"Slowed — needs a worker"` | `"Slowed: needs a worker"` | 13 | `inspect-panel.test.ts:84` |
| `games/citadel/client/src/ui/inspect-panel.ts:253` | `"Slowed — not on a road"` | `"Slowed: not on a road"` | 13 | `inspect-panel.test.ts:91` |
| `games/citadel/client/src/ui/inspect-panel.ts:254` | `"Slowed — output buffer full"` | `"Slowed: output buffer full"` | 13 | `inspect-panel.test.ts:97` |
| `games/citadel/client/src/ui/villager-panel.ts:44` | `"—"` | `"none"` | 13 | `villager-panel.test.ts:55` in the same folder |
| `games/citadel/client/src/ui/siege-hud.ts:79` | `building(s) burning!` | `building(s) burning` | 20 (exclamation in a neutral status) | `siege-hud.test.ts:98` in the same folder |
| `games/citadel/client/src/ui/siege-hud.ts:87` | `Disease: ${state.sickVillagers} sick!` | `Disease: ${state.sickVillagers} sick` | 20 (exclamation in a neutral status) | `siege-hud.test.ts:109` |
| `games/citadel/client/src/ui/new-game-modal.ts:18` | `"A living town is waiting for you."` | `"The town is already running."` | 27 | nothing asserts it |
| `games/citadel/client/src/ui/new-game-modal.ts:19` | `"Setbacks pass: fires burn out, the sick recover,"` | `"Setbacks pass. Fires burn out, the sick recover,"` | 14 | nothing asserts it |

### Hollow

| File and line | Today | Proposed | Pattern | Moves with it |
|---|---|---|---|---|
| `games/hollow/client/src/render3d/app.ts:136` | `"3D rendering could not start — WebGL2 is unavailable in this browser. This is "` | `"3D rendering could not start because WebGL2 is unavailable. Browsers have shipped WebGL2 since 2017, so the usual cause is disabled hardware acceleration or a VM or sandbox with no GPU. Turn on hardware acceleration in your browser's settings, or open the page in another browser or on another machine. The simulation and chronicle keep running."` | 13, 29 (lines 136-141 are one message; the proposal replaces all of it) | `main-renderer-unavailable.test.ts:22-27` (a copy of the message; it asserts only "WebGL2") |
| `games/hollow/client/src/inspect-panel.ts:151` | `"this agent"` | `"this villager"` | 11 (the glossary reserves "agent" for the engine sense) | `inspect-panel.test.ts:137` (and the title at line 130) in the same folder |
| `games/hollow/client/src/dashboard-panel.ts:129` | `"—"` | `"none"` | 13 | `dashboard-panel.test.ts:46` in the same folder |
| `games/hollow/client/src/dashboard-panel.ts:157` | `"—"` | `"none"` | 13 | nothing asserts it |

### MateQuest

| File and line | Today | Proposed | Pattern | Moves with it |
|---|---|---|---|---|
| `games/mathquest/client/src/strings.ts:106` | `"MateQuest — Cetatea Cifrelor"` | `"MateQuest: Cetatea Cifrelor"` | 13 | nothing asserts it |
| `games/mathquest/client/src/strings.ts:292` | `"MateQuest — Citadel of Numbers"` | `"MateQuest: Citadel of Numbers"` | 13 | nothing asserts it |
| `games/mathquest/client/src/strings.ts:220` | `` `${nodes} noduri vizitate — PS Războinic: ${hp}/${maxHp}` `` | `` `${nodes} locuri vizitate. PS Războinic: ${hp}/${maxHp}` `` | 13, 11 (line 204 says "Locuri trecute") | nothing asserts it |
| `games/mathquest/client/src/strings.ts:406` | `` `${nodes} nodes visited — Warrior HP: ${hp}/${maxHp}` `` | `` `${nodes} places visited. Warrior HP: ${hp}/${maxHp}` `` | 13, 11 (line 390 says "Places cleared") | nothing asserts it |
| `games/mathquest/client/src/strings.ts:286` | `"(repornește rulajul)"` | `"(repornește rularea)"` | 11 (the run is "Rulare nouă" at line 214; "drumul" is a map path) | nothing asserts it |

### Sim-core text that reaches the screen

The brief's path list leaves the sim cores out, but these strings are shown as written: Farm's rows go to the activity
feed, notice board, tile tooltips, observer panel and game-over recap, and Citadel's go to the toasts through
`pushEvent` and `recentEvents`. Only mechanical tells (an em dash, a shouted word) are listed. Drop this whole group if
the owner keeps the sim cores out (owner call 1). Phrases other code matches are unchanged by every row below:
`games/farm/client/src/main/juice.ts:65-126` matches `Drought!`, `missed a harbor contract`, `Final stretch`,
`wins with a`, `for 1st`, `golden bean`, `hauled in a coral-reef` and the `(Ng)`, `+Ng`, `at Ng` price patterns, and
`games/citadel/client/src/ui/toast.ts:19-21` matches words such as `fire`, `sack`, `sick` and `prosper` to pick a toast
tone and sound. No row touches those words.


#### Farm Valley

| File and line | Today | Proposed | Pattern | Moves with it |
|---|---|---|---|---|
| `games/farm/sim-core/src/systems/event-feed/system.ts:230` | `${body.name} — no contest entries this year` | `${body.name}: no contest entries this year` | 13 | nothing asserts it |
| `games/farm/sim-core/src/systems/event-feed/system.ts:235` | `${body.name} — ${body.winnerName} wins with a ${qLabel} ${body.contestCrop}` | `${body.name}: ${body.winnerName} wins with a ${qLabel} ${body.contestCrop}` | 13 | `audio.test.ts:41,79`, `juice.test.ts:97` (fixtures; pass either way) |
| `games/farm/sim-core/src/systems/event-feed/system.ts:288` | `${body.farmerName} delivered a harbor contract — +${body.reward}g, +${body.reputationReward} rep` | `${body.farmerName} delivered a harbor contract: +${body.reward}g, +${body.reputationReward} rep` | 13 | `juice.test.ts:87` (fixture; passes either way) |
| `games/farm/sim-core/src/systems/event-feed/system.ts:302` | `${body.farmerName} missed a harbor contract deadline — -${body.penaltyReputation} rep` | `${body.farmerName} missed a harbor contract deadline: -${body.penaltyReputation} rep` | 13 | nothing asserts it |
| `games/farm/sim-core/src/systems/event-feed/system.ts:419` | `Final stretch — ${leaderName} and ${secondName} separated by ${gapStr}%` | `Final stretch: ${leaderName} and ${secondName} separated by ${gapStr}%` | 13 | nothing asserts it |
| `games/farm/sim-core/src/run-recap/internal.ts:52` | `${name} — no recorded history.` | `${name}: no recorded history.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/run-recap/internal.ts:74` | `${name} — last for ${daysLast} days, surged to 1st in the final stretch.` | `${name}: last for ${daysLast} days, surged to 1st in the final stretch.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/run-recap/internal.ts:78` | `${name} — led for ${daysFirst} days, then collapsed to ${finalRank}${rankSuffix(finalRank)}.` | `${name}: led for ${daysFirst} days, then collapsed to ${finalRank}${rankSuffix(finalRank)}.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/run-recap/internal.ts:88` | `${name} — steady all season, rarely left the top ${topHalf}.` | `${name}: steady all season, rarely left the top ${topHalf}.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/run-recap/internal.ts:91` | `${name} — finished ${finalRank}${rankSuffix(finalRank)} after a ${describeTrajectory(farmerRows)} run.` | `${name}: finished ${finalRank}${rankSuffix(finalRank)} after a ${describeTrajectory(farmerRows)} run.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/agents/watering/coral.ts:87` | `row to coral reef — special fish worth the trip, deadline-free (day ${day})` | `row to coral reef: special fish worth the trip, deadline-free (day ${day})` | 13 | nothing asserts it |
| `games/farm/sim-core/src/agents/watering/livestock.ts:49` | `building ${penKind} (${animal}) — surplus gold ${farmer.inventory.gold}, ${goldDue}g${wood >= recipe.woodCost ? " (wood discount)" : ""}` | `building ${penKind} (${animal}): surplus gold ${farmer.inventory.gold}, ${goldDue}g${wood >= recipe.woodCost ? " (wood discount)" : ""}` | 13 | nothing asserts it |
| `games/farm/sim-core/src/agents/watering/plant.ts:222` | `build greenhouse — surplus gold ${farmer.inventory.gold}, ${goldDue}g${useMaterials ? " (material discount)" : ""}` | `build greenhouse: surplus gold ${farmer.inventory.gold}, ${goldDue}g${useMaterials ? " (material discount)" : ""}` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:26` | `A storage barrel — just scenery.` | `A storage barrel. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:27` | `A wooden crate — just scenery.` | `A wooden crate. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:28` | `A potted plant — just scenery.` | `A potted plant. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:29` | `Lights the village at night — just scenery.` | `Lights the village at night. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:30` | `A village signpost — just scenery.` | `A village signpost. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:31` | `A bale of hay — just scenery.` | `A bale of hay. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:32` | `A leafy bush — just scenery.` | `A leafy bush. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:33` | `Stacked logs — just scenery.` | `Stacked logs. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:36` | `A carved shrine lantern, its flame ever-lit — just scenery.` | `A carved shrine lantern, its flame ever-lit. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:40` | `A weathered red gate marking the sacred ground — just scenery.` | `A weathered red gate marking the sacred ground. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:42` | `A floating harbor marker bobbing in the swell — just scenery.` | `A floating harbor marker bobbing in the swell. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:43` | `A woven creel of the day's catch — just scenery.` | `A woven creel of the day's catch. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:44` | `A rusted iron anchor resting on the pier — just scenery.` | `A rusted iron anchor resting on the pier. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:45` | `A ring of red-capped toadstools — just scenery.` | `A ring of red-capped toadstools. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:46` | `A spray of leafy forest fronds — just scenery.` | `A spray of leafy forest fronds. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:47` | `A minecart heaped with raw stone — just scenery.` | `A minecart heaped with raw stone. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:48` | `A loose pile of broken quarry stone — just scenery.` | `A loose pile of broken quarry stone. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:49` | `A plump sack of grain for the mill — just scenery.` | `A plump sack of grain for the mill. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:50` | `A stout bag of milled flour — just scenery.` | `A stout bag of milled flour. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:51` | `Water-edge reeds swaying by the pond — just scenery.` | `Water-edge reeds swaying by the pond. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:52` | `A stacked-stone marker beside the old relics — just scenery.` | `A stacked-stone marker beside the old relics. Just scenery.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:55` | `An ancient dolmen ring — a relic of an older age. Just a landmark.` | `An ancient dolmen ring, a relic of an older age. Just a landmark.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:67` | `Water tumbles down a mossy cliff into the sea — a scenic landmark.` | `Water tumbles down a mossy cliff into the sea. A scenic landmark.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/constants.ts:76` | `A crackling campfire warms the campsite — sleep here to wake rested.` | `A crackling campfire warms the campsite. Sleep here to wake rested.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/sprites.ts:177` | `Forges tool upgrades — bring ore and gold to buy stone/iron tools.` | `Forges tool upgrades. Bring ore and gold to buy stone/iron tools.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/sprites.ts:186` | `The village market — prices move with supply and demand.` | `The village market. Prices move with supply and demand.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/sprites.ts:201` | `Cast a fishing rod here (from the tile in front) — 1 AP, lands a minnow, bass, or salmon.` | `Cast a fishing rod here (from the tile in front). Costs 1 AP and lands a minnow, bass, or salmon.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/sprites.ts:211` | `Chop with the axe (from the tile in front) for wood — and the odd seed.` | `Chop with the axe (from the tile in front) for wood, and the odd seed.` | 13 | nothing asserts it |
| `games/farm/sim-core/src/snapshot-builder/sprites.ts:217` | `Click to forage it for a random seed — no tool needed.` | `Click to forage it for a random seed. No tool needed.` | 13 | nothing asserts it |

#### Citadel

| File and line | Today | Proposed | Pattern | Moves with it |
|---|---|---|---|---|
| `games/citadel/sim-core/src/systems/fire-system.ts:333` | `Day ${state.day}: a ${type} hearth is smouldering — a well nearby would settle it.` | `Day ${state.day}: a ${type} hearth is smouldering. A well nearby would settle it.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/fire-system.ts:334` | `Day ${state.day}: the smoulder drifted to a ${type} — keep a well close.` | `Day ${state.day}: the smoulder drifted to a ${type}. Keep a well close.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/army.ts:121` | `Day ${state.day + 1}: player ${army.attackerId}'s army SACKED player ${defender.id}'s town hall — ELIMINATED!` | `Day ${state.day + 1}: player ${army.attackerId}'s army sacked player ${defender.id}'s town hall. Eliminated.` | 13, 20 (exclamation), UI form: capitals typed for emphasis | nothing asserts it |
| `games/citadel/sim-core/src/systems/placement.ts:249` | `Day ${state.day}: a ${buildingType} needs ${req ?? "a higher"} tier — unlock it first.` | `Day ${state.day}: a ${buildingType} needs ${req ?? "a higher"} tier. Unlock it first.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/placement.ts:252` | `Day ${state.day}: can't build a ${buildingType} there — outside your territory.` | `Day ${state.day}: can't build a ${buildingType} there. Outside your territory.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/placement.ts:254` | `Day ${state.day}: can't build a ${buildingType} there — those tiles are taken.` | `Day ${state.day}: can't build a ${buildingType} there. Those tiles are taken.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/placement.ts:258` | `Day ${state.day}: can't build a ${buildingType} there — off the map.` | `Day ${state.day}: can't build a ${buildingType} there. Off the map.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/placement.ts:263` | `Day ${state.day}: can't afford a ${buildingType} — need ${need}.` | `Day ${state.day}: can't afford a ${buildingType}. Need ${need}.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/placement.ts:288` | `Day ${state.day}: ${tierBlocked} ${buildingType}${tierBlocked === 1 ? "" : "s"} need ${req ?? "a higher"} tier — unlock it first.` | `Day ${state.day}: ${tierBlocked} ${buildingType}${tierBlocked === 1 ? "" : "s"} need ${req ?? "a higher"} tier. Unlock it first.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/placement.ts:295` | `Day ${state.day}: ${blocked} ${buildingType} tile${blocked === 1 ? "" : "s"} blocked — the run has a gap.` | `Day ${state.day}: ${blocked} ${buildingType} tile${blocked === 1 ? "" : "s"} blocked. The run has a gap.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/immigration.ts:189` | `Day ${state.day}: a villager left to find food (pop ${p.population}) — the larder is bare.` | `Day ${state.day}: a villager left to find food (pop ${p.population}). The larder is bare.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/raid-spawn.ts:129` | `Day ${state.day + 1}: Scouts report raiders massing — strength ~${incoming} in ~${SCOUT_LEAD_DAYS} days.` | `Day ${state.day + 1}: Scouts report raiders massing. Strength ~${incoming} in ~${SCOUT_LEAD_DAYS} days.` | 13 | nothing asserts it |
| `games/citadel/sim-core/src/systems/disease-system.ts:124` | `Day ${state.day}: the town is back on its feet — thank the healer.` | `Day ${state.day}: the town is back on its feet. Thank the healer.` | 13 | `disease-counterplay.test.ts:280` (asserts the text) |

## The look

One Change finding. The detector found nothing in the brief's look paths, and found this in the DOM panels' TypeScript.

| File and line | Today | Fix | Rule |
|---|---|---|---|
| `games/hollow/client/src/chronicle-panel.ts:122` | ``rowEl.style.borderLeft = `3px solid ${HOLLOW_PAL[CATEGORY_COLOR_ROLE[category]]}` `` | Drop the stripe. Put the 8 px round swatch the dashboard legend already draws (`hollow-dashboard-legend-swatch`, `games/hollow/client/src/style.css:111-117`) before the row text, in the same category colour | `side-tab` (thick coloured border on one side) |
