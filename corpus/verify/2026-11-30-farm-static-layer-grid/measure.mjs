// usage: node measure.mjs <client-url> <out.json> [runs=3] [shots-dir]
//
// Farm's Start-to-first-baked-frame under Chrome DevTools' "Fast 4G" preset (corpus brief 34). Needs a built client
// served with its `/sim` proxy (`vite preview`) and the sim server behind it. One warm-up run, then `runs` timed runs,
// each in a fresh browser context: open the home screen on the default seed (0xc0ffee), click Start through the
// accessibility mirror, and time, in the page, the `static-layer` message (its size, when its handler starts and ends:
// parse, decode and bake), the first baked frame (the start of the frame after the first one drawn with the ground,
// so that one is on screen) and the first snapshot. With a shots dir, it also saves a screenshot every 250 ms from
// Start until 1.5 s after that frame (the series). PROFILE=1 adds a CPU profile from Start to that frame and sums the
// inclusive CPU ms under the renderer's bake calls (method names survive the production build's minifier).
// THROTTLE=none drops the throttle. Playwright must resolve from here (it is not a dependency of this repo).
//
// The servers, from the repo root (ports other than the defaults, so a running `npm run dev` is left alone):
//   npm run build -w @farm/client && npm run build -w @farm/server
//   PORT=8797 node games/farm/server/dist/index.mjs
//   cd games/farm/client && SIM_SERVER_URL=ws://localhost:8797 npx vite preview --port 4183
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const [url, out, runsArg = "3", shotsDir] = process.argv.slice(2);
if (url === undefined || out === undefined)
  throw new Error("usage: node measure.mjs <client-url> <out.json> [runs] [shots-dir]");
const RUNS = Number(runsArg);

// Chrome DevTools' "Fast 4G" preset (devtools-frontend NetworkManager.ts): 9 Mbps down and 1.5 Mbps up at 90%,
// 60 ms latency times 2.75.
const FAST_4G = {
  offline: false,
  latency: 60 * 2.75,
  downloadThroughput: ((9 * 1000 * 1000) / 8) * 0.9,
  uploadThroughput: ((1.5 * 1000 * 1000) / 8) * 0.9,
};

