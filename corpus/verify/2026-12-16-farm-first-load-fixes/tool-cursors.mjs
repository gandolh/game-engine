// usage: node tool-cursors.mjs <client-url>
// Starts a game, presses the hotbar keys 1-8 in turn, and prints the canvas's computed cursor for each slot with the
// HTTP status of the cursor file it names (fetched from the same server).
import { createRequire } from "node:module";
const require = createRequire(process.env.PW_FROM ?? import.meta.url);
const { chromium } = require("playwright");
const [url] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await page.goto(url, { waitUntil: "load" });
const startButton = () =>
  [...document.querySelectorAll("button")].find((b) => /^Start$/i.test((b.textContent ?? "").trim()));
await page.waitForFunction(`(${startButton.toString()})() !== undefined`, null, { polling: 50 });
await page.evaluate(`(${startButton.toString()})().click()`);
await page.waitForFunction("document.getElementById('ui-a11y-hotbar')?.childElementCount > 0", null, {
  timeout: 120000,
  polling: 100,
});
await sleep(1500);
for (const key of ["1", "2", "3", "4", "5", "6", "7", "8"]) {
  await page.keyboard.press(key);
  await sleep(1500);
  const cursor = await page.evaluate(`getComputedStyle(document.querySelector("canvas")).cursor`);
  const file = /url\("?([^")]+)"?\)/.exec(cursor)?.[1] ?? null;
  const status = file === null ? "-" : (await page.request.get(new URL(file, url).href)).status();
  console.log(`slot ${key}: ${cursor}  ->  ${status}`);
}
await browser.close();
