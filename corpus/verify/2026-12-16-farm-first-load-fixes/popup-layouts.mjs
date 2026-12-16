// usage: node popup-layouts.mjs <url> — like the 2026-12-15 folder's layouts.mjs, but it plays at 4x and measures
// only once a juice popup (the floating "+12g" text) is on screen: the frames where the page has DOM to write
// besides the mirror. It reports layouts a frame and how many of the measured frames had a popup live.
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
// A popup is a juice overlay child shown with display: block; the overlay is the absolute div with z-index 100.
await page.addInitScript(`
  window.__frames = 0; window.__popupFrames = 0;
  window.__popupLive = () => [...document.querySelectorAll("div")].some(
    (d) => d.style.zIndex === "100" && [...d.children].some((c) => c.style.display === "block"));
  (function f(){ window.__frames++; if (window.__popupLive()) window.__popupFrames++; requestAnimationFrame(f); })();
`);
await page.goto(url, { waitUntil: "load" });
const byText = (re) => `[...document.querySelectorAll("button")].find((b) => ${re}.test((b.textContent ?? "").trim()))`;
await page.waitForFunction(`${byText(/^Start$/i)} !== undefined`, null, { polling: 50 });
await page.evaluate(`${byText(/^Start$/i)}.click()`);
await page.waitForFunction("document.getElementById('ui-a11y-hotbar')?.childElementCount > 0", null, {
  timeout: 120000,
  polling: 100,
});
await page.evaluate(`${byText(/^4x$/)}?.click()`);
await page.waitForFunction("window.__popupLive()", null, { timeout: 180000, polling: 50 });
const get = async () =>
  Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
const a = await get();
const fa = await page.evaluate("[window.__frames, window.__popupFrames]");
await sleep(5000);
const b = await get();
const fb = await page.evaluate("[window.__frames, window.__popupFrames]");
const frames = fb[0] - fa[0];
const layouts = b.LayoutCount - a.LayoutCount;
console.log(
  JSON.stringify({
    frames,
    popupFrames: fb[1] - fa[1],
    layouts,
    layoutsPerFrame: Math.round((layouts / frames) * 100) / 100,
    styleRecalcsPerFrame: Math.round(((b.RecalcStyleCount - a.RecalcStyleCount) / frames) * 100) / 100,
  }),
);
await browser.close();
