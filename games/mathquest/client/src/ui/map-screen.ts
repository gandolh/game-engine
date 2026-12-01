import { hillshadeFrom } from "@engine/core/render";
import { drawText, measureText, type UISurface } from "@engine/ui";
import { overallMasteryTier } from "@mathquest/sim-core";
import type { Locale, MapNode, NodeType, RunMap, RunView } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import type { Strings } from "../strings";

const COLUMN_SPACING = 260;
const MARGIN_X = 130;
const CHROME_TOP = 56;
const LEGEND_H = 28;
const CULL_PAD = 96;

const NODE_W = 50;
const NODE_H = 38;
const BOSS_W = 66;
const BOSS_H = 50;
const NODE_BORDER = 3;
const COL_WAVE = 34;

const SEAM = 46;
const HEIGHT_FREQ = 0.09;
const WARP_STRENGTH = 1.1;
const MOIST_FREQ = 0.05;
const MOIST_WEIGHT = 0.22;
const BOUNDARY_WAVE = 34;
const SLOPE_GAIN = 1.2;
const HEIGHT_GAIN = 0.55;
const GTILE = 24;
const BAND_T = 0.13;
const SPECK_RANGE = 0.3;
const SHADOW_OFF = 3;

const PROP_CELL = 96;
const PROP_DENSITY = 0.5;

const ROAD_CORE = 9;
const ROAD_STEP = 3;

const HP_BAR_X = 250;
const HP_BAR_Y = 26;
const HP_BAR_W = 190;
const HP_BAR_H = 12;

const NODE_TYPE_COLOR: Record<NodeType, string> = {
  combat: MATE_PAL.skyBlue,
  elite: MATE_PAL.crimson,
  rest: MATE_PAL.green,
  boss: MATE_PAL.red,
};
const NODE_GLYPH: Record<NodeType, string> = { combat: "†", elite: "★", rest: "♥", boss: "♠" };
const LEGEND_ORDER: readonly NodeType[] = ["combat", "elite", "rest", "boss"];

const FLOWER_COLORS: readonly string[] = [
  MATE_PAL.gold,
  MATE_PAL.red,
  MATE_PAL.mauve,
  MATE_PAL.white,
  MATE_PAL.salmon,
  MATE_PAL.skyBlue,
];

type ZoneKind = "forest" | "village" | "mountains" | "lair";
interface ZoneTheme {
  readonly kind: ZoneKind;
  readonly gBase: string;
  readonly gDark: string;
  readonly gLight: string;
  readonly fleck: string;
}
const ZONE_THEMES: readonly ZoneTheme[] = [
  { kind: "forest", gBase: MATE_PAL.greenMid, gDark: MATE_PAL.greenDark, gLight: MATE_PAL.green, fleck: MATE_PAL.teal },
  { kind: "village", gBase: MATE_PAL.green, gDark: MATE_PAL.greenMid, gLight: MATE_PAL.green, fleck: MATE_PAL.clay },
  { kind: "mountains", gBase: MATE_PAL.slate, gDark: MATE_PAL.navy, gLight: MATE_PAL.steel, fleck: MATE_PAL.white },
  { kind: "lair", gBase: MATE_PAL.bark, gDark: MATE_PAL.black, gLight: MATE_PAL.plum, fleck: MATE_PAL.red },
];

interface NodeRect {
  readonly cx: number;
  readonly cy: number;
  readonly w: number;
  readonly h: number;
}
interface ZoneBand {
  readonly index: number;
  readonly startX: number;
  readonly endX: number;
}
interface MapLayout {
  readonly nodes: ReadonlyMap<number, NodeRect>;
  readonly zones: readonly ZoneBand[];
  readonly worldW: number;
  readonly worldH: number;
  readonly playTop: number;
  readonly playBottom: number;
  readonly anchor: { readonly cx: number; readonly cy: number };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
function rand01(a: number, b: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h >>> 0) / 4294967296;
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const tl = rand01(xi + seed * 101, yi + seed * 131);
  const tr = rand01(xi + 1 + seed * 101, yi + seed * 131);
  const bl = rand01(xi + seed * 101, yi + 1 + seed * 131);
  const br = rand01(xi + 1 + seed * 101, yi + 1 + seed * 131);
  const u = smooth(xf);
  const v = smooth(yf);
  return lerp(lerp(tl, tr, u), lerp(bl, br, u), v);
}
function fbm(x: number, y: number, seed: number): number {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < 3; o++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + o * 1013);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}
function heightAt(tx: number, ty: number, seed: number): number {
  const nx = tx * HEIGHT_FREQ;
  const ny = ty * HEIGHT_FREQ;
  const qx = fbm(nx + 5.2, ny + 1.3, seed + 17) - 0.5;
  const qy = fbm(nx + 8.3, ny + 2.8, seed + 31) - 0.5;
  return fbm(nx + WARP_STRENGTH * qx, ny + WARP_STRENGTH * qy, seed);
}
function moistureAt(tx: number, ty: number, seed: number): number {
  return fbm(tx * MOIST_FREQ + 40.5, ty * MOIST_FREQ + 17.2, seed + 101);
}
function terrainShade(tx: number, ty: number, seed: number): number {
  return hillshadeFrom((x, y) => heightAt(x, y, seed), tx, ty, { slope: SLOPE_GAIN, height: HEIGHT_GAIN });
}

