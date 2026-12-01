import { readFileSync } from "node:fs";
import { findRecipe, recipeFile, recipeHeightOf, recipeWidthOf } from "@tool/recipe-export";
import type { AtlasConfig } from "@tool/atlas-builder";
import { readPngGrid } from "./png";

const ROW = /^(\s*")([^"]*)(",?\s*)$/;

function pixelRows(lines: readonly string[], frame: string): { at: number; text: string }[] {
  const start = lines.findIndex((l) => /^\s*pixels:\s*\[\s*$/.test(l));
  if (start < 0) throw new Error(`${frame}: the recipe file has no "pixels: [" line to replace`);
  const rows: { at: number; text: string }[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] as string;
    if (/^\s*\],?\s*$/.test(line)) return rows;
    const m = ROW.exec(line);
    if (!m) throw new Error(`${frame}: line ${i + 1} is not one quoted row: ${line.trim()}`);
    rows.push({ at: i, text: m[2] as string });
  }
  throw new Error(`${frame}: the "pixels: [" block has no closing "]"`);
}

export function importRecipeText(config: AtlasConfig, frame: string, png: Buffer, template: string): string {
  const recipe = findRecipe(config, frame);
  if (!template.includes(`name: "${frame}"`)) throw new Error(`${frame}: the template file is not this frame's`);
  const lines = template.split("\n");
  const rows = pixelRows(lines, frame);
  const grid = readPngGrid(
    config,
    png,
    rows.map((r) => r.text),
  );
  const w = recipeWidthOf(recipe);
  const h = recipeHeightOf(recipe);
  if (grid.width !== w || grid.height !== h) {
    throw new Error(`${frame}: the PNG is ${grid.width}x${grid.height}, the recipe is ${w}x${h}`);
  }
  if (rows.length !== h) throw new Error(`${frame}: the file has ${rows.length} rows, the recipe is ${h} high`);
  rows.forEach((r, i) => {
    const m = ROW.exec(lines[r.at] as string) as RegExpExecArray;
    lines[r.at] = `${m[1]}${grid.rows[i]}${m[3]}`;
  });
  return lines.join("\n");
}

export function importRecipe(config: AtlasConfig, frame: string, png: Buffer): string {
  const file = recipeFile(config, frame);
  if (!file) throw new Error(`${frame}: generated in code (no recipe file), so a PNG cannot be imported back`);
  return importRecipeText(config, frame, png, readFileSync(file, "utf8"));
}
