// usage: node loop.mjs <citadel|mathquest|farm> <client-url> <out.json> [runs=10]
//
// The click loop for corpus brief 35: drives a BUILT client (served at <client-url>, base "/") in headless Chromium
// (Playwright's, WebGL2 on SwiftShader) through real browser input (CDP mouse and touch), checks that each gesture
// acts, and times the release to the first frame that shows a change. Exits 1 when any gesture did not act.
//
// Gestures (each must act):
//   jitter    a press, a 2 px move, a release
//   oneframe  a press and a release with no game frame between them (the game's rAF callbacks are held)
//   afterhud  a click right after a click on an in-canvas HUD button
//   touch     a touch tap with a 2 px move (a phone); "touch hold" is the same held for 800 ms
// Farm runs only the gestures, on its home screen's Randomize (step 4 of the brief); it has no latency runs.
// Latency: `runs` plain clicks; for each, the in-page time of the release, of the command's postMessage to the sim
// worker, of the snapshot that answers it, and of the end of the first frame whose pixels under the probe changed
// (the frame that drew it; it is on screen at the next vsync), with that frame's index after the release (0 = the
// first frame after the release).
//
// Playwright must resolve from here (it is not a dependency of this repo). Serve each built client with
// `node serve.mjs <dist-dir> <port>` (Citadel and MateQuest need nothing else; Farm needs its sim server behind
// `vite preview`'s /sim proxy, as in ../2026-11-30-farm-static-layer-grid/measure.mjs), then e.g.
//   node loop.mjs citadel http://127.0.0.1:4284/ cit-after.json 10
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const [game, url, out, runsArg = "10"] = process.argv.slice(2);
if (game === undefined || url === undefined || out === undefined)
  throw new Error("usage: node loop.mjs <citadel|mathquest|farm> <client-url> <out.json> [runs]");
const RUNS = Number(runsArg);

// Runs in the page before its own scripts. Records every game frame (rAF callback) with an optional pixel probe
// read right after the game drew, every message posted to the sim worker and every snapshot back, and every
// release. `hold` defers the game's frame callbacks so a press and a release land with no frame between them.
const INIT = `(() => {
  const m = (window.__m = { frames: [], posts: [], snaps: [], ups: [], ctxs: [], probe: null, hold: false });
  const nativeGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = nativeGetContext.call(this, type, ...rest);
    if (type === "webgl2" && ctx !== null) m.ctxs.push({ gl: ctx, canvas: this });
    return ctx;
  };
  // The game's context: the last WebGL2 context whose canvas is on the page (a support probe's is not).
  function game() {
    for (let i = m.ctxs.length - 1; i >= 0; i--) if (m.ctxs[i].canvas.isConnected && m.ctxs[i].canvas.clientWidth > 0) return m.ctxs[i];
    return undefined;
  }
  function read() {
    const p = m.probe, g = game();
    if (p === null || g === undefined) return null;
    const gl = g.gl, c = g.canvas;
    const s = c.width / c.clientWidth;
    const w = Math.round(p.w * s), h = Math.round(p.h * s);
    const x = Math.round(p.x * s), y = c.height - Math.round((p.y + p.h) * s);
    const px = new Uint8Array(w * h * 4);
    const prev = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prev);
    // A frame that drew nothing (Farm draws only when something changed) leaves a cleared buffer: not a frame.
    return px.some((v) => v !== 0) ? px : null;
  }
  const nativeRaf = window.requestAnimationFrame.bind(window);
  const held = [];
  window.requestAnimationFrame = (cb) => nativeRaf((ts) => {
    if (m.hold) { held.push(cb); return; }
    const t0 = performance.now();
    cb(ts);
    const t1 = performance.now();
    m.frames.push({ ts, t0, t1, px: read() });
    if (m.frames.length > 400) m.frames.splice(0, 200);
  });
  m.unhold = () => { m.hold = false; for (const cb of held.splice(0)) window.requestAnimationFrame(cb); };
  for (const type of ["pointerup", "mouseup", "touchend"])
    window.addEventListener(type, () => m.ups.push({ type, t: performance.now() }), true);
  const NativeWorker = window.Worker;
  window.Worker = class extends NativeWorker {
    constructor(...a) {
      super(...a);
      this.addEventListener("message", (e) => {
        const d = e.data;
        if (d !== null && typeof d === "object" && d.type === "snapshot")
          m.snaps.push({ t: performance.now(), buildings: d.snapshot?.buildings?.length ?? null, mode: d.snapshot?.mode ?? null });
      });
    }
    postMessage(msg, ...rest) {
      m.posts.push({ t: performance.now(), type: msg?.command?.type ?? msg?.type ?? null });
      return super.postMessage(msg, ...rest);
    }
  };
})();`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => {
  const s = xs.filter((x) => x !== null).sort((a, b) => a - b);
  if (s.length === 0) return null;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

// --- Input, through the browser's own pipeline (CDP), so it builds pointer/mouse/click events itself. ---
async function hover(page, x, y) {
  await page.mouse.move(x, y);
  await sleep(120);
}
async function plainClick(page, x, y) {
  await hover(page, x, y);
  await page.mouse.down();
  await sleep(60);
  await page.mouse.up();
}
async function jitterClick(page, x, y) {
  await hover(page, x, y);
  await page.mouse.down();
  await sleep(40);
  await page.mouse.move(x + 2, y + 1);
  await sleep(40);
  await page.mouse.up();
}
async function rightClick(page, x, y) {
  await hover(page, x, y);
  await page.mouse.down({ button: "right" });
  await sleep(60);
  await page.mouse.up({ button: "right" });
}
async function oneFrameClick(page, x, y) {
  await hover(page, x, y);
  await page.evaluate("window.__m.hold = true");
  await page.mouse.down();
  await page.mouse.up();
  await sleep(40);
  await page.evaluate("window.__m.unhold()");
}
/** A one-finger touch: down, a 2 px move, up after `holdMs` in all. Through CDP, so the browser builds the rest. */
async function touchTap(page, x, y, holdMs = 80) {
  const cdp = await page.context().newCDPSession(page);
  const pt = (px, py) => [{ x: px, y: py, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(x, y) });
  await sleep(40);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(x + 2, y + 1) });
  await sleep(Math.max(40, holdMs - 40));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}