function computeMapLayout(map: RunMap, viewW: number, viewH: number): MapLayout {
  const rowNumbers = [...new Set(map.nodes.map((n) => n.row))].sort((a, b) => a - b);
  const colCount = rowNumbers.length;
  const colIndexOf = new Map(rowNumbers.map((r, i) => [r, i]));
  const bossRow = map.nodes.find((n) => n.id === map.bossId)?.row ?? rowNumbers[colCount - 1] ?? 0;

  const rowSizeOf = new Map<number, number>();
  for (const n of map.nodes) rowSizeOf.set(n.row, (rowSizeOf.get(n.row) ?? 0) + 1);

  const columnX = (i: number): number => MARGIN_X + i * COLUMN_SPACING;
  const worldW = Math.max(viewW, MARGIN_X * 2 + (colCount - 1) * COLUMN_SPACING);
  const worldH = viewH;
  const playTop = CHROME_TOP + 42;
  const playBottom = worldH - LEGEND_H - 22;

  const nodes = new Map<number, NodeRect>();
  for (const n of map.nodes) {
    const i = colIndexOf.get(n.row)!;
    const size = rowSizeOf.get(n.row)!;
    const isBoss = n.id === map.bossId;
    const cx = columnX(i);
    const t = size <= 1 ? 0.5 : (n.col + 0.5) / size;
    const cy = playTop + 30 + t * (playBottom - playTop - 60) + Math.sin(i * 0.9) * COL_WAVE;
    nodes.set(n.id, { cx, cy, w: isBoss ? BOSS_W : NODE_W, h: isBoss ? BOSS_H : NODE_H });
  }

  const bossColIndex = colIndexOf.get(bossRow) ?? colCount - 1;
  const colsPerZone = Math.max(1, Math.ceil((colCount - 1) / 3));
  const zoneOfCol = (i: number): number => (i >= bossColIndex ? 3 : Math.min(2, Math.floor(i / colsPerZone)));
  const bands: ZoneBand[] = [];
  for (const z of [...new Set(rowNumbers.map((_, i) => zoneOfCol(i)))].sort((a, b) => a - b)) {
    const cols = rowNumbers.map((_, i) => i).filter((i) => zoneOfCol(i) === z);
    const firstI = cols[0]!;
    const lastI = cols[cols.length - 1]!;
    const startX = firstI === 0 ? 0 : (columnX(firstI - 1) + columnX(firstI)) / 2;
    const endX = lastI >= colCount - 1 ? worldW : (columnX(lastI) + columnX(lastI + 1)) / 2;
    bands.push({ index: z, startX, endX });
  }

  const startRects = map.startIds.map((id) => nodes.get(id)!).filter(Boolean);
  const anchorCy =
    startRects.length > 0 ? startRects.reduce((s, r) => s + r.cy, 0) / startRects.length : (playTop + playBottom) / 2;
  return { nodes, zones: bands, worldW, worldH, playTop, playBottom, anchor: { cx: MARGIN_X - 46, cy: anchorCy } };
}

function currentNodeId(run: RunView): number | null {
  if (run.currentId !== null) return run.currentId;
  const v = run.visitedIds;
  return v.length > 0 ? v[v.length - 1]! : null;
}

interface Painter {
  rect(x: number, y: number, w: number, h: number, color: string, alpha?: number): void;
  text(t: string, x: number, y: number, color: string, alpha?: number, scale?: number): void;
  ctext(t: string, cx: number, y: number, color: string, alpha?: number): void;
  visible(x: number, w: number): boolean;
}

function drawTriangle(
  P: Painter,
  cx: number,
  baseY: number,
  halfBase: number,
  height: number,
  color: string,
  alpha = 1,
): void {
  const rows = Math.max(3, Math.round(height / 3));
  const rh = height / rows;
  for (let i = 0; i < rows; i++) {
    const w = halfBase * 2 * (1 - i / rows);
    P.rect(cx - w / 2, baseY - (i + 1) * rh, Math.max(2, w), rh + 1, color, alpha);
  }
}

function drawGroundShadow(P: Painter, cx: number, baseY: number, halfW: number): void {
  P.rect(cx - halfW + SHADOW_OFF, baseY - 2, halfW * 2, 5, MATE_PAL.ink, 0.28);
  P.rect(cx - halfW * 0.7 + SHADOW_OFF, baseY, halfW * 1.4, 3, MATE_PAL.ink, 0.28);
}

