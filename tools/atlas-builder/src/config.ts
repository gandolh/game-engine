import type { AnimationDeclaration } from "@engine/core/animation";
import { EDG32, RESURRECT64 } from "@engine/core/render";

export interface AtlasRecipe {
  name: string;
  size: number;
  width?: number;
  height?: number;
  pixels: readonly string[];
}

export type Rgba = readonly [number, number, number, number];

export type RecipeRule = "lone-pixel" | "corners" | "floor-row" | "height";

export interface RecipeAllowance {
  frame: string;
  rule: RecipeRule;
  reason: string;
}

export interface CursorConfig {
  outDir: string;
  scale: number;
  include(frame: string): boolean;
}

export interface AtlasConfig {
  id: string;
  recipes: readonly AtlasRecipe[];
  sheetOf(frame: string): string;
  sheetOrder: readonly string[];
  swatches: Readonly<Record<string, Rgba>>;
  palette: EnginePaletteName | { name: string; colors: readonly string[] };
  hashInputs(sheetId: string, recipes: readonly AtlasRecipe[]): readonly string[];
  outDir: string;
  urlBase: string;
  recipeCheckAllowlist?: readonly RecipeAllowance[];
  animations?: readonly AnimationDeclaration[];
  cursors?: CursorConfig;
}

const ENGINE_PALETTES = { EDG32, RESURRECT64 } as const;
type EnginePaletteName = keyof typeof ENGINE_PALETTES;

function paletteOf(config: AtlasConfig): { name: string; colors: readonly string[] } {
  if (typeof config.palette === "string") return { name: config.palette, colors: ENGINE_PALETTES[config.palette] };
  return config.palette;
}

export function recipeWidth(r: AtlasRecipe): number {
  return r.width ?? r.size;
}

export function recipeHeight(r: AtlasRecipe): number {
  return r.height ?? r.size;
}

function hex(rgba: Rgba): string {
  return "#" + [rgba[0], rgba[1], rgba[2]].map((n) => n.toString(16).padStart(2, "0")).join("");
}

export function checkSwatches(config: AtlasConfig): void {
  const scope = paletteOf(config);
  const palette = new Set(scope.colors.map((c) => c.toLowerCase()));
  const problems: string[] = [];
  for (const recipe of config.recipes) {
    const seen = new Set<string>();
    for (const row of recipe.pixels) {
      for (const ch of row) {
        if (seen.has(ch)) continue;
        seen.add(ch);
        const rgba = config.swatches[ch];
        if (rgba === undefined) {
          problems.push(`recipe "${recipe.name}": character "${ch}" has no swatch`);
        } else if (rgba[3] !== 0 && !palette.has(hex(rgba))) {
          problems.push(`recipe "${recipe.name}": character "${ch}" is ${hex(rgba)}, not in ${scope.name}`);
        }
      }
    }
  }
  if (problems.length > 0) {
    throw new Error(`atlas-builder [${config.id}]: off-palette recipes\n  ${problems.join("\n  ")}`);
  }
}

export function checkAnimations(config: AtlasConfig): void {
  const frames = new Set(config.recipes.map((r) => r.name));
  const names = new Set<string>();
  const problems: string[] = [];
  for (const a of config.animations ?? []) {
    if (names.has(a.name)) problems.push(`animation "${a.name}": declared twice`);
    names.add(a.name);
    if (a.frames.length === 0) problems.push(`animation "${a.name}": no frames`);
    for (const f of a.frames) {
      if (!frames.has(f)) problems.push(`animation "${a.name}": frame "${f}" is not in the set`);
    }
    const durations = typeof a.frameDurationMs === "number" ? [a.frameDurationMs] : a.frameDurationMs;
    if (typeof a.frameDurationMs !== "number" && durations.length !== a.frames.length) {
      problems.push(`animation "${a.name}": ${durations.length} durations for ${a.frames.length} frames`);
    }
    if (durations.some((d) => !(d > 0) || !Number.isFinite(d))) {
      problems.push(`animation "${a.name}": a duration is not a positive number`);
    }
    if (a.frames.every((f) => frames.has(f)) && new Set(a.frames.map((f) => config.sheetOf(f))).size > 1) {
      problems.push(`animation "${a.name}": frames are on more than one sheet`);
    }
  }
  if (problems.length > 0) {
    throw new Error(`atlas-builder [${config.id}]: bad animations\n  ${problems.join("\n  ")}`);
  }
}
