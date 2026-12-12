# Farm's static-layer bake takes over 200 ms

status: promoted
created: 2026-11-30
context: [brief 34](../briefs/done/34-farms-ground-arrives-as-a-tile-grid.md) asked for this todo if the bake alone
still took over 200 ms once the static layer travelled as a tile grid. It does.

**Promoted on 2026-12-12 to [brief 61](../briefs/todo/61-farms-ground-drawn-as-tile-chunks-if-the-laptop-agrees.md).**

## The number

On the local production build in headless Chromium (a cloud container, SwiftShader), seed 0xc0ffee, the client's
handler for the `static-layer` message takes 695 ms (median of three runs, 605-748), and a CPU profile puts 87-93% of
it in `renderer.bakeStaticLayer`: about **630 ms** for the bake alone. The parse is under 1 ms and the decode 5-20 ms,
so the message is no longer the cost. Before brief 34 the same bake sat behind a 4.8 MB message; it is now most of the
1.8 s from Start to the first baked frame at "Fast 4G". Numbers and method:
[the verify folder](../verify/2026-11-30-farm-static-layer-grid/README.md).

The bake is a CPU pass: 39,843 `drawImage` calls into a 3840×3840 canvas plus the three decorators, then the upload.
The 2026-11-24 spike measured it at 520-767 ms CPU, also in headless Chromium
([tile-chunk spike](../verify/2026-11-24-tile-chunk-spike/README.md), "Ground build CPU").

## What is not known

- The time on a real device. The laptop's reading ([real-gpu-readings.md](../wiki/real-gpu-readings.md)) timed the
  bench scene's frames, not the boot bake, and the phone is estimated, not measured. A reading of the bake on the
  laptop decides whether this is worth a brief.

## Ways out, none chosen

- Bake in a worker (an `OffscreenCanvas` in a Web Worker), which brief 34 left out.
- Draw the ground as tile chunks instead of a baked image: the spike's path behind `?tilechunks`, whose decor and
  chunk build took 143-264 ms CPU in the spike's profile; adopting it waits on the owner's laptop reading (brief 21).
- Generate the world on the client from the seed, which brief 34 also left out (it duplicates the sim's world
  generation on the main thread).