function drawPine(P: Painter, x: number, baseY: number, s: number): void {
  const th = ZONE_THEMES[0]!;
  drawGroundShadow(P, x, baseY, 8 * s);
  P.rect(x - 2 * s, baseY - 6 * s, 4 * s, 6 * s, MATE_PAL.woodDark, 1);
  drawTriangle(P, x, baseY - 4 * s, 9 * s, 12 * s, th.gDark, 1);
  drawTriangle(P, x, baseY - 10 * s, 7 * s, 10 * s, th.gBase, 1);
  drawTriangle(P, x, baseY - 16 * s, 5 * s, 8 * s, th.gLight, 1);
}
function drawFern(P: Painter, x: number, baseY: number, s: number): void {
  drawTriangle(P, x, baseY, 5 * s, 8 * s, MATE_PAL.greenMid, 1);
  drawTriangle(P, x - 3 * s, baseY, 3 * s, 5 * s, MATE_PAL.greenDark, 1);
  drawTriangle(P, x + 3 * s, baseY, 3 * s, 5 * s, MATE_PAL.greenDark, 1);
}
function drawMushroom(P: Painter, x: number, baseY: number, s: number): void {
  P.rect(x - 1 * s, baseY - 4 * s, 2 * s, 4 * s, MATE_PAL.cream, 1);
  P.rect(x - 3 * s, baseY - 6 * s, 6 * s, 3 * s, MATE_PAL.red, 1);
  P.rect(x - 1 * s, baseY - 5 * s, 1 * s, 1 * s, MATE_PAL.white, 1);
}
function drawCottage(P: Painter, x: number, baseY: number, s: number): void {
  const w = 22 * s;
  const h = 15 * s;
  drawGroundShadow(P, x, baseY, w / 2 + 2 * s);
  P.rect(x - w / 2, baseY - h, w, h, MATE_PAL.tan, 1);
  P.rect(x - w / 2, baseY - h + h * 0.6, w, h * 0.4, MATE_PAL.clay, 1);
  drawTriangle(P, x, baseY - h, w / 2 + 3 * s, 11 * s, MATE_PAL.rust, 1);
  P.rect(x - 3 * s, baseY - 8 * s, 6 * s, 8 * s, MATE_PAL.woodDark, 1);
  P.rect(x + 3 * s, baseY - h + 3 * s, 4 * s, 4 * s, MATE_PAL.gold, 1);
}
function drawWell(P: Painter, x: number, baseY: number, s: number): void {
  drawGroundShadow(P, x, baseY, 7 * s);
  P.rect(x - 6 * s, baseY - 7 * s, 12 * s, 7 * s, MATE_PAL.slate, 1);
  P.rect(x - 6 * s, baseY - 7 * s, 12 * s, 2 * s, MATE_PAL.steel, 1);
  P.rect(x - 3 * s, baseY - 5 * s, 6 * s, 3 * s, MATE_PAL.navy, 1);
  P.rect(x - 5 * s, baseY - 16 * s, 2 * s, 9 * s, MATE_PAL.woodDark, 1);
  P.rect(x + 3 * s, baseY - 16 * s, 2 * s, 9 * s, MATE_PAL.woodDark, 1);
  drawTriangle(P, x, baseY - 16 * s, 8 * s, 6 * s, MATE_PAL.rust, 1);
}
function drawFence(P: Painter, x: number, baseY: number, s: number): void {
  for (let i = 0; i < 4; i++) P.rect(x + i * 5 * s, baseY - 6 * s, 1.5 * s, 6 * s, MATE_PAL.wood, 1);
  P.rect(x, baseY - 5 * s, 15 * s, 1.5 * s, MATE_PAL.wood, 1);
}
function drawPeak(P: Painter, x: number, baseY: number, s: number): void {
  drawGroundShadow(P, x, baseY, 22 * s);
  drawTriangle(P, x + 4 * s, baseY, 22 * s, 44 * s, MATE_PAL.navy, 1);
  drawTriangle(P, x, baseY, 24 * s, 46 * s, MATE_PAL.slate, 1);
  drawTriangle(P, x - 3 * s, baseY, 15 * s, 33 * s, MATE_PAL.steel, 1);
  drawTriangle(P, x, baseY - 24 * s, 6 * s, 11 * s, MATE_PAL.white, 1);
}
function drawRock(P: Painter, x: number, baseY: number, s: number): void {
  drawGroundShadow(P, x, baseY, 5 * s);
  P.rect(x - 4 * s, baseY - 5 * s, 8 * s, 5 * s, MATE_PAL.slate, 1);
  P.rect(x - 4 * s, baseY - 5 * s, 8 * s, 2 * s, MATE_PAL.steel, 1);
}
function drawDeadTree(P: Painter, x: number, baseY: number, s: number): void {
  drawGroundShadow(P, x, baseY, 4 * s);
  P.rect(x - 1.5 * s, baseY - 16 * s, 3 * s, 16 * s, MATE_PAL.black, 1);
  P.rect(x - 6 * s, baseY - 13 * s, 5 * s, 1.5 * s, MATE_PAL.black, 1);
  P.rect(x + 1 * s, baseY - 10 * s, 5 * s, 1.5 * s, MATE_PAL.black, 1);
}
function drawLair(P: Painter, x: number, baseY: number, s: number): void {
  drawGroundShadow(P, x, baseY, 26 * s);
  drawTriangle(P, x, baseY, 28 * s, 48 * s, MATE_PAL.bark, 1);
  drawTriangle(P, x, baseY, 19 * s, 32 * s, MATE_PAL.plum, 1);
  P.rect(x - 6 * s, baseY - 15 * s, 12 * s, 15 * s, MATE_PAL.black, 1);
  P.rect(x - 4 * s, baseY - 10 * s, 3 * s, 3 * s, MATE_PAL.red, 1);
  P.rect(x + 1 * s, baseY - 10 * s, 3 * s, 3 * s, MATE_PAL.red, 1);
}

