import { createRng, type Rng } from "@engine/core";
import { WORLD_WIDTH, WORLD_HEIGHT } from "./world-dims";
import { forcedCoreTiles } from "./region-setup/anchors";
import { placeIslands, type RegionSpec } from "./island-placement";
import { buildBridgeGraph } from "./bridge-graph";
import { buildInventory, type InventoryRow } from "./region-inventory";

export type FixedRegionId =
  | "village"
  | "farm-cora"
  | "farm-atticus"
  | "farm-hannah"
  | "farm-otto"
  | "farm-pip"
  | "blacksmith"
  | "carpentry"
  | "forest-north"
  | "quarry-north"
  | "forest-south"
  | "quarry-south"
  | "mill"
  | "well-north"
  | "well-south"
  | "mushroom-grove"
  | "ice-pond"
  | "fishing-isle"
  | "fishing-isle-2"
  | "harbor"
  | "shrine"
  | "heritage-stones"
  | "heritage-ruin"
  | "heritage-statue"
  | "waterfall"
  | "camp"
  | "weather-station"
  | "volcano"
  | "casino"
  | "big-tree"
  | "ring";

export type ExtraFarmRegionId = `farm-${number}`;

export type RanchRegionId = `ranch-${number}`;

export type RegionId = FixedRegionId | ExtraFarmRegionId | RanchRegionId;

export type RegionKind = "village" | "farm" | "landmark" | "ranch";

export type RegionTheme =
  | "ranch"
  | "casino"
  | "shrine"
  | "heritage"
  | "forest"
  | "quarry"
  | "big-tree"
  | "ring"
  | "camp"
  | "pond"
  | "volcano"
  | "boxing";

export interface RegionDef {
  id: RegionId;
  kind: RegionKind;
  ownerId?: number | undefined;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  center: { x: number; y: number };

  theme?: RegionTheme;
  mask?: Uint8Array;
}

export { WORLD_WIDTH, WORLD_HEIGHT };

export const WORLD_GEN_SEED = 0x5eed_face;

export { EXTRA_FARM_COUNT } from "./region-inventory";

export const FISHING_ISLE_IDS: readonly RegionId[] = ["fishing-isle", "fishing-isle-2"];

export const HARBOR_REGION_ID: RegionId = "harbor";
export const SHRINE_REGION_ID: RegionId = "shrine";
export const HERITAGE_REGION_IDS: readonly RegionId[] = ["heritage-stones", "heritage-ruin", "heritage-statue"];
export const WATERFALL_REGION_ID: RegionId = "waterfall";

export const CAMP_REGION_ID: RegionId = "camp";

export const WEATHER_STATION_REGION_ID: RegionId = "weather-station";

export const VOLCANO_REGION_ID: RegionId = "volcano";
export const CASINO_REGION_ID: RegionId = "casino";

export const RING_REGION_ID: RegionId = "ring";

export function isFishingIsle(region: RegionId | null): boolean {
  return region === "fishing-isle" || region === "fishing-isle-2";
}

