// usage (from the repo root): npx tsx corpus/verify/2026-12-16-farm-first-load-fixes/server-timing.mjs
// Times what the Farm server pays: importing the world module (which generates the world), importing the rest of
// sim-bootstrap, then bootstrapSim for seeds 0xc0ffee, 1 and 2. One process, so each import is cold.
const t0 = performance.now();
await import("@farm/sim-core/world/regions");
const t1 = performance.now();
const { bootstrapSim } = await import("@farm/sim-core/sim-bootstrap");
const t2 = performance.now();
const runs = [];
for (const seed of [0xc0ffee, 1, 2]) {
  const a = performance.now();
  bootstrapSim({ seed, ticksPerDay: 1200, maxDays: 100 });
  runs.push(Math.round(performance.now() - a));
}
console.log(
  `world import ${Math.round(t1 - t0)} ms, sim-bootstrap import ${Math.round(t2 - t1)} ms, ` +
    `bootstrapSim ${runs.join(" / ")} ms (seeds 0xc0ffee, 1, 2)`,
);