function drawFlower(P: Painter, x: number, baseY: number, seed: number): void {
  const c = FLOWER_COLORS[Math.floor(rand01(seed, 5) * FLOWER_COLORS.length)] ?? MATE_PAL.gold;
  P.rect(x, baseY - 5, 1, 5, MATE_PAL.greenMid, 1);
  P.rect(x - 2, baseY - 7, 2, 2, c, 1);
  P.rect(x + 1, baseY - 7, 2, 2, c, 1);
  P.rect(x - 1, baseY - 9, 2, 2, c, 1);
  P.rect(x - 1, baseY - 6, 2, 2, MATE_PAL.yellow, 1);
}

function zoneAtX(bands: readonly ZoneBand[], x: number): ZoneBand {
  for (const b of bands) if (x >= b.startX && x < b.endX) return b;
  return bands[bands.length - 1] ?? bands[0]!;
}

interface GroundQuad {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly c: string;
}

function buildGroundQuads(L: MapLayout): GroundQuad[] {
  const out: GroundQuad[] = [];
  const sub = GTILE / 4;
  const gy0 = Math.floor((CHROME_TOP - 2) / GTILE);
  const gy1 = Math.ceil(L.worldH / GTILE);
  const gx1 = Math.ceil(L.worldW / GTILE);
  for (let gx = 0; gx <= gx1; gx++) {
    const x = gx * GTILE;
    if (x > L.worldW) break;
    const cxT = x + GTILE / 2;
    for (let gy = gy0; gy <= gy1; gy++) {
      const y = gy * GTILE;
      const sampleX = cxT + (fbm(gy * 0.11 + 3.1, 0.7, 1777) - 0.5) * 2 * BOUNDARY_WAVE;
      const band = zoneAtX(L.zones, sampleX);
      let zi = band.index;
      const dStart = sampleX - band.startX;
      const dEnd = band.endX - sampleX;
      if (zi > 0 && dStart < SEAM && rand01(gx, gy) < 0.5 * (1 - dStart / SEAM)) zi -= 1;
      else if (zi < ZONE_THEMES.length - 1 && dEnd < SEAM && rand01(gx, gy) < 0.5 * (1 - dEnd / SEAM)) zi += 1;
      const theme = ZONE_THEMES[zi]!;
      const seed = (zi + 1) * 1013;
      const shade = terrainShade(gx, gy, seed) + (moistureAt(gx, gy, seed) - 0.5) * MOIST_WEIGHT;
      const baseTone = shade < -BAND_T ? theme.gDark : shade > BAND_T ? theme.gLight : theme.gBase;
      out.push({ x, y, w: GTILE + 1, h: GTILE + 1, c: baseTone });
      const bias = clamp(0.5 + shade / (2 * SPECK_RANGE), 0, 1);
      const count = rand01(gx * 3 + zi, gy * 7) > 0.86 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const sgx = Math.floor(rand01(gx * 13 + i * 97 + zi, gy * 17 + i * 31) * 4);
        const sgy = Math.floor(rand01(gy * 13 + i * 57 + zi, gx * 29 + i * 19) * 4);
        const size = rand01(gx * 7 + i, gy * 11 + i) > 0.5 ? 3 : 2;
        const light = rand01(gx * 5 + i * 3, gy * 23 + i) < bias;
        let c = light ? theme.gLight : theme.gDark;
        if (theme.kind === "mountains" && light && rand01(gx + i, gy * 3) > 0.65) c = MATE_PAL.white;
        else if (theme.kind === "lair" && !light && rand01(gx * 2 + i, gy) > 0.92) c = MATE_PAL.orange;
        out.push({ x: x + sgx * sub, y: y + sgy * sub, w: size, h: size, c });
      }
    }
  }
  return out;
}

interface Prop {
  readonly x: number;
  readonly baseY: number;
  readonly kind: ZoneKind;
  readonly s: number;
}

function collectProps(L: MapLayout): Prop[] {
  const props: Prop[] = [];
  const top = L.playTop - 8;
  const bottom = L.playBottom + 18;
  for (let cy = top; cy < bottom; cy += PROP_CELL) {
    for (let cx = 0; cx < L.worldW; cx += PROP_CELL) {
      const ci = Math.round(cx);
      const cj = Math.round(cy);
      if (rand01(ci, cj) > PROP_DENSITY) continue;
      const px = cx + 12 + rand01(ci + 1, cj) * (PROP_CELL - 24);
      const py = cy + 12 + rand01(ci, cj + 1) * (PROP_CELL - 24);
      const band = zoneAtX(L.zones, px);
      const kind = ZONE_THEMES[band.index]!.kind;
      const s = 0.7 + rand01(Math.round(px), Math.round(py)) * 0.7;
      props.push({ x: px, baseY: py, kind, s });
    }
  }
  return props;
}

const OUTLINE_OFFSETS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];
const NO_PAINTER: Painter = { rect: () => {}, text: () => {}, ctext: () => {}, visible: () => false };
let stampBase: Painter = NO_PAINTER;
let stampDx = 0;
let stampDy = 0;
const stampPainter: Painter = {
  rect: (x, y, w, h) => stampBase.rect(x + stampDx, y + stampDy, w, h, MATE_PAL.black, 0.9),
  text: () => {},
  ctext: () => {},
  visible: (x, w) => stampBase.visible(x, w),
};