const touchHold = (page, x, y) => touchTap(page, x, y, 800);

/** Marks "now" in the page; posts, snapshots, releases and frames after it belong to the next gesture. */
async function mark(page) {
  return page.evaluate("(window.__m.ups.length = 0, performance.now())");
}
async function postsSince(page, t, type) {
  return page.evaluate(`window.__m.posts.filter((p) => p.t >= ${t} && p.type === ${JSON.stringify(type)})`);
}

/**
 * The latency of the gesture whose release came after `since`: release → command post → snapshot → the end of
 * the first frame in which more than `minDiff` (a share, 0-1) of the probe's pixels changed against the last frame
 * drawn before the release.
 */
async function latency(page, since, command, minDiff) {
  return page.evaluate(
    `(() => {
      const m = window.__m;
      const up = m.ups.find((u) => u.t >= ${since});
      if (up === undefined) return null;
      // The share of probe pixels whose colour moved by more than 40 in some channel: a slow tint (day/night)
      // never counts, a glyph or a sprite does.
      const diff = (a, b) => { let c = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 40) c++; return c / (a.length / 4); };
      const before = m.frames.filter((f) => f.t1 < up.t && f.px !== null);
      const base = before[before.length - 1];
      const after = m.frames.filter((f) => f.t0 > up.t && f.px !== null);
      const stamps = [...new Set(after.map((f) => f.ts))];
      let seen = null;
      if (base !== undefined) for (const f of after) if (diff(f.px, base.px) > ${minDiff}) { seen = f; break; }
      const post = ${command === null ? "undefined" : `m.posts.find((p) => p.t >= ${since} && p.type === ${JSON.stringify(command)})`};
      const snap = post === undefined ? undefined : m.snaps.find((s) => s.t >= post.t);
      return {
        release: up.type,
        postMs: post === undefined ? null : +(post.t - up.t).toFixed(1),
        snapshotMs: snap === undefined ? null : +(snap.t - up.t).toFixed(1),
        visibleMs: seen === null ? null : +(seen.t1 - up.t).toFixed(1),
        visibleFrame: seen === null ? null : stamps.indexOf(seen.ts),
        frameMs: after.length < 2 ? null : +((after[after.length - 1].t0 - after[0].t0) / Math.max(1, stamps.length - 1)).toFixed(1),
      };
    })()`,
  );
}

