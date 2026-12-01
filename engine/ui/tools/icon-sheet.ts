import { ICONS, ICON_SIZE } from "../src/icon/icons";
import type { IconRecipe } from "../src/icon/recipe";

const GLYPH: Readonly<Record<string, string>> = { ".": "·", "1": "█", "2": "▓", "3": "░" };

function block(recipe: IconRecipe): string[] {
  const rows = recipe.pixels.map((r) => [...r].map((c) => GLYPH[c] ?? "?").join(""));
  const head = recipe.name.slice(0, ICON_SIZE).padEnd(ICON_SIZE, " ");
  return [head, ...rows];
}

function sheet(recipes: readonly IconRecipe[], perRow: number): string {
  const out: string[] = [];
  for (let i = 0; i < recipes.length; i += perRow) {
    const group = recipes.slice(i, i + perRow).map(block);
    const height = Math.max(...group.map((g) => g.length));
    for (let r = 0; r < height; r += 1) {
      out.push(group.map((g) => (g[r] ?? "").padEnd(ICON_SIZE + 2, " ")).join(" "));
    }
    out.push("");
  }
  return out.join("\n");
}

const filter = process.argv[2];
const all = Object.values(ICONS).filter((r) => filter === undefined || r.name.includes(filter));
if (all.length === 0) {
  console.error(`no icons match "${filter ?? ""}"`);
  process.exit(1);
}
console.log(sheet(all, 6));
console.log(`${all.length} icon(s) at ${ICON_SIZE}x${ICON_SIZE}`);
