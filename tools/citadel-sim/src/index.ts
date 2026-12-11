import { bootstrapSim, tierAtLeast, localPlayer } from "@citadel/sim-core";
import type { RenderSnapshot } from "@citadel/sim-core";
import {
  summarizeDay,
  summarizeEndState,
  createCitadelEventCollector,
  buildCitadelRunReport,
  emitCitadelReport,
  type CitadelDaySummary,
  type CitadelRunReport,
} from "./report";
import { buildGrowScenario, buildStarveScenario, buildSiegeScenario, buildSackScenario } from "./scenarios";
import { runFireComparison, runDiseaseComparison } from "./run-core";
import {
  printMainDayLine,
  printNotableEvents,
  printFinalSummary,
  MAIN_NOTABLE_EVENT_PATTERN,
  SACK_VERDICT_PASS,
  formatSackFailure,
} from "./format";
import { SEED, TICKS_PER_DAY, MAX_DAYS, SCENARIO, REPORT, REPORT_FILE, isSiegeScenario } from "./env";

function main(): void {
  console.log(
    `Citadel headless sim — seed=0x${SEED.toString(16)}, ${MAX_DAYS} days @ ${TICKS_PER_DAY} ticks/day [scenario: ${SCENARIO}]`,
  );

  const startDay = SCENARIO === "starve" ? 12 : 0;
  const sim = bootstrapSim({
    seed: SEED,
    ticksPerDay: TICKS_PER_DAY,
    startDay,
    ...(isSiegeScenario() ? { cozyThreats: false } : {}),
  });
  const { scheduler, dayClock, terrain, commands, getSnapshot } = sim;

  console.log(`Terrain generated: ${terrain.width}×${terrain.height} tiles`);

  let injectWoodPerDay = 0;
  let injectStonePerDay = 0;
  let sackKeep: { x: number; y: number } | null = null;
  let sackKeepOrdered = false;
  if (SCENARIO === "siege") {
    const result = buildSiegeScenario(terrain);
    for (const c of result.cmds) commands.enqueue(c);
    injectWoodPerDay = result.injectWoodPerDay;
    injectStonePerDay = result.injectStonePerDay;
  } else if (SCENARIO === "sack") {
    const plan = buildSackScenario(terrain);
    for (const c of plan.cmds) commands.enqueue(c);
    sackKeep = plan.keep;
  } else if (SCENARIO === "starve") {
    const cmds = buildStarveScenario(terrain);
    for (const c of cmds) commands.enqueue(c);
  } else if (SCENARIO === "fire") {
    const rep = runFireComparison(terrain, REPORT);
    if (rep !== null) emitCitadelReport(rep, REPORT_FILE);
    return;
  } else if (SCENARIO === "disease") {
    const rep = runDiseaseComparison(terrain, REPORT);
    if (rep !== null) emitCitadelReport(rep, REPORT_FILE);
    return;
  } else {
    const cmds = buildGrowScenario(terrain);
    for (const c of cmds) commands.enqueue(c);
  }

  const totalTicks = MAX_DAYS * TICKS_PER_DAY;
  let lastDay = -1;
  let printedEventCount = 0;

  const eventCollector = REPORT ? createCitadelEventCollector() : null;
  const timeline: CitadelDaySummary[] = [];

  for (let tick = 0; tick < totalTicks; tick++) {
    if (tick % TICKS_PER_DAY === 0) {
      if (injectWoodPerDay > 0) sim.stockpiles.wood += injectWoodPerDay;
      if (injectStonePerDay > 0) sim.stockpiles.stone += injectStonePerDay;
    }

    scheduler.tick({ tick });

    let tickSnap: RenderSnapshot | undefined;
    if (eventCollector !== null) {
      tickSnap = getSnapshot(tick);
      eventCollector.absorb(tickSnap);
    }

    if (dayClock.day !== lastDay) {
      lastDay = dayClock.day;
      const snap = tickSnap ?? getSnapshot(tick);

      if (sackKeep !== null && !sackKeepOrdered && tierAtLeast(localPlayer(sim.state).peakTier, "Town")) {
        commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: sackKeep.x, y: sackKeep.y } });
        sackKeepOrdered = true;
        console.log(`    >> Day ${snap.day + 1}: Town tier earned — raising the keep (defense 8, no walls).`);
      }

      printMainDayLine(snap, MAX_DAYS, SCENARIO, isSiegeScenario());

      const newEvents = snap.recentEvents.slice(printedEventCount);
      printedEventCount = snap.recentEvents.length;
      printNotableEvents(newEvents, MAIN_NOTABLE_EVENT_PATTERN);

      if (REPORT) timeline.push(summarizeDay(snap));
    }

    if (sim.gameOver) break;
  }

  const final = getSnapshot(totalTicks);
  printFinalSummary(final, MAX_DAYS, SCENARIO, isSiegeScenario());

  const sackPassed = final.keepSacked && final.gameOver;

  let note: string;
  if (SCENARIO === "sack") {
    note = sackPassed ? SACK_VERDICT_PASS : formatSackFailure(final);
    console.log(`\n${note}`);
  } else if (SCENARIO === "starve") {
    note = final.gameOver
      ? `the town starved out (population reached zero) by day ${final.day + 1}`
      : `the town survived to day ${final.day + 1} without starving`;
  } else if (isSiegeScenario()) {
    note = `pop ${final.population}, tier ${final.tier}, keepSacked=${final.keepSacked}`;
  } else {
    note = `pop ${final.population}, tier ${final.tier}`;
  }

  if (eventCollector !== null) {
    const report: CitadelRunReport = buildCitadelRunReport(
      { scenario: SCENARIO, seed: SEED, ticksPerDay: TICKS_PER_DAY, daysSimulated: final.day },
      timeline,
      eventCollector.finish(),
      summarizeEndState(final),
      { gameOver: final.gameOver, note },
    );
    emitCitadelReport(report, REPORT_FILE);
  }

  if (SCENARIO === "sack" && !sackPassed) {
    process.exit(1);
  }
  process.exit(0);
}

main();
