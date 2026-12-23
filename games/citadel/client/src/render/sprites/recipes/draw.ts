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

  fillRect(x: number, y: number, w: number, h: number, ch: string): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, ch);
  }

  hLine(x: number, y: number, len: number, ch: string): void {
    for (let i = 0; i < len; i++) this.set(x + i, y, ch);
  }

  vLine(x: number, y: number, len: number, ch: string): void {
    for (let i = 0; i < len; i++) this.set(x, y + i, ch);
  }

  toRecipe(name: string): PixelRecipe {
    const rows: string[] = [];
    for (let y = 0; y < this.h; y++) {
      rows.push(this.cells.slice(y * this.w, y * this.w + this.w).join(""));
    }
    return { name, width: this.w, height: this.h, pixels: rows };
  }
}