function outlineDraw<T>(P: Painter, fn: (p: Painter, arg: T) => void, arg: T): void {
  stampBase = P;
  for (const off of OUTLINE_OFFSETS) {
    stampDx = off[0];
    stampDy = off[1];
    fn(stampPainter, arg);
  }
  stampBase = NO_PAINTER;
  fn(P, arg);
}

function drawProp(P: Painter, pr: Prop): void {
  const { x, baseY: y, kind, s } = pr;
  const r = rand01(Math.round(x) * 3, Math.round(y) * 3);
  switch (kind) {
    case "forest":
      if (r < 0.15) drawMushroom(P, x, y, 0.9 + s * 0.4);
      else if (r < 0.32) drawFern(P, x, y, 0.8 + s * 0.5);
      else drawPine(P, x, y, 1 + s * 0.6);
      break;
    case "village":
      if (r < 0.28) drawCottage(P, x, y, 0.9 + s * 0.4);
      else if (r < 0.5) drawFence(P, x, y, 0.9 + s * 0.3);
      else if (r < 0.64) drawWell(P, x, y, 0.9 + s * 0.3);
      else drawPine(P, x, y, 0.9 + s * 0.4);
      break;
    case "mountains":
      if (r < 0.45) drawRock(P, x, y, 0.9 + s * 0.6);
      else drawPeak(P, x, y, 0.8 + s * 0.6);
      break;
    case "lair":
      if (r < 0.15) drawLair(P, x, y, 1 + s * 0.3);
      else drawDeadTree(P, x, y, 0.9 + s * 0.5);
      break;
  }
}

function stampDirt(P: Painter, x: number, y: number, w: number, i: number): void {
  P.rect(x - w / 2, y - w / 2, w, w, MATE_PAL.clay, 1);
  if (i % 2 === 0) P.rect(x - 1.5, y - 1.5, 3, 3, MATE_PAL.tan, 0.8);
}
function stampCobble(P: Painter, x: number, y: number, w: number, i: number): void {
  P.rect(x - w / 2, y - w / 2, w, w, MATE_PAL.slate, 1);
  if (i % 3 === 0) P.rect(x - 2, y - 2, 4, 4, MATE_PAL.woodDark, 0.5);
  else if (i % 3 === 1) P.rect(x - 2, y - 2.5, 4, 3, MATE_PAL.steel, 0.85);
}
function stampPlank(P: Painter, x: number, y: number, w: number, nx: number, ny: number, i: number): void {
  P.rect(x - w / 2, y - w / 2, w, w, MATE_PAL.wood, 1);
  if (i % 4 === 0) P.rect(x - w * 0.4, y - w * 0.4, w * 0.8, w * 0.8, MATE_PAL.woodDark, 0.5);
  P.rect(x + nx * (w / 2) - 1.5, y + ny * (w / 2) - 1.5, 3, 3, MATE_PAL.woodDark, 1);
  P.rect(x - nx * (w / 2) - 1.5, y - ny * (w / 2) - 1.5, 3, 3, MATE_PAL.woodDark, 1);
}
function stampObsidian(P: Painter, x: number, y: number, w: number, i: number): void {
  P.rect(x - w / 2, y - w / 2, w, w, MATE_PAL.bark, 1);
  if (i % 3 === 0) P.rect(x - 2, y - 2, 4, 4, MATE_PAL.black, 0.7);
  else if (i % 5 === 2) P.rect(x - 1.5, y - 1.5, 3, 3, MATE_PAL.plum, 0.6);
}

function drawRoad(
  P: Painter,
  from: { cx: number; cy: number },
  to: { cx: number; cy: number },
  bright: boolean,
  seed: number,
  zones: readonly ZoneBand[],
): void {
  const dx = to.cx - from.cx;
  const dy = to.cy - from.cy;
  const dist = Math.hypot(dx, dy) || 1;
  if (!P.visible(Math.min(from.cx, to.cx) - ROAD_CORE, Math.abs(dx) + ROAD_CORE * 2)) return;
  const steps = Math.max(6, Math.round(dist / ROAD_STEP));
  const nx = -dy / dist;
  const ny = dx / dist;
  const rim = bright ? MATE_PAL.gold : MATE_PAL.woodDark;
  const rimA = bright ? 0.6 : 0.5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = from.cx + dx * t;
    const y = from.cy + dy * t;
    const w = ROAD_CORE + (rand01(seed, i >> 1) - 0.5) * 2.5 + 3;
    P.rect(x + SHADOW_OFF - w / 2, y + SHADOW_OFF - w / 2, w, w, rim, rimA);
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = from.cx + dx * t;
    const y = from.cy + dy * t;
    const w = ROAD_CORE + (rand01(seed, i >> 1) - 0.5) * 2.5;
    const kind = ZONE_THEMES[zoneAtX(zones, x).index]!.kind;
    switch (kind) {
      case "forest":
        stampDirt(P, x, y, w, i);
        break;
      case "village":
        stampCobble(P, x, y, w, i);
        break;
      case "mountains":
        stampPlank(P, x, y, w, nx, ny, i);
        break;
      case "lair":
        stampObsidian(P, x, y, w, i);
        break;
    }
    if (bright && i % 4 === 0) P.rect(x - 1.5, y - 1.5, 3, 3, MATE_PAL.gold, 0.95);
    if ((kind === "forest" || kind === "village") && i % 11 === 5 && rand01(seed + 5, i) > 0.5) {
      const off = w / 2 + 7 + rand01(seed + 2, i) * 4;
      drawFlower(P, x + nx * off, y + ny * off, seed * 7 + i);
    }
  }
}