// Runs in the page before its own scripts: wraps WebSocket's onmessage so each message is timed around the client's
// own handler, which parses it and, for the static layer, bakes it.
const INIT = `(() => {
  const m = (window.__m = { static: [], attach: null, firstSnapshot: null, longTasks: [] });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) m.longTasks.push({ start: e.startTime, ms: e.duration });
  }).observe({ type: "longtask", buffered: true });
  const Native = window.WebSocket;
  const desc = Object.getOwnPropertyDescriptor(Native.prototype, "onmessage");
  class Timed extends Native {}
  Object.defineProperty(Timed.prototype, "onmessage", {
    configurable: true,
    get() { return desc.get.call(this); },
    set(fn) {
      desc.set.call(this, function (e) {
        const head = typeof e.data === "string" ? e.data.slice(0, 24) : "";
        const t0 = performance.now();
        fn.call(this, e);
        const t1 = performance.now();
        if (head.startsWith('{"type":"static-layer"')) {
          const rec = { arrive: t0, handled: t1, chars: e.data.length, frame: null };
          if (m.static.length === 0) m.raw = e.data;
          m.static.push(rec);
          // The frame after the one that draws the new ground starts once that one is on screen.
          requestAnimationFrame(() => requestAnimationFrame((ts) => { rec.frame = ts; }));
        } else if (head.startsWith('{"type":"snapshot"')) {
          if (m.firstSnapshot === null) m.firstSnapshot = t0;
        } else if (head.startsWith('{"type":"attach"')) {
          if (m.attach === null) m.attach = t0;
        }
      });
    },
  });
  window.WebSocket = Timed;
})();`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const results = [];
try {
  for (let i = 0; i < RUNS + 1; i++) {
    const warmUp = i === 0;
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    if (process.env.THROTTLE !== "none") await cdp.send("Network.emulateNetworkConditions", FAST_4G);
    await page.addInitScript(INIT);
    await page.goto(url, { waitUntil: "load", timeout: 180000 });
    const startButton = () =>
      [...document.querySelectorAll("button")].find((b) => /^Start$/i.test((b.textContent ?? "").trim()));
    await page.waitForFunction(`(${startButton.toString()})() !== undefined`, null, { timeout: 180000 });
    await sleep(1000);
    const profiling = process.env.PROFILE === "1";
    if (profiling) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 100 });
      await cdp.send("Profiler.start");
    }
    const tStart = await page.evaluate(
      `(() => { const b = (${startButton.toString()})(); const t = performance.now(); b.click(); return t; })()`,
    );

    const shots = [];
    const doShots = shotsDir !== undefined && i === 1;
    if (doShots) mkdirSync(shotsDir, { recursive: true });
    const deadline = Date.now() + 120000;
    let frameAt = null;
    for (let n = 0; Date.now() < deadline; n++) {
      if (doShots) {
        const t = await page.evaluate("performance.now()");
        const file = join(shotsDir, `shot-${String(n).padStart(2, "0")}.png`);
        await page.screenshot({ path: file });
        shots.push({ file, atMs: Math.round(t - tStart) });
      }
      const f = await page.evaluate("window.__m.static[0]?.frame ?? null");
      if (f !== null && frameAt === null) frameAt = Date.now();
      if (frameAt !== null && Date.now() - frameAt > (doShots ? 1500 : 0)) break;
      await sleep(doShots ? 250 : 50);
    }
    let bakeCpuMs = null;
    if (profiling) {
      const { profile } = await cdp.send("Profiler.stop");
      const TARGETS = ["bakeStaticLayer", "bakeWaterPattern", "setWaterDepthMask"];
      const parent = new Map();
      const byId = new Map(profile.nodes.map((n) => [n.id, n]));
      for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
      bakeCpuMs = Object.fromEntries(TARGETS.map((t) => [t, 0]));
      for (let k = 0; k < profile.samples.length; k++) {
        const ms = (profile.timeDeltas[k + 1] ?? 0) / 1000;
        const hit = new Set();
        for (let id = profile.samples[k]; id !== undefined; id = parent.get(id)) {
          const name = byId.get(id).callFrame.functionName;
          if (TARGETS.includes(name)) hit.add(name);
        }
        for (const name of hit) bakeCpuMs[name] += ms;
      }
      for (const t of TARGETS) bakeCpuMs[t] = Math.round(bakeCpuMs[t]);
    }
    const m = await page.evaluate(`(() => {
      const m = window.__m;
      const s = m.static[0];
      let parseMs = null;
      if (m.raw) {
        const reps = 3;
        const t0 = performance.now();
        for (let k = 0; k < reps; k++) JSON.parse(m.raw);
        parseMs = (performance.now() - t0) / reps;
      }
      return { s, staticCount: m.static.length, attach: m.attach, firstSnapshot: m.firstSnapshot, longTasks: m.longTasks, parseMs };
    })()`);
    const rel = (t) => (t === null || t === undefined ? null : Math.round(t - tStart));
    const r = {
      run: warmUp ? "warm-up" : i,
      staticKiB: m.s ? +(m.s.chars / 1024).toFixed(1) : null,
      attachMs: rel(m.attach),
      staticArriveMs: rel(m.s?.arrive),
      staticHandlerMs: m.s ? Math.round(m.s.handled - m.s.arrive) : null,
      parseMs: m.parseMs === null ? null : Math.round(m.parseMs),
      firstBakedFrameMs: rel(m.s?.frame),
      firstSnapshotMs: rel(m.firstSnapshot),
      ...(bakeCpuMs === null ? {} : { bakeCpuMs }),
      longTasksAfterStart: m.longTasks
        .filter((t) => t.start >= tStart)
        .map((t) => ({ atMs: Math.round(t.start - tStart), ms: Math.round(t.ms) })),
      shots,
    };
    console.log(JSON.stringify(r));
    results.push(r);
    await context.close();
  }
} finally {
  await browser.close();
}
const timed = results.filter((r) => r.run !== "warm-up");
const summary = {
  url,
  throttle: { preset: "Fast 4G", ...FAST_4G },
  runs: results,
  median: {
    staticKiB: median(timed.map((r) => r.staticKiB)),
    staticArriveMs: median(timed.map((r) => r.staticArriveMs)),
    staticHandlerMs: median(timed.map((r) => r.staticHandlerMs)),
    parseMs: median(timed.map((r) => r.parseMs)),
    firstBakedFrameMs: median(timed.map((r) => r.firstBakedFrameMs)),
    firstSnapshotMs: median(timed.map((r) => r.firstSnapshotMs)),
  },
};
writeFileSync(out, JSON.stringify(summary, null, 2) + "\n");
console.log("median", JSON.stringify(summary.median));