interface RoadDef {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function scaleAroundNearestIslandIn(
  t: { x: number; y: number },
  _regions: readonly RegionDef[],
): { x: number; y: number } {
  let bestDispX = 0;
  let bestDispY = 0;
  let bestD = Infinity;
  for (const d of ISLAND_DISPLACEMENT.values()) {
    const dd = (d.authored.x - t.x) ** 2 + (d.authored.y - t.y) ** 2;
    if (dd < bestD) {
      bestD = dd;
      bestDispX = d.dispX;
      bestDispY = d.dispY;
    }
  }
  return { x: Math.round(t.x + bestDispX), y: Math.round(t.y + bestDispY) };
}

export interface GeneratedWorld {
  regions: readonly RegionDef[];
  roads: readonly RoadDef[];
  ranchForFarm: Map<RegionId, RegionId>;
  campfireTile: { x: number; y: number };
  waterfallTile: { x: number; y: number };
  volcanoCraterTile: { x: number; y: number };
  casinoNeonTile: { x: number; y: number };
  weatherStationTile: { x: number; y: number };
  harborDockTile: { x: number; y: number };
  harborBoardTile: { x: number; y: number };
  auctionPodiumTile: { x: number; y: number };
  noticeBoardTile: { x: number; y: number };
  townSquare: { minX: number; minY: number; maxX: number; maxY: number };
  fallbackCount: number;
  displacement: ReadonlyMap<RegionId, { authored: { x: number; y: number }; dispX: number; dispY: number }>;
}

const BRIDGE_LOOP_DELTA = 0.18;

const PLACE_SALT_BUDGET = 40;

export function generateWorld(seed: number): GeneratedWorld {
  const inventory = buildInventory();
  const specs = inventory.map((r) => r.spec);

  let lastErr: unknown = null;
  for (let salt = 0; salt < PLACE_SALT_BUDGET; salt++) {
    const saltSeed = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
    try {
      return buildWorldFromPlacement(saltSeed, inventory, specs);
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(
    `generateWorld: no connectable layout in ${PLACE_SALT_BUDGET} salts (seed ${seed}). ` +
      `Last: ${(lastErr as Error)?.message ?? lastErr}`,
  );
}

function assertAllRegionsReachable(regions: readonly RegionDef[], roads: readonly RoadDef[]): void {
  const walk = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);
  for (const reg of regions) {
    forEachLandTile(reg, (x, y) => {
      walk[y * WORLD_WIDTH + x] = 1;
    });
  }
  for (const road of roads) {
    for (let y = road.minY; y <= road.maxY; y++) {
      for (let x = road.minX; x <= road.maxX; x++) {
        if (x >= 0 && y >= 0 && x < WORLD_WIDTH && y < WORLD_HEIGHT) walk[y * WORLD_WIDTH + x] = 1;
      }
    }
  }

  const village = regions.find((r) => r.id === "village");
  if (!village) throw new Error("assertAllRegionsReachable: no village");
  const start = village.center;
  const seen = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);
  const queue: number[] = [];
  let head = 0;
  const sk = start.y * WORLD_WIDTH + start.x;
  if (walk[sk] !== 1) throw new Error("assertAllRegionsReachable: village center not walkable");
  seen[sk] = 1;
  queue.push(sk);
  while (head < queue.length) {
    const k = queue[head++]!;
    const x = k % WORLD_WIDTH;
    const nbrs = [k - 1, k + 1, k - WORLD_WIDTH, k + WORLD_WIDTH];
    if (x === 0) nbrs[0] = -1;
    if (x === WORLD_WIDTH - 1) nbrs[1] = -1;
    for (const nk of nbrs) {
      if (nk < 0 || nk >= walk.length) continue;
      if (walk[nk] === 1 && seen[nk] === 0) {
        seen[nk] = 1;
        queue.push(nk);
      }
    }
  }

  for (const reg of regions) {
    const c = reg.center;
    if (seen[c.y * WORLD_WIDTH + c.x] !== 1) {
      throw new Error(`assertAllRegionsReachable: region '${reg.id}' center (${c.x},${c.y}) unreachable from village`);
    }
  }
}

type DisplacementMap = ReadonlyMap<RegionId, { authored: { x: number; y: number }; dispX: number; dispY: number }>;
let ISLAND_DISPLACEMENT: DisplacementMap = new Map();

function carveCorners(
  mask: Uint8Array,
  minX: number,
  minY: number,
  w: number,
  h: number,
  coreSet: ReadonlySet<string>,
  rng: Rng,
): void {
  const maxDepth = Math.max(1, Math.min(3, Math.floor(Math.min(w, h) / 6)));
  const corners: Array<[number, number]> = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ];
  for (const [cxLocal, cyLocal] of corners) {
    const depth = rng.int(0, maxDepth + 1);
    if (depth === 0) continue;
    const sx = cxLocal === 0 ? 1 : -1;
    const sy = cyLocal === 0 ? 1 : -1;
    for (let dy = 0; dy < depth; dy++) {
      for (let dx = 0; dx < depth - dy; dx++) {
        const lx = cxLocal + sx * dx;
        const ly = cyLocal + sy * dy;
        if (lx < 0 || lx >= w || ly < 0 || ly >= h) continue;
        const wx = minX + lx;
        const wy = minY + ly;
        if (coreSet.has(`${wx},${wy}`)) continue;
        mask[ly * w + lx] = 0;
      }
    }
  }
}