type NodeState = "reachable" | "visited" | "locked";

function drawNode(
  P: Painter,
  rect: NodeRect,
  node: MapNode,
  state: NodeState,
  hovered: boolean,
  strings: Strings,
): void {
  const { cx, cy, w, h } = rect;
  if (!P.visible(cx - w, w * 2)) return;
  const x = cx - w / 2;
  const y = cy - h / 2;
  P.rect(cx - 3, cy, 6, h / 2 + 10, MATE_PAL.woodDark, 1);
  P.rect(x + SHADOW_OFF, y + SHADOW_OFF, w, h, MATE_PAL.ink, 0.32);
  P.rect(
    x - NODE_BORDER - 1,
    y - NODE_BORDER - 1,
    w + NODE_BORDER * 2 + 2,
    h + NODE_BORDER * 2 + 2,
    MATE_PAL.black,
    0.9,
  );
  const border =
    state === "reachable"
      ? hovered
        ? MATE_PAL.yellow
        : MATE_PAL.gold
      : state === "visited"
        ? MATE_PAL.steel
        : MATE_PAL.navy;
  P.rect(x - NODE_BORDER, y - NODE_BORDER, w + NODE_BORDER * 2, h + NODE_BORDER * 2, border, 1);
  P.rect(x, y, w, h, NODE_TYPE_COLOR[node.type], 1);
  if (state === "visited") P.rect(x, y, w, h, MATE_PAL.ink, 0.45);
  else if (state === "locked") P.rect(x, y, w, h, MATE_PAL.ink, 0.6);
  if (state !== "locked") P.rect(x + 2, y + 2, w - 4, 3, MATE_PAL.white, 0.35);
  const textColor = state === "locked" ? MATE_PAL.steel : MATE_PAL.white;
  P.ctext((state === "visited" ? strings.visitedPrefix : "") + NODE_GLYPH[node.type], cx, cy - 10, textColor, 1);
  if (node.type !== "rest")
    P.ctext(strings.gradeLabel[node.grade], cx, cy + 2, state === "locked" ? MATE_PAL.slate : MATE_PAL.cream, 1);
}

function drawHero(P: Painter, cx: number, cyNode: number, h: number): void {
  const feetY = cyNode - h / 2 - 4;
  P.rect(cx - 6, feetY - 3, 12, 3, MATE_PAL.black, 0.3);
  P.rect(cx - 5, feetY - 4, 10, 4, MATE_PAL.woodDark, 1);
  P.rect(cx - 5, feetY - 12, 10, 8, MATE_PAL.red, 1);
  P.rect(cx - 3, feetY - 17, 6, 6, MATE_PAL.skin, 1);
  P.rect(cx - 4, feetY - 19, 8, 3, MATE_PAL.gold, 1);
  P.rect(cx + 5, feetY - 14, 3, 12, MATE_PAL.silver, 1);
}

function drawZoneBanner(P: Painter, band: ZoneBand, strings: Strings): void {
  const name = strings.zoneName[band.index] ?? "";
  if (name.length === 0) return;
  const cx = (band.startX + band.endX) / 2;
  const tw = measureText(name);
  const bw = tw + 22;
  if (!P.visible(cx - bw / 2, bw)) return;
  P.rect(cx - bw / 2, CHROME_TOP + 2, bw, 18, MATE_PAL.ink, 1);
  P.rect(cx - bw / 2, CHROME_TOP + 2, bw, 2, MATE_PAL.gold, 1);
  P.ctext(name, cx, CHROME_TOP + 5, MATE_PAL.cream, 1);
}

