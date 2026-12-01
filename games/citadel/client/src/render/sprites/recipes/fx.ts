import type { PixelRecipe } from "../types";
import { Grid } from "./draw";

export const FRAME_DIAMOND = "fx/diamond";
export const FRAME_ROAD = "fx/road";
export const FRAME_BRIDGE = "fx/bridge";

export const FLAME_FRAME_COUNT = 3;
export function flameFrameName(i: number): string {
  return i === 0 ? "fx/flame" : `fx/flame@${i}`;
}

const DW = 32;
const DH = 16;

function halfAt(y: number): number {
  const cy = (DH - 1) / 2;
  const t = 1 - Math.abs(y - cy) / (DH / 2);
  return Math.max(0, Math.round((DW / 2) * t));
}

function forEachDiamondPixel(fn: (x: number, y: number, half: number, edgeDist: number) => void): void {
  const cx = DW / 2;
  for (let y = 0; y < DH; y++) {
    const half = halfAt(y);
    for (let dx = -half; dx <= half; dx++) {
      const x = cx + dx;
      fn(x, y, half, half - Math.abs(dx));
    }
  }
}

function diamond(): PixelRecipe {
  const g = new Grid(DW, DH);
  forEachDiamondPixel((x, y) => g.set(x, y, "v"));
  return g.toRecipe(FRAME_DIAMOND);
}

function road(): PixelRecipe {
  const g = new Grid(DW, DH);
  forEachDiamondPixel((x, y, _half, edgeDist) => {
    const hsh = (x * 7 + y * 13) & 7;
    const body = hsh === 0 ? "%" : ((x + y) & 1) === 0 ? ((hsh & 2) === 0 ? "t" : "r") : (hsh & 1) === 0 ? "w" : "W";
    if (edgeDist === 0) {
      g.set(x, y, ((x ^ y) & 1) === 0 ? "W" : body);
      return;
    }
    g.set(x, y, body);
  });
  return g.toRecipe(FRAME_ROAD);
}

function bridge(): PixelRecipe {
  const g = new Grid(DW, DH);
  forEachDiamondPixel((x, y, _half, edgeDist) => {
    const bandRow = Math.floor(y / 2) & 1;
    const seam = (x & 3) === 0;
    const deck = seam ? "%" : bandRow === 0 ? "w" : "t";
    if (edgeDist === 0) {
      g.set(x, y, ((x ^ y) & 1) === 0 ? "W" : deck);
      return;
    }
    if (edgeDist === 1) {
      g.set(x, y, "%");
      return;
    }
    g.set(x, y, deck);
  });
  return g.toRecipe(FRAME_BRIDGE);
}

function flame(name: string, sway: number): PixelRecipe {
  const W = 16,
    H = 24;
  const g = new Grid(W, H);
  const cx = W / 2;
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    const prof = Math.sin(Math.min(1, t * 1.15) * Math.PI);
    const half = Math.max(0, Math.round(prof * (W / 2 - 1)));
    const lean = Math.round(sway * (1 - t) * 3);
    const mid = cx + lean;
    for (let dx = -half; dx <= half; dx++) {
      const x = Math.round(mid + dx);
      const f = Math.abs(dx) / Math.max(1, half);
      let ch: string;
      if (t < 0.35) ch = f < 0.6 ? "y" : "O";
      else if (f < 0.35) ch = "y";
      else if (f < 0.7) ch = "O";
      else ch = t > 0.7 ? "e" : "o";
      g.set(x, y, ch);
    }
  }
  return g.toRecipe(name);
}

function flameFrames(): PixelRecipe[] {
  const sways = [0, 1, -1];
  return sways.map((s, i) => flame(flameFrameName(i), s));
}

export const FX_RECIPES: readonly PixelRecipe[] = [diamond(), road(), bridge(), ...flameFrames()];
