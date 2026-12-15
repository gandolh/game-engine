// usage: node profile-load.mjs <client-url> <out-prefix>
// One cold load at THROTTLE (default 4) with the CPU profiler on from navigation to 4 s after the first baked frame.
// Writes <out-prefix>.cpuprofile and prints, for each long task (>= 200 ms), the functions with the most inclusive
// and self time inside it.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(process.env.PW_FROM ?? import.meta.url);
const { chromium } = require("playwright");
const [url, prefix] = process.argv.slice(2);
const RATE = Number(process.env.THROTTLE ?? 4);

const INIT = `(() => {
  const m = (window.__m = { longTasks: [], frame: null, staticArrive: null, startAt: null });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.longTasks.push({ start: e.startTime, ms: e.duration }); })
    .observe({ type: "longtask", buffered: true });
  const Native = window.WebSocket;
  const desc = Object.getOwnPropertyDescriptor(Native.prototype, "onmessage");
  class Timed extends Native {}
  Object.defineProperty(Timed.prototype, "onmessage", { configurable: true, get() { return desc.get.call(this); }, set(fn) {
    desc.set.call(this, function (e) {
      const head = typeof e.data === "string" ? e.data.slice(0, 24) : "";
      if (head.startsWith('{"type":"static-layer"') && m.staticArrive === null) {
        m.staticArrive = performance.now();
        fn.call(this, e);
        requestAnimationFrame(() => requestAnimationFrame((ts) => { m.frame = ts; }));
        return;
      }
      fn.call(this, e);
    });
  } });
  window.WebSocket = Timed;
  m.gaps = []; let last = null;
  const loop = (ts) => { if (last !== null && ts - last > 100) m.gaps.push({ at: Math.round(last), ms: Math.round(ts - last) }); last = ts; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
})();`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
if (RATE > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
await page.addInitScript(INIT);
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
await cdp.send("Profiler.start");
const wallStart = Date.now();
await page.goto(url, { waitUntil: "load", timeout: 180000 });
const startButton = () =>
  [...document.querySelectorAll("button")].find((b) => /^Start$/i.test((b.textContent ?? "").trim()));
await page.waitForFunction(`(${startButton.toString()})() !== undefined`, null, { timeout: 180000, polling: 20 });
await sleep(1500);
const tStart = await page.evaluate(
  `(() => { const b = (${startButton.toString()})(); const t = performance.now(); window.__m.startAt = t; b.click(); return t; })()`,
);
const deadline = Date.now() + 120000;
let frameAt = null;
while (Date.now() < deadline) {
  const f = await page.evaluate("window.__m.frame");
  if (f !== null && frameAt === null) frameAt = Date.now();
  if (frameAt !== null && Date.now() - frameAt > Number(process.env.AFTER_MS ?? 12000)) break;
  await sleep(100);
}
const { profile } = await cdp.send("Profiler.stop");
const m = await page.evaluate("window.__m");
await browser.close();
writeFileSync(`${prefix}.cpuprofile`, JSON.stringify(profile));

// Map profile time (microseconds, monotonic) to page time: the profile's startTime matches performance.timeOrigin-based
// time only up to an offset, so align on the first long task instead: use the sample timestamps directly and report
// windows by page time through the offset between profile.startTime and navigation (approximate: the profile started
// just before navigation).
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const times = [];
let t = profile.startTime;
for (let k = 0; k < profile.samples.length; k++) {
  t += profile.timeDeltas[k] ?? 0;
  times.push(t);
}
// The page's timeOrigin is navigation start; the profiler started a few ms earlier. Estimate the offset from the
// first sample that is inside a JS frame of the page's own bundle.
const label = (n) => {
  const cf = n.callFrame;
  const file = (cf.url || "").split("/").pop();
  return `${cf.functionName || "(anon)"} ${file}:${cf.lineNumber + 1}`;
};
let offsetUs = null;
for (let k = 0; k < profile.samples.length; k++) {
  const n = byId.get(profile.samples[k]);
  if ((n.callFrame.url || "").includes("/assets/index-")) {
    offsetUs = times[k];
    break;
  }
}
const firstLong = m.longTasks[0];
const toPage = (us) => (us - offsetUs) / 1000 + (firstLong ? firstLong.start : 0);
const windows = m.longTasks.filter((lt) => lt.ms >= 200);
const report = [];
for (const w of windows) {
  const incl = new Map(),
    self = new Map();
  let total = 0;
  for (let k = 0; k < profile.samples.length; k++) {
    const pt = toPage(times[k]);
    if (pt < w.start || pt > w.start + w.ms) continue;
    const dt = (profile.timeDeltas[k + 1] ?? 0) / 1000;
    total += dt;
    const leaf = byId.get(profile.samples[k]);
    self.set(label(leaf), (self.get(label(leaf)) ?? 0) + dt);
    const seen = new Set();
    for (let id = profile.samples[k]; id !== undefined; id = parent.get(id)) {
      const l = label(byId.get(id));
      if (seen.has(l)) continue;
      seen.add(l);
      incl.set(l, (incl.get(l) ?? 0) + dt);
    }
  }
  const top = (mp, n) =>
    [...mp.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k, v]) => `${v.toFixed(0).padStart(6)} ms  ${k}`);
  report.push({
    atMs: Math.round(w.start),
    sinceStartMs: Math.round(w.start - tStart),
    ms: Math.round(w.ms),
    sampledMs: Math.round(total),
    inclusive: top(incl, 40),
    self: top(self, 20),
  });
}
console.log(
  "rAF gaps > 100 ms (page time):",
  JSON.stringify(m.gaps.filter((g) => g.at > tStart).map((g) => ({ sinceStart: Math.round(g.at - tStart), ms: g.ms }))),
);
writeFileSync(
  `${prefix}.report.json`,
  JSON.stringify({ tStart, staticArrive: m.staticArrive, frame: m.frame, report }, null, 2),
);
for (const r of report) {
  console.log(`\n=== long task at ${r.atMs} ms (since Start ${r.sinceStartMs}), ${r.ms} ms, sampled ${r.sampledMs} ms`);
  console.log("-- inclusive");
  for (const l of r.inclusive) console.log(l);
  console.log("-- self");
  for (const l of r.self) console.log(l);
}
