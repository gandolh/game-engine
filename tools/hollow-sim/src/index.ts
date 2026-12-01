import { runResearch, type RunResult } from "./run-core";
import { selectRationalizer } from "./rationalizer/select";
import { summarizeRationalizerDecisions, formatRationalizerSummary } from "./rationalizer-summary";
import { metricsCsv, metricsJson, eventsJsonl, lineageJson, summaryJson, writeExportFile } from "./export";
import { runDeterminismCheck } from "./determinism";
import {
  SEED,
  TICKS_PER_YEAR,
  MAX_YEARS,
  DETERMINISM_MAX_YEARS,
  EXPORT,
  EXPORT_DIR,
  PERSONA_SEED,
  INTERVENTION_LOG,
  CHECK_DETERMINISM,
  buildSimOptions,
  determinismSeeds,
  RATIONALIZER,
  RATIONALIZER_MODEL,
  RATIONALIZER_CACHE,
  RATIONALIZER_CACHE_MODE,
} from "./env";

function printSummary(result: RunResult): void {
  const s = result.summary;
  console.log();
  console.log("=".repeat(72));
  console.log(`  HOLLOW — research run summary (seed 0x${(s.seed >>> 0).toString(16)})`);
  console.log("=".repeat(72));
  console.log(`  ticks run:              ${s.ticksRun}`);
  console.log(`  generations of descent: ${s.generationsOfDescent}`);
  console.log(`  final population:       ${s.finalPopulation}`);
  console.log(`  total births:           ${s.totalBirths}`);
  console.log(
    `  deaths — oldAge: ${s.deathsByCause.oldAge}, starvation: ${s.deathsByCause.starvation}, violence: ${s.deathsByCause.violence}, disease: ${s.deathsByCause.disease}`,
  );
  console.log(`  cooperative events:     ${s.totalCoopEvents}`);
  console.log(`  antagonistic events:    ${s.totalAntagEvents}`);
  console.log(`  communities formed:     ${s.communitiesFormed}`);
  console.log(`  communities dissolved:  ${s.communitiesDissolved}`);
  console.log(`  chronicle events dropped: ${s.droppedEventCount}`);
  printRationalizerSummary(result);
  console.log("=".repeat(72));
}

function printRationalizerSummary(result: RunResult): void {
  const summary = summarizeRationalizerDecisions(result.events);
  if (summary === null) return;
  for (const line of formatRationalizerSummary(summary)) console.log(line);
}

function main(): void {
  if (CHECK_DETERMINISM) {
    const passed = runDeterminismCheck({
      seeds: determinismSeeds(),
      ticksPerYear: TICKS_PER_YEAR,
      maxYears: DETERMINISM_MAX_YEARS,
      ...(PERSONA_SEED !== undefined ? { personaSeedPath: PERSONA_SEED } : {}),
    });
    process.exit(passed ? 0 : 1);
    return;
  }

  const simOptions = buildSimOptions(SEED);
  console.log(
    `Hollow headless research run — seed=0x${SEED.toString(16)}, ${MAX_YEARS} year(s) @ ${TICKS_PER_YEAR} ticks/year (population=${simOptions.population})`,
  );

  const seam = selectRationalizer({
    kind: RATIONALIZER,
    model: RATIONALIZER_MODEL,
    cachePath: RATIONALIZER_CACHE,
    cacheMode: RATIONALIZER_CACHE_MODE,
  });
  if (seam.note !== null) console.log(`  rationalizer seam: ${seam.note}`);

  const result = runResearch({
    simOptions: seam.rationalizer !== null ? { ...simOptions, rationalizer: seam.rationalizer } : simOptions,
    ticksPerYear: TICKS_PER_YEAR,
    maxYears: MAX_YEARS,
    ...(PERSONA_SEED !== undefined ? { personaSeedPath: PERSONA_SEED } : {}),
    ...(INTERVENTION_LOG !== undefined ? { interventionLogPath: INTERVENTION_LOG } : {}),
  });
  seam.finish();

  const metricsIsJson = EXPORT === "json";
  const metricsPayload = metricsIsJson ? metricsJson(result.metricsRows) : metricsCsv(result.metricsRows);
  const metricsFile = metricsIsJson ? "metrics.json" : "metrics.csv";

  writeExportFile(EXPORT_DIR, metricsFile, metricsPayload);
  writeExportFile(EXPORT_DIR, "events.jsonl", eventsJsonl(result.events));
  writeExportFile(EXPORT_DIR, "lineage.json", lineageJson(result.lineage));
  writeExportFile(EXPORT_DIR, "summary.json", summaryJson(result.summary));

  console.log(`wrote ${result.metricsRows.length} metrics row(s) to ${EXPORT_DIR}/${metricsFile}`);
  console.log(`wrote ${result.events.length} event(s) to ${EXPORT_DIR}/events.jsonl`);
  console.log(`wrote ${result.lineage.length} lineage entrie(s) to ${EXPORT_DIR}/lineage.json`);
  console.log(`wrote run summary to ${EXPORT_DIR}/summary.json`);

  if (result.summary.droppedEventCount > 0) {
    console.warn(
      `WARNING: chronicle dropped ${result.summary.droppedEventCount} event(s) — events.jsonl holds only the newest ${result.events.length}. See droppedEventCount in summary.json.`,
    );
  }

  printSummary(result);
  process.exit(0);
}

main();