export interface MapScreen {
  render(
    surface: UISurface,
    run: RunView,
    hoverId: number | null,
    viewW: number,
    viewH: number,
    locale: Locale,
    strings: Strings,
  ): void;
  nodeAtScreen(sx: number, sy: number): number | null;
  panBy(dx: number, dy: number): void;
  reachableOrder(run: RunView): number[];
  localeToggleRect(
    viewW: number,
    viewH: number,
  ): { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
}

export function createMapScreen(): MapScreen {
  let layout: ReadonlyMap<number, NodeRect> = new Map();
  let camX = 0;
  let camY = 0;
  let worldW = 0;
  let worldH = 0;
  let viewW = 0;
  let viewH = 0;
  let lastCurrent: number | null | undefined = undefined;
  let groundQuads: readonly GroundQuad[] = [];
  let groundKey = "";
  let sortedProps: readonly Prop[] = [];
  let propsKey = "";
  const visibleProps: Prop[] = [];
  let curSurface: UISurface | undefined;
  let ox = 0;
  let oy = 0;
  const P: Painter = {
    rect: (x, y, w, h, color, alpha = 1) => curSurface?.rect(x + ox, y + oy, w, h, color, alpha),
    text: (t, x, y, color, alpha = 1, scale = 1) => {
      if (curSurface !== undefined) drawText(curSurface, t, x + ox, y + oy, { color, alpha, scale });
    },
    ctext: (t, cx, y, color, alpha = 1) => {
      if (curSurface !== undefined && t.length > 0)
        drawText(curSurface, t, cx - measureText(t) / 2 + ox, y + oy, { color, alpha });
    },
    visible: (x, w) => x + w >= camX - CULL_PAD && x <= camX + viewW + CULL_PAD,
  };

  function clampCam(): void {
    camX = clamp(camX, 0, Math.max(0, worldW - viewW));
    camY = clamp(camY, 0, Math.max(0, worldH - viewH));
  }

  function render(
    surface: UISurface,
    run: RunView,
    hoverId: number | null,
    vw: number,
    vh: number,
    locale: Locale,
    strings: Strings,
  ): void {
    viewW = vw;
    viewH = vh;
    const L = computeMapLayout(run.map, vw, vh);
    layout = L.nodes;
    worldW = L.worldW;
    worldH = L.worldH;

    const current = currentNodeId(run);
    if (current !== lastCurrent) {
      const focus = current !== null ? L.nodes.get(current) : undefined;
      const fx = focus?.cx ?? L.anchor.cx;
      camX = fx - viewW / 2;
      lastCurrent = current;
    }
    clampCam();

    curSurface = surface;
    ox = -camX;
    oy = -camY;

    const key = `${L.worldW}x${L.worldH}:${L.zones.map((z) => `${z.index}@${Math.round(z.startX)}`).join(",")}`;
    if (key !== groundKey) {
      groundQuads = buildGroundQuads(L);
      groundKey = key;
    }
    for (const q of groundQuads) if (P.visible(q.x, q.w)) P.rect(q.x, q.y, q.w, q.h, q.c, 1);

    const pKey = `${key}|${L.playTop}|${L.playBottom}`;
    if (pKey !== propsKey) {
      sortedProps = collectProps(L).sort((a, b) => a.baseY - b.baseY);
      propsKey = pKey;
    }
    visibleProps.length = 0;
    for (const pr of sortedProps) if (P.visible(pr.x - 30, 60)) visibleProps.push(pr);
    for (const pr of visibleProps) outlineDraw(P, drawProp, pr);

    for (const node of run.map.nodes) {
      const from = L.nodes.get(node.id);
      if (from === undefined) continue;
      for (const targetId of node.next) {
        const to = L.nodes.get(targetId);
        if (to !== undefined) drawRoad(P, from, to, node.id === current, node.id * 131 + targetId, L.zones);
      }
    }
    if (current === null)
      for (const id of run.map.startIds) {
        const to = L.nodes.get(id);
        if (to !== undefined) drawRoad(P, L.anchor, to, true, id * 131, L.zones);
      }

    const reachable = new Set(run.reachableIds);
    const visited = new Set(run.visitedIds);
    for (const node of run.map.nodes) {
      const rect = L.nodes.get(node.id);
      if (rect === undefined) continue;
      const state: NodeState = visited.has(node.id) ? "visited" : reachable.has(node.id) ? "reachable" : "locked";
      drawNode(P, rect, node, state, hoverId === node.id, strings);
    }
    if (current !== null) {
      const rect = L.nodes.get(current);
      if (rect !== undefined) outlineDraw(P, (pp) => drawHero(pp, rect.cx, rect.cy, rect.h), 0);
    } else {
      outlineDraw(P, (pp) => drawHero(pp, L.anchor.cx, L.anchor.cy, 0), 0);
    }
    for (const band of L.zones) drawZoneBanner(P, band, strings);

    const runInProgress = localeSwitchCostsTheRun(run);
    drawChrome(surface, run, viewW, strings);
    const localeLeftEdge = localeToggleLeftEdge(viewW, viewH, strings, runInProgress);
    drawLegendAt(surface, viewW, viewH, strings, localeLeftEdge);
    drawLocaleToggle(surface, viewW, viewH, locale, strings, runInProgress);
    drawScrollHints(surface);
  }

  function drawScrollHints(surface: UISurface): void {
    if (camX > 2) drawText(surface, "←", 8, viewH / 2 - 8, { color: MATE_PAL.gold, scale: 2 });
    if (camX < worldW - viewW - 2)
      drawText(surface, "→", viewW - 22, viewH / 2 - 8, { color: MATE_PAL.gold, scale: 2 });
  }

  function nodeAtScreen(sx: number, sy: number): number | null {
    const wx = sx + camX;
    const wy = sy + camY;
    for (const [id, r] of layout) {
      if (wx >= r.cx - r.w / 2 && wx <= r.cx + r.w / 2 && wy >= r.cy - r.h / 2 && wy <= r.cy + r.h / 2) return id;
    }
    return null;
  }

  function panBy(dx: number, dy: number): void {
    camX += dx;
    camY += dy;
    clampCam();
  }

  function reachableOrder(run: RunView): number[] {
    const byId = new Map(run.map.nodes.map((n) => [n.id, n] as const));
    return [...run.reachableIds].sort((a, b) => {
      const na = byId.get(a)!;
      const nb = byId.get(b)!;
      if (na.row !== nb.row) return na.row - nb.row;
      return na.col - nb.col;
    });
  }

  return { render, nodeAtScreen, panBy, reachableOrder, localeToggleRect: computeLocaleToggleRect };
}

export function localeSwitchCostsTheRun(run: RunView): boolean {
  return run.visitedIds.length > 0;
}

function computeLocaleToggleRect(
  viewW: number,
  viewH: number,
): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  const label = "RO | EN";
  const w = measureText(label) + 16;
  const h = LEGEND_H - 8;
  const x = viewW - w - 16;
  const y = viewH - LEGEND_H + 4;
  return { x, y, w, h };
}

