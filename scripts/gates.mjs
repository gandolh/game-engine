import { spawnSync } from "node:child_process";

/** @type {{ name: string, cmd: string, env?: Record<string,string> }[]} */
const STEPS = [
  { name: "typecheck", cmd: "npm run typecheck" },
  { name: "lint", cmd: "npm run lint" },
  { name: "format:check", cmd: "npm run format:check" },
  { name: "conventions", cmd: "npm run check:conventions" },
  { name: "test", cmd: "npm run test" },
  { name: "build (Farm client)", cmd: "npm run build" },
  { name: "smoke - sim (Farm)", cmd: "npm run sim", env: { MAX_DAYS: "1", TICKS_PER_DAY: "20" } },
  { name: "smoke - sim:citadel", cmd: "npm run sim:citadel", env: { MAX_DAYS: "1", TICKS_PER_DAY: "20" } },
  { name: "smoke - sim:hollow", cmd: "npm run sim:hollow", env: { MAX_YEARS: "1" } },
  { name: "smoke - preview", cmd: "npm run preview" },
  { name: "smoke - pack (library-consumer)", cmd: "npm run pack-smoke" },
];

const only = process.argv[2];
const steps = only ? STEPS.filter((s) => s.name.includes(only)) : STEPS;
if (steps.length === 0) {
  console.error(`No gate matches ${JSON.stringify(only)}. Known: ${STEPS.map((s) => s.name).join(", ")}`);
  process.exit(2);
}

const failed = [];
for (const step of steps) {
  console.log(`\n── ${step.name}\n`);
  const started = Date.now();
  const res = spawnSync(step.cmd, {
    shell: true,
    stdio: "inherit",
    env: { ...process.env, ...step.env },
  });
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  if (res.status !== 0) {
    failed.push(step.name);
    console.log(`\n✗ ${step.name} FAILED (exit ${res.status}) after ${secs}s`);
  } else {
    console.log(`\n✓ ${step.name} (${secs}s)`);
  }
}

console.log(`\n${"─".repeat(60)}`);
if (failed.length > 0) {
  console.log(`✗ ${failed.length} of ${steps.length} gates failed: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(`✓ all ${steps.length} gates passed`);
