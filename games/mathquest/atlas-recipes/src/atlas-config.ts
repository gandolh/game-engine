import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RECIPES } from "./index";
import { SWATCH } from "./palette";
import { RECIPE_CHECK_ALLOWLIST } from "./recipe-check-allowlist";
import type { PixelRecipe } from "./types";

const SRC_DIR = dirname(fileURLToPath(import.meta.url));

export const ATLAS_CONFIG = {
  id: "mathquest",
  recipes: RECIPES,
  sheetOf: (): string => "combat",
  sheetOrder: ["combat"],
  swatches: SWATCH,
  palette: "RESURRECT64" as const,
  hashInputs(_sheetId: string, recipes: readonly PixelRecipe[]): string[] {
    const assets = recipes.map((r) => resolve(SRC_DIR, "assets", ...r.name.split("/")) + ".ts").sort();
    return [
      resolve(SRC_DIR, "palette.ts"),
      resolve(SRC_DIR, "types.ts"),
      resolve(SRC_DIR, "assets", "index.ts"),
      ...assets,
    ];
  },
  outDir: resolve(SRC_DIR, "..", "..", "client", "public", "atlas"),
  urlBase: "/atlas/",
  recipeCheckAllowlist: RECIPE_CHECK_ALLOWLIST,
};
