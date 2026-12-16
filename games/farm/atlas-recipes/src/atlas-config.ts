import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FARM_ANIMATIONS } from "./animations";
import { SWATCH } from "./palette";
import { RECIPE_CHECK_ALLOWLIST } from "./recipe-check-allowlist";
import { RECIPES } from "./index";
import { frameToSheetId } from "./sheet-map";
import type { PixelRecipe } from "./types";

const SRC_DIR = dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = resolve(SRC_DIR, "assets");

const SHEETS_WITH_GENERATED: ReadonlySet<string> = new Set(["characters", "buildings", "terrain", "items-ui"]);

const HOTBAR_ITEM_FRAME = /^(tool\/[^/]+|crop\/[^/]+\/(seed|mature)|fish\/[^/]+|product\/[^/]+|fruit\/[^/]+)$/;

function assetFileFor(name: string): string | null {
  const file = resolve(ASSETS_DIR, ...name.split("/")) + ".ts";
  return existsSync(file) ? file : null;
}

export const ATLAS_CONFIG = {
  id: "farm",
  recipes: RECIPES,
  sheetOf: frameToSheetId,
  sheetOrder: ["characters", "buildings", "terrain", "crops", "props", "items-ui"],
  swatches: SWATCH,
  palette: "EDG32" as const,
  hashInputs(sheetId: string, sheetRecipes: readonly PixelRecipe[]): string[] {
    const assets = sheetRecipes.map((r) => assetFileFor(r.name)).filter((f): f is string => f !== null);
    assets.sort();
    const generated = SHEETS_WITH_GENERATED.has(sheetId)
      ? [resolve(SRC_DIR, "index.ts"), resolve(SRC_DIR, "templates.ts")]
      : [];
    return [
      resolve(SRC_DIR, "palette.ts"),
      resolve(SRC_DIR, "sheet-map.ts"),
      resolve(SRC_DIR, "types.ts"),
      ...assets,
      ...generated,
    ];
  },
  outDir: resolve(SRC_DIR, "..", "..", "client", "public", "atlas"),
  urlBase: "/atlas/",
  recipeCheckAllowlist: RECIPE_CHECK_ALLOWLIST,
  animations: FARM_ANIMATIONS,
  cursors: {
    outDir: resolve(SRC_DIR, "..", "..", "client", "public", "cursors"),
    scale: 2,
    include: (frame: string) => HOTBAR_ITEM_FRAME.test(frame),
  },
};