function buildWorldFromPlacement(
  seed: number,
  inventory: readonly InventoryRow[],
  specs: readonly RegionSpec[],
): GeneratedWorld {
  const placement = placeIslands(seed, specs);
  if (placement.coverage < 0.5) {
    throw new Error(`buildWorldFromPlacement: coverage ${(placement.coverage * 100).toFixed(1)}% below band`);
  }
  const islandById = new Map<RegionId, (typeof placement.islands)[number]>(placement.islands.map((i) => [i.id, i]));

  const displacement = new Map<RegionId, { authored: { x: number; y: number }; dispX: number; dispY: number }>();
  for (const row of inventory) {
    const isl = islandById.get(row.id);
    if (!isl) throw new Error(`buildWorldFromPlacement: region '${row.id}' was not placed`);
    displacement.set(row.id, {
      authored: row.authoredCenter,
      dispX: isl.center.x - row.authoredCenter.x,
      dispY: isl.center.y - row.authoredCenter.y,
    });
  }

  const themeById = new Map<RegionId, RegionTheme | undefined>(inventory.map((r) => [r.id, r.theme]));
  const allThemedUnmasked: RegionDef[] = placement.islands.map((isl) => {
    const theme = themeById.get(isl.id);
    const base: RegionDef = { id: isl.id, kind: isl.kind, bounds: isl.bounds, center: isl.center };
    return theme ? { ...base, theme } : base;
  });

  const farmIds = allThemedUnmasked.filter((r) => r.kind === "farm").map((r) => r.id);
  const ranchForFarmMap = new Map<RegionId, RegionId>(farmIds.map((id, k) => [id, `ranch-${k}` as RegionId]));

  const bridge = buildBridgeGraph(placement.islands, createRng(seed).fork("bridges"), BRIDGE_LOOP_DELTA);
  if (bridge === null) {
    throw new Error("buildWorldFromPlacement: islands not connectable with straight overlap bridges");
  }
  const roads: readonly RoadDef[] = bridge.roads.map((r) => ({ ...r }));

  const maskRng = createRng(seed).fork("region-masks");

  const adjacencyBlockedArr = new Uint8Array(WORLD_HEIGHT * WORLD_WIDTH);
  const blockLandTile = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < WORLD_WIDTH && ny >= 0 && ny < WORLD_HEIGHT) {
          adjacencyBlockedArr[ny * WORLD_WIDTH + nx] = 1;
        }
      }
    }
  };

  const fallbackCount = 0;

  const regions: RegionDef[] = [];
  for (const themed of allThemedUnmasked) {
    const { minX, minY, maxX, maxY } = themed.bounds;
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;

    const core: { x: number; y: number }[] = forcedCoreTiles(themed);

    const attachTiles: { x: number; y: number }[] = [];
    for (const road of roads) {
      if (road.maxX < minX - 1 || road.minX > maxX + 1 || road.maxY < minY - 1 || road.minY > maxY + 1) continue;
      for (let ry = road.minY; ry <= road.maxY; ry++) {
        for (let rx = road.minX; rx <= road.maxX; rx++) {
          const adjX = rx >= minX - 1 && rx <= maxX + 1;
          const adjY = ry >= minY - 1 && ry <= maxY + 1;
          if (adjX && adjY) {
            const cx = Math.max(minX, Math.min(maxX, rx));
            const cy = Math.max(minY, Math.min(maxY, ry));
            core.push({ x: cx, y: cy });
            attachTiles.push({ x: cx, y: cy });
          }
        }
      }
    }

    const cx0 = themed.center.x;
    const cy0 = themed.center.y;
    for (const a of attachTiles) {
      const stepX = a.x < cx0 ? 1 : -1;
      for (let x = a.x; x !== cx0; x += stepX) core.push({ x, y: a.y });
      const stepY = a.y < cy0 ? 1 : -1;
      for (let y = a.y; y !== cy0; y += stepY) core.push({ x: cx0, y });
      core.push({ x: cx0, y: cy0 });
    }

    const mask = new Uint8Array(w * h).fill(1);
    const coreSet = new Set(core.map((t) => `${t.x},${t.y}`));
    const carveRng = maskRng.fork("carve:" + themed.id);
    carveCorners(mask, minX, minY, w, h, coreSet, carveRng);

    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if (mask[(ty - minY) * w + (tx - minX)] === 1) {
          blockLandTile(tx, ty);
        }
      }
    }

    regions.push({ ...themed, mask });
  }

  assertAllRegionsReachable(regions, roads);

  const regionById = (id: RegionId): RegionDef => {
    const r = regions.find((reg) => reg.id === id);
    if (!r) throw new Error(`generateWorld: missing region '${id}' for tile-const snap`);
    return r;
  };
  const snapNear = (id: RegionId, dx: number, dy: number): { x: number; y: number } => {
    const r = regionById(id);
    return nearestLandTile(r, { x: r.center.x + dx, y: r.center.y + dy });
  };

  const village = regionById("village");
  const townSquare = {
    minX: village.center.x - 2,
    minY: village.center.y - 1,
    maxX: village.center.x + 1,
    maxY: village.center.y + 2,
  };

  return {
    regions,
    roads,
    ranchForFarm: ranchForFarmMap,
    campfireTile: snapNear("camp", 1, 0),
    waterfallTile: snapNear("waterfall", 0, 0),
    volcanoCraterTile: snapNear("volcano", 0, -1),
    casinoNeonTile: snapNear("casino", 0, 0),
    weatherStationTile: snapNear("weather-station", 0, 0),
    harborDockTile: snapNear("harbor", 0, -1),
    harborBoardTile: snapNear("harbor", 1, 1),
    auctionPodiumTile: snapNear("village", 0, 0),
    noticeBoardTile: snapNear("village", -1, 0),
    townSquare,
    fallbackCount,
    displacement,
  };
}