function localeToggleLeftEdge(viewW: number, viewH: number, strings: Strings, runInProgress: boolean): number {
  const rect = computeLocaleToggleRect(viewW, viewH);
  return runInProgress ? rect.x - measureText(strings.localeSwitchWarning) - 8 : rect.x;
}

function drawLocaleToggle(
  surface: UISurface,
  viewW: number,
  viewH: number,
  locale: Locale,
  strings: Strings,
  runInProgress: boolean,
): void {
  const rect = computeLocaleToggleRect(viewW, viewH);
  const roText = strings.languageCode.ro;
  const enText = strings.languageCode.en;
  const roColor = locale === "ro" ? MATE_PAL.gold : MATE_PAL.steel;
  const enColor = locale === "en" ? MATE_PAL.gold : MATE_PAL.steel;
  let x = rect.x + 8;
  const y = rect.y + 4;
  drawText(surface, roText, x, y, { color: roColor });
  x += measureText(roText) + 6;
  drawText(surface, "|", x, y, { color: MATE_PAL.steel });
  x += measureText("|") + 6;
  drawText(surface, enText, x, y, { color: enColor });

  if (!runInProgress) return;
  drawText(surface, strings.localeSwitchWarning, localeToggleLeftEdge(viewW, viewH, strings, true), y, {
    color: MATE_PAL.orange,
  });
}

function drawChrome(surface: UISurface, run: RunView, viewW: number, strings: Strings): void {
  surface.rect(0, 0, viewW, CHROME_TOP, MATE_PAL.ink, 1);
  surface.rect(0, CHROME_TOP, viewW, 2, MATE_PAL.gold, 1);
  drawText(surface, strings.mapTitle, 24, 8, { color: MATE_PAL.gold, scale: 2 });
  const masteryText = strings.masteryHudLabel(overallMasteryTier(run.mastery));
  drawText(surface, masteryText, viewW - measureText(masteryText) - 24, 8, { color: MATE_PAL.cyan });
  drawText(surface, strings.warriorHpLabel, 24, HP_BAR_Y + 6, { color: MATE_PAL.cream });
  surface.rect(HP_BAR_X, HP_BAR_Y + 6, HP_BAR_W, HP_BAR_H, MATE_PAL.navy);
  const pct = run.warriorMaxHp > 0 ? clamp(run.warriorHp / run.warriorMaxHp, 0, 1) : 0;
  const fillW = Math.round(HP_BAR_W * pct);
  if (fillW > 0) surface.rect(HP_BAR_X, HP_BAR_Y + 6, fillW, HP_BAR_H, MATE_PAL.green);
  const hpText = `${run.warriorHp}/${run.warriorMaxHp}`;
  drawText(surface, hpText, HP_BAR_X + HP_BAR_W + 10, HP_BAR_Y + 6, { color: MATE_PAL.cream });

  let x = HP_BAR_X + HP_BAR_W + 10 + measureText(hpText) + 20;
  const levelText = strings.levelLabel(run.level);
  drawText(surface, levelText, x, HP_BAR_Y + 6, { color: MATE_PAL.gold });
  x += measureText(levelText) + 12;
  const xpText = strings.xpLabel(run.xp, run.xpToNext);
  drawText(surface, xpText, x, HP_BAR_Y + 6, { color: MATE_PAL.cream });
  x += measureText(xpText) + 16;
  const statsText = strings.bonusSummary(run.stats);
  if (statsText.length > 0) drawText(surface, statsText, x, HP_BAR_Y + 6, { color: MATE_PAL.cyan });
}

function drawLegendAt(surface: UISurface, viewW: number, viewH: number, strings: Strings, rightLimit: number): void {
  const stripY = viewH - LEGEND_H;
  surface.rect(0, stripY, viewW, LEGEND_H, MATE_PAL.ink, 1);
  surface.rect(0, stripY, viewW, 2, MATE_PAL.gold, 1);
  const y = stripY + 8;
  let x = 24;
  drawText(surface, strings.legendTitle, x, y, { color: MATE_PAL.steel });
  x += measureText(strings.legendTitle) + 12;
  for (const type of LEGEND_ORDER) {
    const text = `${NODE_GLYPH[type]} ${strings.legendLabel[type]}`;
    drawText(surface, text, x, y, { color: NODE_TYPE_COLOR[type] });
    x += measureText(text) + 16;
  }
  const hint = strings.panHint;
  const hintX = rightLimit - measureText(hint) - 16;
  if (hintX > x) drawText(surface, hint, hintX, y, { color: MATE_PAL.slate });
}