async function newPage(browser, touch = false) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: touch });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  await page.addInitScript(INIT);
  await page.goto(url, { waitUntil: "load", timeout: 120000 });
  return { context, page };
}
const waitForButton = (page, re) =>
  page.waitForFunction(
    `[...document.querySelectorAll("button")].some((b) => ${re}.test((b.textContent ?? "").trim()))`,
    null,
    { timeout: 120000 },
  );

// ---------------------------------------------------------------------------------------------------------------
// Citadel: 1280×800, cozy ruleset. The build bar's House button is at (40, 691); the 2x speed button at (614, 36).
// The world spots are bare grass around the seeded town that the opening camera frames.
// ---------------------------------------------------------------------------------------------------------------
const CIT = {
  cozy: [438, 338],
  house: [40, 691],
  speed2: [614, 36],
  spots: [
    [300, 300],
    [380, 250],
    [220, 380],
    [960, 260],
    [880, 220],
    [300, 470],
    [420, 520],
    [1040, 300],
    [180, 260],
    [560, 240],
  ],
};
async function citadelPage(browser, touch = false) {
  const { context, page } = await newPage(browser, touch);
  await waitForButton(page, "/^Cozy$/");
  await sleep(1500);
  await plainClick(page, ...CIT.cozy);
  await page.waitForFunction("window.__m.snaps.length > 0", null, { timeout: 60000 });
  await sleep(2500);
  return { context, page };
}
/** Did a world click after `since` send a placeBuilding? */
async function placed(page, since) {
  await sleep(700);
  return (await postsSince(page, since, "placeBuilding")).length > 0;
}
/**
 * One gesture's two checks: the gesture on the House button (then a plain world click must place), and the gesture
 * on the world with the tool picked by a plain click (it must place). Spots 0 and 1.
 */
async function citadelGesture(browser, name, gesture, touch = false) {
  const checks = {};
  const { context, page } = await citadelPage(browser, touch);
  const worldClick = touch ? (x, y) => touchTap(page, x, y) : (x, y) => plainClick(page, x, y);
  await gesture(page, ...CIT.house);
  await sleep(300);
  let t = await mark(page);
  await worldClick(...CIT.spots[0]);
  checks[`${name}: on the House button, then a world click places`] = await placed(page, t);
  await plainClick(page, ...CIT.house);
  await sleep(300);
  t = await mark(page);
  await gesture(page, ...CIT.spots[1]);
  checks[`${name}: on the world (place a house)`] = await placed(page, t);
  await context.close();
  return checks;
}

async function citadel(browser) {
  const checks = {
    ...(await citadelGesture(browser, "jitter", jitterClick)),
    ...(await citadelGesture(browser, "oneframe", oneFrameClick)),
    ...(await citadelGesture(browser, "touch", touchTap, true)),
    ...(await citadelGesture(browser, "touch hold", touchHold, true)),
  };
  {
    const { context, page } = await citadelPage(browser);
    await plainClick(page, ...CIT.house);
    let t = await mark(page);
    await plainClick(page, ...CIT.spots[0]);
    checks["afterhud: a world click right after the House click places"] = await placed(page, t);
    await plainClick(page, ...CIT.speed2);
    t = await mark(page);
    await plainClick(page, ...CIT.spots[1]);
    checks["afterhud: a world click right after the 2x click places"] = await placed(page, t);
    await rightClick(page, ...CIT.house);
    t = await mark(page);
    await plainClick(page, ...CIT.spots[2]);
    checks["afterhud: a world click right after a right-click on the build bar places"] = await placed(page, t);
    await context.close();
  }
  // Latency: plain placements, five per page (a house costs 4 of the 40 starting wood).
  const lat = [];
  for (let p = 0; p * 5 < RUNS; p++) {
    const { context, page } = await citadelPage(browser);
    await plainClick(page, ...CIT.house);
    await sleep(300);
    for (let i = 0; i < 5 && p * 5 + i < RUNS; i++) {
      const [x, y] = CIT.spots[(p * 5 + i) % CIT.spots.length];
      await page.evaluate(`window.__m.probe = { x: ${x - 30}, y: ${y - 20}, w: 60, h: 40 }`);
      await hover(page, x, y);
      await sleep(300);
      const t = await mark(page);
      await plainClick(page, x, y);
      await sleep(700);
      const r = await latency(page, t, "placeBuilding", 0.1);
      console.log("latency", JSON.stringify(r));
      lat.push(r);
      await page.evaluate("window.__m.probe = null");
    }
    await context.close();
  }
  return { checks, lat };
}

