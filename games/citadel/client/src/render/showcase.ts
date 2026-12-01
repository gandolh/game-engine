import { CITADEL_PAL as EDG } from "./citadel-palette";
import type { IsoProjection } from "./iso";
import type { BuildingSnapshot, VillagerSnapshot, RaiderSnapshot, TerrainGrid } from "@citadel/sim-core";
import {
  createCitadelRenderer,
  pushScene,
  pushWearOverlay,
  pushLightPool,
  pushFire,
  cloudOptionsFor,
  quadToSprite,
  packTint,
  fitCameraToCanvas,
  ISO_TILE_W,
  ISO_TILE_H,
} from "./citadel-renderer";
import { BUILDING_SPRITE_TYPES } from "./sprites/recipes";
import { computeWash, nightFactorOf, emittersOf, lightPoolQuads } from "./atmosphere";

const SHOWCASE_HEIGHT_TILES: Record<string, number> = {
  keep: 3,
  tower: 3,
  mill: 3,
  garrison: 2,
  chapel: 2,
  "town-hall": 2,
  healer: 2,
  mine: 2,
  watchpost: 2,
};
export function showcaseHeightTiles(type: string): number {
  return SHOWCASE_HEIGHT_TILES[type] ?? 1;
}

const SHOWCASE_FOOTPRINT: Record<string, readonly [number, number]> = {
  farm: [3, 3],
  storehouse: [3, 2],
  tradingpost: [3, 2],
  garrison: [3, 2],
  keep: [3, 3],
  "town-hall": [3, 3],
  well: [1, 1],
};
function showcaseFootprint(type: string): readonly [number, number] {
  return SHOWCASE_FOOTPRINT[type] ?? [2, 2];
}

export function showcaseBuildingTypes(): string[] {
  return [...BUILDING_SPRITE_TYPES].sort();
}

export interface Aabb {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ShowcaseItem {
  readonly building: BuildingSnapshot;
  readonly label: string;
  readonly aabb: Aabb;
}

export interface ShowcaseLayout {
  readonly items: readonly ShowcaseItem[];
  readonly pitchTiles: number;
  readonly cols: number;
}

function makeBuilding(type: string, x: number, y: number, w: number, h: number, burning = false): BuildingSnapshot {
  return {
    type,
    x,
    y,
    w,
    h,
    connected: true,
    outputBuffer: 0,
    workerCount: 1,
    occupancy: 1,
    ownerId: 0,
    onFire: burning,
    burning,
    level: 1,
    lacksFaith: false,
    lacksSafety: false,
    lacksGoods: false,
    mood: 80,
    wellServed: false,
  };
}

export function showcaseLayout(iso: IsoProjection, burning = false): ShowcaseLayout {
  const types = showcaseBuildingTypes();
  const cols = Math.ceil(Math.sqrt(types.length));

  const build = (pitchTiles: number): ShowcaseItem[] => {
    const items: ShowcaseItem[] = [];
    types.forEach((type, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const tx = 8 + col * pitchTiles;
      const ty = 8 + row * pitchTiles;
      const [w, h] = showcaseFootprint(type);
      const b = makeBuilding(type, tx, ty, w, h, burning);
      const box = iso.isoFootprintBox(tx, ty, w, h, showcaseHeightTiles(type));
      items.push({
        building: b,
        label: type,
        aabb: { x: box.x, y: box.y, width: box.width, height: box.height },
      });
    });
    return items;
  };

  let pitchTiles = 4;
  let items = build(pitchTiles);
  while (pitchTiles < 40 && firstOverlapIn(items) !== null) {
    pitchTiles++;
    items = build(pitchTiles);
  }

  return { items, pitchTiles, cols };
}

function firstOverlapIn(items: readonly ShowcaseItem[]): [ShowcaseItem, ShowcaseItem] | null {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (aabbsOverlap(items[i]!.aabb, items[j]!.aabb)) return [items[i]!, items[j]!];
    }
  }
  return null;
}

