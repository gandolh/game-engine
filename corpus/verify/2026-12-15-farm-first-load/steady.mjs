// usage: node steady.mjs <file.cpuprofile> [skipMs=3000]
// Inclusive/self time of every function over the samples under renderFrame, skipping the first skipMs of them.
import { readFileSync } from "node:fs";
const [file, skipArg = "3000"] = process.argv.slice(2);
const p = JSON.parse(readFileSync(file, "utf8"));
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const label = (n) => `${n.callFrame.functionName || "(anon)"}:${n.callFrame.lineNumber + 1}`;
let t = p.startTime,
  first = null,
  total = 0;
const incl = new Map(),
  self = new Map();
for (let k = 0; k < p.samples.length; k++) {
  t += p.timeDeltas[k] ?? 0;
  const chain = [];
  for (let id = p.samples[k]; id !== undefined; id = parent.get(id)) chain.push(label(byId.get(id)));
  if (!chain.some((l) => l.startsWith("renderFrame:"))) continue;
  if (first === null) first = t;
  if (t - first < Number(skipArg) * 1000) continue;
  const dt = (p.timeDeltas[k + 1] ?? 0) / 1000;
  total += dt;
  self.set(chain[0], (self.get(chain[0]) ?? 0) + dt);
  for (const l of new Set(chain)) incl.set(l, (incl.get(l) ?? 0) + dt);
}
const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
console.log("renderFrame samples total ms", total.toFixed(0));
for (const [k, v] of top(incl, 70)) console.log("incl", ((100 * v) / total).toFixed(1).padStart(5) + "%", k);
for (const [k, v] of top(self, 30)) console.log("self", ((100 * v) / total).toFixed(1).padStart(5) + "%", k);
