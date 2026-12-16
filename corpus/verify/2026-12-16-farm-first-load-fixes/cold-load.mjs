// usage: node cold-load.mjs <client-url> <out.json> [runs=3]
// Farm's whole first load in a fresh browser context (cold cache): navigation, boot to the home screen, Start,
// the static-layer message, the bake, the first baked frame. CPU throttled by THROTTLE (default 4) through CDP.
// Also counts GL texture bytes, program links (when they happen), 2D canvases made, and samples the RSS of every
// Chromium process (SwiftShader keeps textures in the GPU process's RAM, as an iGPU keeps them in shared RAM).
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { execSync } from "node:child_process";

const require = createRequire(process.env.PW_FROM ?? import.meta.url);
const { chromium } = require("playwright");

const [url, out, runsArg = "3"] = process.argv.slice(2);
const RUNS = Number(runsArg);
const RATE = Number(process.env.THROTTLE ?? 4);

const INIT = `(() => {
  const m = (window.__m = { static: [], attach: null, firstSnapshot: null, longTasks: [], links: [], tex: [], canvases: [], startAt: null });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.longTasks.push({ start: e.startTime, ms: e.duration }); })
    .observe({ type: "longtask", buffered: true });
  const P = WebGL2RenderingContext.prototype;
  const link = P.linkProgram;
  P.linkProgram = function (p) { const t0 = performance.now(); link.call(this, p); this.getProgramParameter(p, this.LINK_STATUS); m.links.push({ at: t0, ms: performance.now() - t0 }); };
  const tex2d = P.texImage2D;
  P.texImage2D = function (...a) {
    let w = 0, h = 0;
    if (a.length >= 9) { w = a[3]; h = a[4]; } else { const s = a[5]; w = s.width ?? s.videoWidth ?? 0; h = s.height ?? s.videoHeight ?? 0; }
    const t0 = performance.now(); tex2d.apply(this, a); m.tex.push({ at: t0, ms: performance.now() - t0, w, h });
  };
  const OC = window.OffscreenCanvas;
  if (OC) window.OffscreenCanvas = class extends OC { constructor(w, h) { super(w, h); m.canvases.push({ at: performance.now(), w, h }); } };
  const Native = window.WebSocket;
  const desc = Object.getOwnPropertyDescriptor(Native.prototype, "onmessage");
  class Timed extends Native {}
  Object.defineProperty(Timed.prototype, "onmessage", { configurable: true, get() { return desc.get.call(this); }, set(fn) {
    desc.set.call(this, function (e) {
      const head = typeof e.data === "string" ? e.data.slice(0, 24) : "";
      const t0 = performance.now(); fn.call(this, e); const t1 = performance.now();
      if (head.startsWith('{"type":"static-layer"')) {
        const rec = { arrive: t0, handled: t1, chars: e.data.length, frame: null };
        m.static.push(rec);
        requestAnimationFrame(() => requestAnimationFrame((ts) => { rec.frame = ts; }));
      } else if (head.startsWith('{"type":"snapshot"')) { if (m.firstSnapshot === null) m.firstSnapshot = t0; }
      else if (head.startsWith('{"type":"attach"')) { if (m.attach === null) m.attach = t0; }
    });
  } });
  window.WebSocket = Timed;
})();`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => {
  const s = xs.filter((x) => x !== null).sort((a, b) => a - b);
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
};
const rssMb = () => {
  try {
    const outp = execSync(
      "ps -eo rss,args | grep -E 'ms-playwright|pw-browsers' | grep -v grep | awk '{s+=$1} END {print s}'",
    )
      .toString()
      .trim();
    return Math.round(Number(outp) / 1024);
  } catch {
    return null;
  }
};

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--enable-precise-memory-info",
  ],
});
const results = [];
try {
  for (let i = 0; i < RUNS + 1; i++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    if (RATE > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
    await page.addInitScript(INIT);
    const rssBase = rssMb();
    let rssPeak = rssBase;
    const sampler = setInterval(() => {
      const r = rssMb();
      if (r !== null && r > rssPeak) rssPeak = r;
    }, 150);
    let bytes = 0;
    page.on("response", async (res) => {
      try {
        const b = await res.body();
        bytes += b.length;
      } catch {}
    });
    await page.goto(url, { waitUntil: "load", timeout: 180000 });
    const startButton = () =>
      [...document.querySelectorAll("button")].find((b) => /^Start$/i.test((b.textContent ?? "").trim()));
    await page.waitForFunction(`(${startButton.toString()})() !== undefined`, null, { timeout: 180000, polling: 20 });
    const homeAt = await page.evaluate("performance.now()");
    const nav = await page.evaluate(
      `(() => { const n = performance.getEntriesByType("navigation")[0]; return { responseEnd: n.responseEnd, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd }; })()`,
    );
    const metricsHome = Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]),
    );
    await sleep(1500);
    const rssHome = rssMb();
    const tStart = await page.evaluate(
      `(() => { const b = (${startButton.toString()})(); const t = performance.now(); window.__m.startAt = t; b.click(); return t; })()`,
    );
    const deadline = Date.now() + 120000;
    let frameAt = null;
    while (Date.now() < deadline) {
      const f = await page.evaluate("window.__m.static[0]?.frame ?? null");
      if (f !== null && frameAt === null) frameAt = Date.now();
      if (frameAt !== null && Date.now() - frameAt > 3000) break;
      await sleep(50);
    }
    const metricsEnd = Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]),
    );
    clearInterval(sampler);
    const rssPlay = rssMb();
    const m = await page.evaluate(`(() => {
      const m = window.__m; const heap = performance.memory ? performance.memory.usedJSHeapSize : null;
      return { s: m.static[0], attach: m.attach, firstSnapshot: m.firstSnapshot, longTasks: m.longTasks, links: m.links, tex: m.tex, canvases: m.canvases, heap };
    })()`);
    const rel = (t) => (t === null || t === undefined ? null : Math.round(t - tStart));
    const texBefore = m.tex.filter((t) => t.at < tStart),
      texAfter = m.tex.filter((t) => t.at >= tStart);
    const big = m.tex
      .filter((t) => t.w * t.h >= 1024 * 1024)
      .map((t) => ({ atMs: rel(t.at), ms: Math.round(t.ms), w: t.w, h: t.h }));
    const r = {
      run: i === 0 ? "warm-up" : i,
      throttle: RATE,
      boot: {
        responseEnd: Math.round(nav.responseEnd),
        dcl: Math.round(nav.dcl),
        load: Math.round(nav.load),
        homeReadyMs: Math.round(homeAt),
        bytesTransferred: bytes,
        longTasksBeforeStart: m.longTasks
          .filter((t) => t.start < tStart)
          .map((t) => ({ atMs: Math.round(t.start), ms: Math.round(t.ms) })),
        scriptSecToHome: +metricsHome.ScriptDuration.toFixed(3),
        taskSecToHome: +metricsHome.TaskDuration.toFixed(3),
      },
      start: {
        attachMs: rel(m.attach),
        staticArriveMs: rel(m.s?.arrive),
        staticHandlerMs: m.s ? Math.round(m.s.handled - m.s.arrive) : null,
        firstBakedFrameMs: rel(m.s?.frame),
        firstSnapshotMs: rel(m.firstSnapshot),
        staticKiB: m.s ? +(m.s.chars / 1024).toFixed(1) : null,
        longTasksAfterStart: m.longTasks
          .filter((t) => t.start >= tStart)
          .map((t) => ({ atMs: Math.round(t.start - tStart), ms: Math.round(t.ms) })),
      },
      gl: {
        programLinks: m.links.length,
        linksAfterStart: m.links.filter((l) => l.at >= tStart).map((l) => ({ atMs: rel(l.at), ms: +l.ms.toFixed(1) })),
        linkMsTotal: +m.links.reduce((a, l) => a + l.ms, 0).toFixed(1),
        texBytesBeforeStart: texBefore.reduce((a, t) => a + t.w * t.h * 4, 0),
        texBytesAfterStart: texAfter.reduce((a, t) => a + t.w * t.h * 4, 0),
        bigTextures: big,
      },
      canvases2d: m.canvases.map((c) => ({ atMs: rel(c.at), w: c.w, h: c.h })),
      memory: {
        jsHeapMb: m.heap === null ? null : Math.round(m.heap / 1048576),
        chromiumRssMb: { atStart: rssBase, home: rssHome, peak: rssPeak, playing: rssPlay },
      },
      mainThreadSec: { script: +metricsEnd.ScriptDuration.toFixed(3), task: +metricsEnd.TaskDuration.toFixed(3) },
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
  throttle: RATE,
  runs: results,
  median: {
    homeReadyMs: median(timed.map((r) => r.boot.homeReadyMs)),
    staticArriveMs: median(timed.map((r) => r.start.staticArriveMs)),
    staticHandlerMs: median(timed.map((r) => r.start.staticHandlerMs)),
    firstBakedFrameMs: median(timed.map((r) => r.start.firstBakedFrameMs)),
    rssPeakMb: median(timed.map((r) => r.memory.chromiumRssMb.peak)),
    rssHomeMb: median(timed.map((r) => r.memory.chromiumRssMb.home)),
  },
};
writeFileSync(out, JSON.stringify(summary, null, 2) + "\n");
console.log("median", JSON.stringify(summary.median));
