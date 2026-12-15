// usage: node layouts.mjs <url>  — after the first baked frame + 4 s, counts layouts, style recalcs and rAF frames over 5 s.
import { createRequire } from "node:module";
const require = createRequire(process.env.PW_FROM ?? import.meta.url);
const { chromium } = require("playwright");
const [url] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const cdp = await page.context().newCDPSession(page);
await cdp.send("Performance.enable");
await page.addInitScript(`window.__frames = 0; (function f(){ window.__frames++; requestAnimationFrame(f); })();`);
await page.goto(url, { waitUntil: "load" });
const startButton = () =>
  [...document.querySelectorAll("button")].find((b) => /^Start$/i.test((b.textContent ?? "").trim()));
await page.waitForFunction(`(${startButton.toString()})() !== undefined`, null, { polling: 50 });
await page.evaluate(`(${startButton.toString()})().click()`);
await page.waitForFunction("document.getElementById('ui-a11y-hotbar')?.childElementCount > 0", null, {
  timeout: 120000,
  polling: 100,
});
await sleep(Number(process.env.WAIT ?? 6000));
const get = async () =>
  Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
const a = await get();
const fa = await page.evaluate("window.__frames");
await sleep(5000);
const b = await get();
const fb = await page.evaluate("window.__frames");
const frames = fb - fa;
console.log(
  JSON.stringify({
    frames,
    layouts: b.LayoutCount - a.LayoutCount,
    scriptMs: Math.round(1000 * (b.ScriptDuration - a.ScriptDuration)),
    taskMs: Math.round(1000 * (b.TaskDuration - a.TaskDuration)),
    layoutsPerFrame: +((b.LayoutCount - a.LayoutCount) / frames).toFixed(2),
    styleRecalcsPerFrame: +((b.RecalcStyleCount - a.RecalcStyleCount) / frames).toFixed(2),
    layoutMsPerFrame: +((1000 * (b.LayoutDuration - a.LayoutDuration)) / frames).toFixed(2),
    styleMsPerFrame: +((1000 * (b.RecalcStyleDuration - a.RecalcStyleDuration)) / frames).toFixed(2),
    scriptMsPerFrame: +((1000 * (b.ScriptDuration - a.ScriptDuration)) / frames).toFixed(2),
    nodes: b.Nodes,
  }),
);
await browser.close();