let ACTIVE_WORLD: GeneratedWorld | null = null;

export let REGIONS: readonly RegionDef[] = [];
export let ROADS: readonly RoadDef[] = [];
export let WORLD_FALLBACK_COUNT = 0;
export let CAMPFIRE_TILE = { x: 0, y: 0 };
export let WATERFALL_TILE = { x: 0, y: 0 };
export let VOLCANO_CRATER_TILE = { x: 0, y: 0 };
export let CASINO_NEON_TILE = { x: 0, y: 0 };
export let WEATHER_STATION_TILE = { x: 0, y: 0 };
export let HARBOR_DOCK_TILE = { x: 0, y: 0 };
export let HARBOR_BOARD_TILE = { x: 0, y: 0 };
export let AUCTION_PODIUM_TILE = { x: 0, y: 0 };
export let NOTICE_BOARD_TILE = { x: 0, y: 0 };
export let TOWN_SQUARE = { minX: 0, minY: 0, maxX: 0, maxY: 0 };

export function setActiveWorld(world: GeneratedWorld): void {
  ACTIVE_WORLD = world;
  REGIONS = world.regions;
  ROADS = world.roads;
  WORLD_FALLBACK_COUNT = world.fallbackCount;
  CAMPFIRE_TILE = world.campfireTile;
  WATERFALL_TILE = world.waterfallTile;
  VOLCANO_CRATER_TILE = world.volcanoCraterTile;
  CASINO_NEON_TILE = world.casinoNeonTile;
  WEATHER_STATION_TILE = world.weatherStationTile;
  HARBOR_DOCK_TILE = world.harborDockTile;
  HARBOR_BOARD_TILE = world.harborBoardTile;
  AUCTION_PODIUM_TILE = world.auctionPodiumTile;
  NOTICE_BOARD_TILE = world.noticeBoardTile;
  TOWN_SQUARE = world.townSquare;
  ISLAND_DISPLACEMENT = world.displacement;
  for (const cb of WORLD_SWAP_LISTENERS) cb();
}

