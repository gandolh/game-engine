// usage: node bench-4x.mjs <client-url-with-?bench&profile> <out.json>   (THROTTLE, default 4)
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const require = createRequire(process.env.PW_FROM ?? import.meta.url);
const { chromium } = require("playwright");
const [url, out] = process.argv.slice(2);
const RATE = Number(process.env.THROTTLE ?? 4);
const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--enable-precise-memory-info",
  ],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
if (RATE > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
await page.goto(url, { waitUntil: "load", timeout: 180000 });
await page.waitForFunction("window.__benchResult !== undefined", null, { timeout: 300000, polling: 1000 });
const r = await page.evaluate("window.__benchResult");
await browser.close();
writeFileSync(out, JSON.stringify(r, null, 2));
const t = r.timers ?? {};
for (const [k, v] of Object.entries(t)) console.log(k.padEnd(28), JSON.stringify(v));
console.log("counters", JSON.stringify(r.counters));
console.log("frames.drawn", JSON.stringify(r.frames?.drawn));
