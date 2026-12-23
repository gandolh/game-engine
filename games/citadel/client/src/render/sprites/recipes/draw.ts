import { TILE_SIZE } from "@citadel/sim-core";
import type { PixelRecipe } from "../types";

export class Grid {
  readonly w: number;
  readonly h: number;
  private readonly cells: string[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.cells = new Array<string>(w * h).fill(".");
  }

  inb(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  set(x: number, y: number, ch: string): void {
    if (this.inb(x, y)) this.cells[y * this.w + x] = ch;
  }

  setIfEmpty(x: number, y: number, ch: string): void {
    if (this.inb(x, y) && this.cells[y * this.w + x] === ".") this.cells[y * this.w + x] = ch;
  }

  get(x: number, y: number): string {
    return (this.inb(x, y) ? this.cells[y * this.w + x] : undefined) ?? ".";
  }

  fillRect(x: number, y: number, w: number, h: number, ch: string): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, ch);
  }

  hLine(x: number, y: number, len: number, ch: string): void {
    for (let i = 0; i < len; i++) this.set(x + i, y, ch);
  }

  vLine(x: number, y: number, len: number, ch: string): void {
    for (let i = 0; i < len; i++) this.set(x, y + i, ch);
  }

  rectOutline(x: number, y: number, w: number, h: number, ch: string): void {
    this.hLine(x, y, w, ch);
    this.hLine(x, y + h - 1, w, ch);
    this.vLine(x, y, h, ch);
    this.vLine(x + w - 1, y, h, ch);
  }

  toRecipe(name: string): PixelRecipe {
    const rows: string[] = [];
    for (let y = 0; y < this.h; y++) {
      rows.push(this.cells.slice(y * this.w, y * this.w + this.w).join(""));
    }
    return { name, width: this.w, height: this.h, pixels: rows };
  }
}

export interface BuildingPalette {
  wall: string;
  wallLight: string;
  wallDark: string;
  roof: string;
  roofLight: string;
  roofDark: string;
  door: string;
  glass: string;
  outline: string;
}

const round = Math.round;

function window3(g: Grid, x: number, y: number, glass: string, frame: string): void {
  g.fillRect(x, y, 3, 3, frame);
  g.set(x + 1, y + 1, glass);
  g.set(x + 1, y, "l");
}

export function makeBuilding(
  name: string,
  tw: number,
  th: number,
  pal: BuildingPalette,
  accent?: (g: Grid, pal: BuildingPalette) => void,
): PixelRecipe {
  const W = tw * TILE_SIZE;
  const H = th * TILE_SIZE;
  const g = new Grid(W, H);

  const roofH = Math.max(6, round(H * 0.42));
  const topInset = round(W * 0.3);
  for (let ry = 0; ry < roofH; ry++) {
    const t = roofH === 1 ? 1 : ry / (roofH - 1);
    const inset = round(topInset * (1 - t));
    const xL = inset;
    const xR = W - 1 - inset;
    for (let x = xL; x <= xR; x++) g.set(x, ry, pal.roof);
    g.set(xL, ry, pal.roofLight);
    g.set(xR, ry, pal.outline);
  }
  for (let x = topInset; x <= W - 1 - topInset; x++) g.set(x, 0, pal.roofLight);
  for (let x = 0; x < W; x++) if (g.get(x, roofH - 1) === pal.roof) g.set(x, roofH - 1, pal.roofDark);
  for (let ry = 2; ry < roofH - 1; ry += 3) {
    for (let x = 0; x < W; x++) if (g.get(x, ry) === pal.roof) g.set(x, ry, pal.roofDark);
  }

  const wy0 = roofH;
  const inset = round(W * 0.08);
  const wx0 = inset;
  const wx1 = W - 1 - inset;
  g.fillRect(wx0, wy0, wx1 - wx0 + 1, H - wy0, pal.wall);
  g.vLine(wx0, wy0, H - wy0, pal.outline);
  g.vLine(wx1, wy0, H - wy0, pal.outline);
  g.hLine(wx0, H - 1, wx1 - wx0 + 1, pal.outline);
  g.vLine(wx0 + 1, wy0, H - wy0 - 1, pal.wallLight);
  g.hLine(wx0 + 1, wy0, wx1 - wx0 - 1, pal.wallLight);
  for (let sx = wx0 + 4; sx < wx1 - 1; sx += 5) {
    for (let sy = wy0 + 2; sy < H - 2; sy++) if (g.get(sx, sy) === pal.wall) g.set(sx, sy, pal.wallDark);
  }
  g.hLine(wx0 + round((wx1 - wx0) / 2), H - 1, round((wx1 - wx0) / 2), pal.outline);

  const winY = wy0 + 2;
  window3(g, wx0 + 2, winY, pal.glass, pal.outline);
  window3(g, wx1 - 4, winY, pal.glass, pal.outline);

  const dW = Math.max(4, round(W * 0.2));
  const dH = Math.max(6, round((H - wy0) * 0.55));
  const dx = round((W - dW) / 2);
  const dy = H - dH;
  g.fillRect(dx, dy, dW, dH, pal.door);
  g.rectOutline(dx, dy, dW, dH, pal.outline);
  g.set(dx + round(dW / 2), dy, pal.outline);
  g.set(dx + dW - 2, dy + round(dH / 2), "O");
  g.hLine(dx - 1, H - 1, dW + 2, pal.wallLight);

  accent?.(g, pal);
  return g.toRecipe(name);
}

export function chimney(g: Grid, pal: BuildingPalette, glow = false): void {
  const W = g.w;
  const cx = round(W * 0.66);
  const top = round(g.h * 0.06);
  g.fillRect(cx, top, 3, round(g.h * 0.3), pal.outline);
  g.fillRect(cx + 1, top, 1, round(g.h * 0.3), "W");
  if (glow) {
    g.set(cx, top - 1, "o");
    g.set(cx + 1, top - 1, "y");
    g.set(cx + 2, top - 1, "o");
  }
}

export function banner(g: Grid, x: number, y: number, color: string, pole = "#"): void {
  g.vLine(x, y, round(g.h * 0.34), pole);
  g.fillRect(x + 1, y + 1, 4, 5, color);
  g.set(x + 2, y + 6, color);
  g.set(x + 4, y + 6, color);
}