const WORLD_SWAP_LISTENERS: Array<() => void> = [];
export function onWorldSwap(cb: () => void): void {
  WORLD_SWAP_LISTENERS.push(cb);
}

function activeWorld(): GeneratedWorld {
  if (ACTIVE_WORLD === null) setActiveWorld(generateWorld(WORLD_GEN_SEED));
  return ACTIVE_WORLD!;
}

export function ranchForFarm(farmId: RegionId): RegionId | undefined {
  return activeWorld().ranchForFarm.get(farmId);
}

export function scaleAroundNearestIsland(t: { x: number; y: number }): { x: number; y: number } {
  return scaleAroundNearestIslandIn(t, activeWorld().regions);
}

activeWorld();

function inBounds(x: number, y: number, bounds: { minX: number; minY: number; maxX: number; maxY: number }): boolean {
  return x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY;
}

export function regionMaskAt(region: RegionDef, x: number, y: number): boolean {
  if (!inBounds(x, y, region.bounds)) return false;
  if (region.mask === undefined) return true;
  const { minX, minY, maxX } = region.bounds;
  const w = maxX - minX + 1;
  return region.mask[(y - minY) * w + (x - minX)] === 1;
}

export function forEachLandTile(region: RegionDef, fn: (x: number, y: number) => void): void {
  const { minX, minY, maxX, maxY } = region.bounds;
  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      if (regionMaskAt(region, tx, ty)) fn(tx, ty);
    }
  }
}

export function nearestLandTile(region: RegionDef, target: { x: number; y: number }): { x: number; y: number } {
  if (regionMaskAt(region, target.x, target.y)) return { x: target.x, y: target.y };

  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  forEachLandTile(region, (tx, ty) => {
    const d = (tx - target.x) ** 2 + (ty - target.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = { x: tx, y: ty };
    }
  });

  if (best === null) {
    throw new Error(`nearestLandTile: region '${region.id}' has zero land tiles`);
  }
  return best;
}

export function regionAt(x: number, y: number): RegionId | null {
  for (const region of REGIONS) {
    if (regionMaskAt(region, x, y)) return region.id;
  }
  return null;
}

export function isWalkable(x: number, y: number): boolean {
  if (regionAt(x, y) !== null) return true;
  for (const road of ROADS) {
    if (inBounds(x, y, road)) return true;
  }
  return false;
}

export function snapPropToLand(p: { x: number; y: number }): { x: number; y: number } {
  if (isWalkable(p.x, p.y) && regionAt(p.x, p.y) !== null) return { x: p.x, y: p.y };
  let bestRegion: RegionDef | null = null;
  let bestD = Infinity;
  for (const region of REGIONS) {
    const d = (region.center.x - p.x) ** 2 + (region.center.y - p.y) ** 2;
    if (d < bestD) {
      bestD = d;
      bestRegion = region;
    }
  }
  if (bestRegion === null) return { x: p.x, y: p.y };
  return nearestLandTile(bestRegion, p);
}

export function getRegion(id: RegionId): RegionDef {
  const region = REGIONS.find((r) => r.id === id);
  if (!region) throw new Error(`getRegion: unknown region id '${id}'`);
  return region;
}

export function nearestResourceZone(farmCenter: { x: number; y: number }, kind: "tree" | "stone"): RegionId {
  const candidates: RegionId[] = kind === "tree" ? ["forest-north", "forest-south"] : ["quarry-north", "quarry-south"];
  let best: RegionId = candidates[0]!;
  let bestDist = Infinity;
  for (const id of candidates) {
    const c = getRegion(id).center;
    const dx = c.x - farmCenter.x;
    const dy = c.y - farmCenter.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

export type { RoadDef };