// ---------------------------------------------------------------------------------------------------------------
// MateQuest: 1280×800, seed 1, Romanian (a fresh context has no saved locale). The map's first node is at
// (130, 276); in the fight, Atacă is at (570, 742), the keypad's 3 at (904, 557) and ← at (782, 707), and the
// typed answer shows in the box at (836, 480)-(904, 518).
// ---------------------------------------------------------------------------------------------------------------
const MQ = { node: [130, 276], attack: [570, 742], three: [904, 557], back: [782, 707] };
const ANSWER_BOX = { x: 836, y: 480, w: 68, h: 38 };
async function mathquestPage(browser, touch = false) {
  const { context, page } = await newPage(browser, touch);
  await waitForButton(page, "/^Drumul 1/");
  await sleep(1000);
  return { context, page };
}
async function posted(page, since, type) {
  await sleep(500);
  return (await postsSince(page, since, type)).length > 0;
}
/** Did a click after `since` change the typed-answer box? (A digit is client-only: it never reaches the worker.) */
async function typed(page, since) {
  await sleep(400);
  const r = await latency(page, since, null, 0.01);
  return r !== null && r.visibleMs !== null;
}
/**
 * One gesture's three checks, each from a known state: on a map node (it must choose the node), on Atacă (it must
 * choose the action) and on the keypad's 3 (it must type the digit). A gesture that fails is followed by a plain
 * click, so the next check still starts where it should.
 */
async function mathquestGesture(browser, name, gesture, touch = false) {
  const checks = {};
  const { context, page } = await mathquestPage(browser, touch);
  let t = await mark(page);
  await gesture(page, ...MQ.node);
  checks[`${name}: map node`] = await posted(page, t, "choose-node");
  if (!checks[`${name}: map node`]) await plainClick(page, ...MQ.node);
  await sleep(500);
  t = await mark(page);
  await gesture(page, ...MQ.attack);
  checks[`${name}: Atacă`] = await posted(page, t, "choose-action");
  if (!checks[`${name}: Atacă`]) await plainClick(page, ...MQ.attack);
  await sleep(500);
  await page.evaluate(`window.__m.probe = ${JSON.stringify(ANSWER_BOX)}`);
  await sleep(200);
  t = await mark(page);
  await gesture(page, ...MQ.three);
  checks[`${name}: keypad 3`] = await typed(page, t);
  await context.close();
  return checks;
}

