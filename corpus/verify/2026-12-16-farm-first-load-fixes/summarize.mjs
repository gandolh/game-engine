// usage: node summarize.mjs <cold-load.json> [...more]
// One line per timed run: the long task before the home screen, the static-layer handler, the long task of the first
// game frame (the second long task after Start), the longest task after the first baked frame, and Chromium's RSS.
import { readFileSync } from "node:fs";

for (const file of process.argv.slice(2)) {
  const s = JSON.parse(readFileSync(file, "utf8"));
  console.log(`${file} (throttle ${s.throttle})`);
  for (const r of s.runs.filter((x) => x.run !== "warm-up")) {
    const before = Math.max(0, ...r.boot.longTasksBeforeStart.map((t) => t.ms));
    const after = r.start.longTasksAfterStart;
    const firstFrame = after[1]?.ms ?? null;
    const baked = r.start.firstBakedFrameMs;
    const late = Math.max(0, ...after.filter((t) => baked !== null && t.atMs > baked).map((t) => t.ms));
    const rss = r.memory.chromiumRssMb;
    console.log(
      `  run ${r.run}: home ${r.boot.homeReadyMs} ms, task before home ${before}, handler ${r.start.staticHandlerMs}, ` +
        `first game frame ${firstFrame}, longest after first baked frame ${late}, RSS home/peak/playing ` +
        `${rss.home}/${rss.peak}/${rss.playing} MB`,
    );
  }
}
