// usage: node sheet.mjs <shots.json> <title> <out.png>
// Lays out the screenshot series measure.mjs saved (in its first timed run) on one sheet, each shot with its
// time after Start.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [json, title, out] = process.argv.slice(2);
const j = JSON.parse(readFileSync(json, "utf8"));
const run = j.runs[1];
const cells = run.shots
  .map((s) => {
    const b64 = readFileSync(s.file).toString("base64");
    return `<figure><img src="data:image/png;base64,${b64}"><figcaption>+${(s.atMs / 1000).toFixed(2)} s</figcaption></figure>`;
  })
  .join("");
const html = `<!doctype html><html><body style="margin:0;background:black;color:white;font:14px monospace">
<div style="padding:8px 12px">${title} - static-layer message at +${(run.staticArriveMs / 1000).toFixed(2)} s, first baked frame at +${(run.firstBakedFrameMs / 1000).toFixed(2)} s</div>
<div style="display:grid;grid-template-columns:repeat(4,320px);gap:6px;padding:0 12px 12px">${cells}</div>
<style>figure{margin:0}img{width:320px;height:200px;display:block}figcaption{padding:2px 0}</style></body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1320, height: 400 } });
await page.setContent(html);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