async function mathquest(browser) {
  const checks = {
    ...(await mathquestGesture(browser, "jitter", jitterClick)),
    ...(await mathquestGesture(browser, "oneframe", oneFrameClick)),
    ...(await mathquestGesture(browser, "touch", touchTap, true)),
    ...(await mathquestGesture(browser, "touch hold", touchHold, true)),
  };
  {
    const { context, page } = await mathquestPage(browser);
    await plainClick(page, ...MQ.node);
    await sleep(800);
    await page.evaluate(`window.__m.probe = ${JSON.stringify(ANSWER_BOX)}`);
    await plainClick(page, ...MQ.attack);
    const t = await mark(page);
    await plainClick(page, ...MQ.three);
    checks["afterhud: keypad 3 right after Atacă"] = await typed(page, t);
    await context.close();
  }
  const lat = [];
  // Latency: a typed digit (client-only feedback), then ← to clear it, `runs` times in one fight.
  {
    const { context, page } = await mathquestPage(browser);
    await plainClick(page, ...MQ.node);
    await sleep(800);
    await plainClick(page, ...MQ.attack);
    await sleep(800);
    await page.evaluate(`window.__m.probe = ${JSON.stringify(ANSWER_BOX)}`);
    await sleep(200);
    for (let i = 0; i < RUNS; i++) {
      await hover(page, ...MQ.three);
      await sleep(300);
      const t = await mark(page);
      await plainClick(page, ...MQ.three);
      await sleep(400);
      const r = await latency(page, t, null, 0.01);
      console.log("latency digit", JSON.stringify(r));
      lat.push({ what: "digit", ...r });
      await plainClick(page, ...MQ.back);
      await sleep(300);
    }
    await context.close();
  }
  // Latency: a map node click to the fight (the worker's round trip), `runs` times, one page each.
  for (let i = 0; i < RUNS; i++) {
    const { context, page } = await mathquestPage(browser);
    await page.evaluate("window.__m.probe = { x: 560, y: 360, w: 80, h: 40 }");
    await hover(page, ...MQ.node);
    await sleep(300);
    const t = await mark(page);
    await plainClick(page, ...MQ.node);
    await sleep(600);
    const r = await latency(page, t, "choose-node", 0.1);
    console.log("latency node", JSON.stringify(r));
    lat.push({ what: "node", ...r });
    await context.close();
  }
  return { checks, lat };
}

// ---------------------------------------------------------------------------------------------------------------
// Farm Valley (step 4 of the brief): the home screen is in-canvas @engine/ui, the same dispatcher as the games'
// HUDs. Randomize at (737, 416) writes a fresh seed into the seed box, which is the screen's one DOM <input> (so
// the check reads its value; no latency here: the brief times Citadel and MateQuest). The page connects to the sim
// server behind the client's /sim proxy.
// ---------------------------------------------------------------------------------------------------------------
const FARM = { randomize: [737, 416] };
async function farmPage(browser, touch = false) {
  const { context, page } = await newPage(browser, touch);
  await waitForButton(page, "/^Randomize$/");
  await sleep(1500);
  return { context, page };
}
const seed = (page) => page.evaluate(`document.querySelector("input")?.value ?? null`);
/** Did the gesture roll a new seed? */
async function rolled(page, gesture) {
  const before = await seed(page);
  await gesture(page, ...FARM.randomize);
  await sleep(300);
  return (await seed(page)) !== before;
}
async function farm(browser) {
  const checks = {};
  for (const [name, gesture, touch] of [
    ["jitter", jitterClick, false],
    ["oneframe", oneFrameClick, false],
    ["touch", touchTap, true],
    ["touch hold", touchHold, true],
  ]) {
    const { context, page } = await farmPage(browser, touch);
    checks[`${name}: Randomize`] = await rolled(page, gesture);
    await context.close();
  }
  {
    const { context, page } = await farmPage(browser);
    await plainClick(page, ...FARM.randomize);
    checks["afterhud: Randomize right after Randomize"] = await rolled(page, plainClick);
    await context.close();
  }
  return { checks, lat: [] };
}

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
let result;
try {
  result =
    game === "citadel" ? await citadel(browser) : game === "farm" ? await farm(browser) : await mathquest(browser);
} finally {
  await browser.close();
}
const groups = {};
for (const r of result.lat) (groups[r?.what ?? "click"] ??= []).push(r);
const summary = {
  game,
  url,
  checks: result.checks,
  median: Object.fromEntries(
    Object.entries(groups).map(([k, rs]) => [
      k,
      {
        n: rs.length,
        postMs: median(rs.map((r) => r?.postMs ?? null)),
        snapshotMs: median(rs.map((r) => r?.snapshotMs ?? null)),
        visibleMs: median(rs.map((r) => r?.visibleMs ?? null)),
        visibleFrame: median(rs.map((r) => r?.visibleFrame ?? null)),
        frameMs: median(rs.map((r) => r?.frameMs ?? null)),
      },
    ]),
  ),
  runs: result.lat,
};
writeFileSync(out, JSON.stringify(summary, null, 2) + "\n");
for (const [k, v] of Object.entries(result.checks)) console.log(v ? "PASS" : "FAIL", k);
console.log("median", JSON.stringify(summary.median));
process.exit(Object.values(result.checks).every(Boolean) ? 0 : 1);
