/**
 * Brief 14's before/after shots: MateQuest's own `drawBattle` paints the combat scene into a software surface, once
 * with today's recipes at the old scale (`before/`, copied from the commit before brief 14) and once with the
 * redrawn ones at the new scale, for every enemy, at 1280x800 and 390x844. Each PNG is before (left) beside after.
 *
 * The scene's sky top and ground bottom come from real screenshots: 24 and 676.1 at 1280x800 (brief 13's
 * measure), 24 and 448 at 390x844 (`real-phone-390x844-zmeu-after.png`, the bench's first combat turn). Run from the
 * repo root: `node_modules/.bin/tsx corpus/verify/2026-11-28-mathquest-creatures/shots.ts`.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { ATLAS_GAMES, type AtlasConfig, type AtlasRecipe } from "@tool/atlas-builder";
import { COMBAT_SPRITES } from "@mathquest/atlas-recipes";
import { drawBattle } from "../../../games/mathquest/client/src/ui/combat-screen";
import type { EnemySprite } from "@mathquest/sim-core";

const HERE = dirname(fileURLToPath(import.meta.url));
type Rgb = readonly [number, number, number];

const MATHQUEST = ATLAS_GAMES.find((g) => g.id === "mathquest") as AtlasConfig;
const rgbOf = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;

/** The first drawings' centre lines, for placing them as the old code did. */
const OLD_ANCHOR: Readonly<Record<string, number>> = {
  hero: 9,
  "enemy/dragon": 15,
  "enemy/balaur": 11,
  "enemy/strigoi": 9,
  "enemy/varcolac": 10,
  "enemy/capcaun": 14,
  "enemy/muma": 11,
};
const ENEMIES: readonly [EnemySprite, number][] = [
  ["dragon", 24],
  ["strigoi", 24],
  ["capcaun", 24],
  ["muma", 26],
  ["varcolac", 26],
  ["balaur", 26],
];
const VIEWS = [
  { w: 1280, h: 800, skyTop: 24, groundTop: 676.1 },
  { w: 390, h: 844, skyTop: 24, groundTop: 448 },
];

class Img {
  readonly data: Uint8Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.data = new Uint8Array(w * h * 3);
  }
  set(x: number, y: number, c: Rgb, alpha = 1): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const o = (y * this.w + x) * 3;
    for (let i = 0; i < 3; i++) {
      const d = this.data[o + i] as number;
      this.data[o + i] = Math.round((c[i] as number) * alpha + d * (1 - alpha));
    }
  }
  rect(x: number, y: number, w: number, h: number, c: Rgb, alpha = 1): void {
    for (let py = Math.ceil(y - 0.5); py < Math.ceil(y + h - 0.5); py++)
      for (let px = Math.ceil(x - 0.5); px < Math.ceil(x + w - 0.5); px++) this.set(px, py, c, alpha);
  }
  recipe(r: AtlasRecipe, x: number, y: number, k: number): void {
    r.pixels.forEach((row, ty) => {
      for (let tx = 0; tx < row.length; tx++) {
        const sw = MATHQUEST.swatches[row.charAt(tx)];
        if (sw === undefined || sw[3] === 0) continue;
        this.rect(x + tx * k, y + ty * k, k, k, [sw[0], sw[1], sw[2]]);
      }
    });
  }
  png(): Buffer {
    const png = new PNG({ width: this.w, height: this.h });
    for (let i = 0; i < this.w * this.h; i++) {
      png.data.set(this.data.subarray(i * 3, i * 3 + 3), i * 4);
      png.data[i * 4 + 3] = 255;
    }
    return PNG.sync.write(png);
  }
}

async function oldRecipe(frame: string): Promise<AtlasRecipe> {
  const file = join(HERE, "before", `${frame.split("/").pop() ?? frame}.ts`);
  return ((await import(file)) as { default: AtlasRecipe }).default;
}

/** One scene: today's frames (`before`) at `floor(u)`, or the redrawn ones as the client draws them. */
async function scene(view: (typeof VIEWS)[number], enemy: EnemySprite, hp: number, before: boolean): Promise<Img> {
  const img = new Img(view.w, view.h);
  const old = before ? new Map<string, AtlasRecipe>() : null;
  if (old) for (const f of ["hero", `enemy/${enemy}`]) old.set(f, await oldRecipe(f));
  const playH = view.groundTop - view.skyTop;
  const units: Record<string, number> = {
    hero: Math.max(2.4, (playH * 0.34) / 28),
    [`enemy/${enemy}`]: Math.max(2.4, (playH * 0.4) / 22) * (1 + (hp - 24) / 90),
  };
  const surface = {
    rect: (x: number, y: number, w: number, h: number, color: string, alpha?: number) =>
      img.rect(x, y, w, h, rgbOf(color), alpha ?? 1),
    sprite: (x: number, y: number, w: number, h: number, _atlas: string, frame: string) => {
      const meta = COMBAT_SPRITES[frame];
      const now = MATHQUEST.recipes.find((r) => r.name === frame);
      if (meta === undefined || now === undefined) throw new Error(`no frame ${frame}`);
      const k = w / meta.width;
      if (!old) return img.recipe(now, x, y, k);
      const cx = x + meta.anchorX * k;
      const base = y + h;
      const r = old.get(frame) as AtlasRecipe;
      const ko = Math.max(2, Math.floor(units[frame] as number));
      img.recipe(r, cx - (OLD_ANCHOR[frame] as number) * ko, base - r.pixels.length * ko, ko);
    },
  };
  drawBattle(surface as never, view.w, view.h, view.skyTop, view.groundTop, enemy, hp);
  return img;
}

mkdirSync(HERE, { recursive: true });
for (const view of VIEWS) {
  for (const [enemy, hp] of ENEMIES) {
    const [a, b] = [await scene(view, enemy, hp, true), await scene(view, enemy, hp, false)];
    const pair = new Img(view.w * 2 + 8, view.h);
    for (const [img, ox] of [
      [a, 0],
      [b, view.w + 8],
    ] as const)
      for (let y = 0; y < view.h; y++)
        for (let x = 0; x < view.w; x++) {
          const o = (y * view.w + x) * 3;
          pair.set(ox + x, y, [img.data[o] as number, img.data[o + 1] as number, img.data[o + 2] as number]);
        }
    writeFileSync(join(HERE, `${enemy}-${view.w}x${view.h}.png`), pair.png());
  }
}
console.log("wrote 12 before|after pairs");
