import { bootstrapSim } from "@farm/sim-core/sim-bootstrap";
import { buildSprites, SnapshotSpriteState } from "@farm/sim-core/snapshot-builder";
import { frameToAtlasId } from "@farm/sim-core/render-systems";
import { readFileSync } from "node:fs";
import { makePathfinder } from "../pathfinder";

function compareSprite(
  a: { layer: number; y: number; sortY?: number },
  b: { layer: number; y: number; sortY?: number },
): number {
  if (a.layer !== b.layer) return a.layer - b.layer;
  return (a.sortY ?? a.y) - (b.sortY ?? b.y);
}

const COMPARATOR_SOURCE = "engine/core/src/render/raster2d.ts";
const EXPECTED_BODY = [
  "if (a.layer !== b.layer) return a.layer - b.layer;",
  "return (a.sortY ?? a.y) - (b.sortY ?? b.y);",
];

function assertComparatorMatchesSource(repoRoot: string): void {
  const src = readFileSync(`${repoRoot}/${COMPARATOR_SOURCE}`, "utf8");
  for (const line of EXPECTED_BODY) {
    if (!src.includes(line)) {
      throw new Error(
        `probe-draw-groups: its copy of compareSprite no longer matches ${COMPARATOR_SOURCE}.\n` +
          `Missing: ${line}\n` +
          `If the real comparator changed, this probe's numbers are meaningless until the copy is ` +
          `updated — that change is also the whole subject of sweep-05, so do not just silence this.`,
      );
    }
  }
}

interface Counted {
  sprites: number;
  atlases: number;
  textures: number;
  groups: number;
  sheetGroups: number;
  byLayer: Map<number, { sprites: number; atlases: Set<string>; groups: number }>;
  perAtlas: Map<string, number>;
}

function loadTextureOf(repoRoot: string): (atlasId: string) => string {
  const index = JSON.parse(readFileSync(`${repoRoot}/games/farm/client/public/atlas/index.json`, "utf8")) as {
    placements?: Record<string, { page: string }>;
  };
  const placements = index.placements ?? {};
  return (atlasId) => placements[atlasId]?.page ?? atlasId;
}

function countGroups(
  sprites: { atlasId: string; layer: number; y: number; sortY?: number }[],
  textureOf: (atlasId: string) => string,
): Counted {
  const sorted = [...sprites].sort((a, b) => compareSprite(a, b));

  let groups = 0;
  let sheetGroups = 0;
  let prevSheet: string | null = null;
  let prevTexture: string | null = null;
  let prevLayer: number | null = null;
  const byLayer = new Map<number, { sprites: number; atlases: Set<string>; groups: number }>();
  const perAtlas = new Map<string, number>();

  for (const s of sorted) {
    let bucket = byLayer.get(s.layer);
    if (bucket === undefined) {
      bucket = { sprites: 0, atlases: new Set(), groups: 0 };
      byLayer.set(s.layer, bucket);
    }
    bucket.sprites += 1;
    bucket.atlases.add(s.atlasId);
    perAtlas.set(s.atlasId, (perAtlas.get(s.atlasId) ?? 0) + 1);

    const texture = textureOf(s.atlasId);
    if (texture !== prevTexture) {
      groups += 1;
      bucket.groups += 1;
    } else if (s.layer !== prevLayer) {
      bucket.groups += 1;
    }
    if (s.atlasId !== prevSheet) sheetGroups += 1;
    prevTexture = texture;
    prevSheet = s.atlasId;
    prevLayer = s.layer;
  }

  return {
    sprites: sorted.length,
    atlases: new Set(sorted.map((s) => s.atlasId)).size,
    textures: new Set(sorted.map((s) => textureOf(s.atlasId))).size,
    groups,
    sheetGroups,
    byLayer,
    perAtlas,
  };
}

async function main(): Promise<void> {
  const repoRoot = new URL("../../../..", import.meta.url).pathname;
  assertComparatorMatchesSource(repoRoot);
  const textureOf = loadTextureOf(repoRoot);

  const seed = Number(process.env.SEED ?? 0xc0ffee);
  const ticksPerDay = Number(process.env.TICKS_PER_DAY ?? 1200);
  const days = Number(process.env.DAYS ?? 3);

  const { world, scheduler } = bootstrapSim({
    seed,
    ticksPerDay,
    maxDays: days + 1,
    pathfinder: await makePathfinder(),
  });

  const spriteState = new SnapshotSpriteState();
  const totalTicks = ticksPerDay * days;

  console.log(
    `sweep-05 draw-group probe — seed 0x${seed.toString(16)}, ${days} day(s) @ ${ticksPerDay} ticks/day\n` +
      `counting maximal same-texture runs after sorting by compareSprite (layer, sortY)\n`,
  );

  const samples: Counted[] = [];
  for (let t = 0; t < totalTicks; t += 1) {
    scheduler.tick({ tick: t });
    if (t > 0 && t % ticksPerDay === 0) {
      const day = Math.floor(t / ticksPerDay);
      const sprites = buildSprites(world, t, day, spriteState).map((sp) => ({
        atlasId: frameToAtlasId(sp.frame),
        layer: sp.layer,
        y: sp.y,
        ...(sp.z !== undefined ? { sortY: sp.y - sp.z } : {}),
      }));
      const counted = countGroups(sprites, textureOf);
      samples.push(counted);
      console.log(
        `day ${String(day).padStart(2)} — sprites ${String(counted.sprites).padStart(4)}  ` +
          `atlases ${counted.atlases}  textures ${counted.textures}  groups ${String(counted.groups).padStart(4)}  ` +
          `(per sheet ${counted.sheetGroups})  ` +
          `groups/sprite ${(counted.groups / counted.sprites).toFixed(3)}`,
      );
    }
  }

  const last = samples[samples.length - 1];
  if (last === undefined) {
    console.log("no samples — increase DAYS");
    return;
  }

  console.log(`\n── final sample breakdown (day ${days}) ──`);
  console.log(`sprites in queue : ${last.sprites}`);
  console.log(`distinct atlases : ${last.atlases}`);
  console.log(`distinct textures: ${last.textures}  <- the theoretical floor for groups`);
  console.log(`draw groups      : ${last.groups}  (${last.sheetGroups} if each sheet were its own texture)`);
  console.log(`fragmentation    : ${(last.groups / last.textures).toFixed(1)}x the floor`);
  console.log(`GL calls/frame   : ${last.groups * 29} at 29/group (was ${last.groups * 43} at 43)`);

  console.log(`\nper atlas:`);
  for (const [atlas, n] of [...last.perAtlas.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${atlas.padEnd(12)} ${String(n).padStart(4)} sprites`);
  }

  console.log(`\nper layer (approximate attribution — see comment in source):`);
  for (const [layer, b] of [...last.byLayer.entries()].sort((a, b) => a[0] - b[0])) {
    console.log(
      `  layer ${String(layer).padStart(3)}  sprites ${String(b.sprites).padStart(4)}  ` +
        `atlases ${b.atlases.size}  groups ${String(b.groups).padStart(4)}  ` +
        `[${[...b.atlases].sort().join(", ")}]`,
    );
  }
}

void main();
