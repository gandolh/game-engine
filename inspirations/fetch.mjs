import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "downloads");
mkdirSync(OUT, { recursive: true });

const SOURCES = [
  { slug: "screaming-brain-iso-town", license: "CC0", url: "https://screamingbrainstudios.itch.io/iso-town-pack",
    study: "coherent town; per-building silhouette + personality props" },
  { slug: "opengameart-cc0-isometric", license: "CC0 (verify per-asset)", url: "https://opengameart.org/content/cc0-isometric",
    study: "breadth of iso building silhouettes; roof/height/footprint variety" },
  { slug: "kenney-isometric", license: "CC0", url: "https://kenney.nl/assets/category:2D?search=isometric",
    study: "clean legible iso volumes; large building vocabulary; committed light" },
];

const TUTORIALS = [
  "https://www.slynyrd.com/blog/2022/11/28/pixelblog-41-isometric-pixel-art",
  "https://www.slynyrd.com/blog/2025/1/23/pixelblog-54-isometric-pixel-art",
  "https://pixelparmesan.com/blog/fundamentals-of-isometric-pixel-art",
  "https://thebookofshaders.com/13/",
];

for (const s of SOURCES) mkdirSync(join(OUT, s.slug), { recursive: true });

writeFileSync(join(OUT, "SOURCES.json"), JSON.stringify({ packs: SOURCES, tutorials: TUTORIALS }, null, 2));

console.log("Reference sources written to inspirations/downloads/SOURCES.json");
console.log("These are CC0 landing pages — open each, download the pack, and extract PNGs into:");
for (const s of SOURCES) console.log(`  inspirations/downloads/${s.slug}/   ←  ${s.url}  [${s.license}]`);
console.log("\nTutorials (study only):");
for (const t of TUTORIALS) console.log(`  ${t}`);
console.log("\nNOTE: downloads/ is git-ignored. Nothing here ships — hand-translate forms to EDG32 recipes.");