function padBounds(iso: IsoProjection, b: Aabb, villagers: readonly VillagerSnapshot[]): Aabb {
  let minX = b.x;
  const minY = b.y;
  let maxX = b.x + b.width,
    maxY = b.y + b.height;
  for (const v of villagers) {
    const p = iso.tileCenterToIso(v.x, v.y);
    minX = Math.min(minX, p.x - ISO_TILE_W);
    maxX = Math.max(maxX, p.x + ISO_TILE_W);
    maxY = Math.max(maxY, p.y + ISO_TILE_H * 2);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function showcaseBounds(layout: ShowcaseLayout): Aabb {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const it of layout.items) {
    minX = Math.min(minX, it.aabb.x);
    minY = Math.min(minY, it.aabb.y);
    maxX = Math.max(maxX, it.aabb.x + it.aabb.width);
    maxY = Math.max(maxY, it.aabb.y + it.aabb.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function aabbsOverlap(a: Aabb, b: Aabb): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export function firstOverlap(layout: ShowcaseLayout): [ShowcaseItem, ShowcaseItem] | null {
  const items = layout.items;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (aabbsOverlap(items[i]!.aabb, items[j]!.aabb)) return [items[i]!, items[j]!];
    }
  }
  return null;
}

export interface ShowcaseToggles {
  burning: boolean;
  isometry: boolean;
  dayFraction: number;
}

export const DEFAULT_SHOWCASE_TOGGLES: ShowcaseToggles = { burning: false, isometry: false, dayFraction: 0.5 };

const LAYER_ISO_OVERLAY = 2;

const SHOWCASE_JOBS: readonly string[] = [
  "farmer",
  "woodcutter",
  "sawyer",
  "smith",
  "priest",
  "healer",
  "watchman",
  "soldier",
  "trader",
  "miller",
  "quarryman",
  "miner",
  "idle",
];

export function showcaseVillagers(rowTy: number, startTx = 10): VillagerSnapshot[] {
  const perRow = 8;
  return SHOWCASE_JOBS.map((job, i) => ({
    id: i + 1,
    x: startTx + (i % perRow) * 2,
    y: rowTy + Math.floor(i / perRow) * 2,
    fsm: "idle",
    carryGood: null,
    job,
    mood: 70,
  }));
}

export async function runShowcase(
  canvas: HTMLCanvasElement,
  terrain: TerrainGrid,
): Promise<{ toggles: ShowcaseToggles; stop: () => void }> {
  const { renderer, camera, iso } = await createCitadelRenderer(canvas, terrain);
  const toggles: ShowcaseToggles = { ...DEFAULT_SHOWCASE_TOGGLES };

  for (const id of ["hud", "ui-overlay", "topbar", "bottombar"]) {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  }

  const noRaiders: readonly RaiderSnapshot[] = [];
  const baseLayout = showcaseLayout(iso);
  const maxTy = Math.max(...baseLayout.items.map((it) => it.building.y + it.building.h));
  const villagers = showcaseVillagers(maxTy + 3);

  const bounds = padBounds(iso, showcaseBounds(baseLayout), villagers);
  const MARGIN = 1.15;

  let raf = 0;
  let stopped = false;
  const frame = (): void => {
    if (stopped) return;
    const nowMs = performance.now();
    const layout = showcaseLayout(iso, toggles.burning);
    const buildings = layout.items.map((it) => it.building);

    const dayFraction = toggles.dayFraction;
    const nightFactor = nightFactorOf(dayFraction);

    renderer.beginFrame();
    camera.centerX = bounds.x + bounds.width / 2;
    camera.centerY = bounds.y + bounds.height / 2;
    camera.setZoom(1);
    fitCameraToCanvas(camera, canvas.width, canvas.height, iso);
    const zoomForW = camera.worldUnitsX / (bounds.width * MARGIN);
    const zoomForH = camera.worldUnitsY / (bounds.height * MARGIN);
    camera.setZoom(Math.min(zoomForW, zoomForH));
    fitCameraToCanvas(camera, canvas.width, canvas.height, iso);

    if (toggles.isometry) {
      for (const it of layout.items) {
        const b = it.building;
        const d = iso.isoFootprintDiamondBox(b.x, b.y, b.w, b.h, 0);
        renderer.push(
          quadToSprite(
            {
              x: d.x,
              y: d.y,
              width: d.width,
              height: d.height,
              tintRgba: packTint(EDG.slate, 0x66),
              frame: "fx/diamond",
            },
            LAYER_ISO_OVERLAY,
          ),
        );
        const box = iso.isoFootprintBox(b.x, b.y, b.w, b.h, showcaseHeightTiles(b.type));
        renderer.push(
          quadToSprite(
            { x: box.x + box.width / 2, y: box.y, width: 1, height: box.height, tintRgba: packTint(EDG.yellow, 0x99) },
            LAYER_ISO_OVERLAY,
          ),
        );
      }
    }

    pushScene(renderer, iso, { buildings, villagers, raiders: noRaiders }, undefined, nowMs, nightFactor);

    if (toggles.burning) {
      pushWearOverlay(renderer, buildings, 4000);
      pushFire(renderer, iso, buildings, nowMs, nightFactor);
    }
    pushLightPool(renderer, iso, lightPoolQuads(emittersOf(buildings), nightFactor));

    const wash = computeWash("summer", dayFraction);
    renderer.setCloudOptions(cloudOptionsFor("summer", 1, dayFraction, nowMs / 1000));
    renderer.endFrame(wash, undefined, undefined);

    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    toggles,
    stop: () => {
      stopped = true;
      cancelAnimationFrame(raf);
    },
  };
}
