/**
 * Brief 33's inventory: the 190 Farm recipes in scope, which batch each goes in, how `pixel-draw` draws it and the
 * one-line subject it is drawn from. `make-scripts.ts` writes the batch scripts and `inventory.md` from this file,
 * and `sheet.ts` lays out its sheets in this order, so the numbers match everywhere.
 *
 * In scope: every recipe in `games/farm/atlas-recipes/src/assets/` outside `tile/` and `debug/`.
 */
import { BASE_RECIPES, type PixelRecipe } from "@farm/atlas-recipes";
import { SUBJECTS } from "./subjects";

export const BATCHES = [
  { id: 1, slug: "crops", title: "Crops", prefixes: ["crop/"] },
  { id: 2, slug: "items", title: "Tools, fish and indicators", prefixes: ["tool/", "fish/", "indicator/"] },
  { id: 3, slug: "decorations", title: "Decorations", prefixes: ["decoration/"] },
  { id: 4, slug: "structures", title: "Structures", prefixes: ["structure/"] },
] as const;
export type BatchId = (typeof BATCHES)[number]["id"];

/**
 * Clips whose first frame `pixel-draw` draws and whose later frames the builder derives from it (brief 33, step 3).
 * The declared clips are in `animations.ts`; the a/b pairs below them are picked by name in the client
 * (`water-decor.ts`, `fish-decor.ts`) and `WATERFALL_FRAMES` in `frames.ts`.
 */
export const CLIPS: readonly (readonly string[])[] = [
  ["structure/forge-fire-a", "structure/forge-fire-b", "structure/forge-fire-c"],
  ["structure/forge-smoke-a", "structure/forge-smoke-b", "structure/forge-smoke-c"],
  ["structure/campfire-a", "structure/campfire-b", "structure/campfire-c"],
  ["structure/weather-beacon-a", "structure/weather-beacon-b"],
  ["structure/fishing-spot", "structure/fishing-spot-b", "structure/fishing-spot-c"],
  ["structure/waterfall-a", "structure/waterfall-b", "structure/waterfall-c"],
  ["decoration/bird-a", "decoration/bird-b"],
  ["decoration/duck-a", "decoration/duck-b"],
  ["decoration/turtle-a", "decoration/turtle-b"],
  ["decoration/jelly-a", "decoration/jelly-b"],
  ["decoration/kelp-a", "decoration/kelp-b"],
  ["decoration/fish-blue-a", "decoration/fish-blue-b"],
  ["decoration/fish-clown-a", "decoration/fish-clown-b"],
  ["decoration/fish-green-a", "decoration/fish-green-b"],
  ["decoration/fish-yellow-a", "decoration/fish-yellow-b"],
];

/** `pixel-draw` draws square frames of 8 to 48 px (sprite-gen's docs), so a recipe 64 px tall can't be drawn. */
export const MAX_DRAW_SIZE = 48;

/** Recipes kept as they are, before any run, with the reason. */
const KEPT: Record<string, string> = {
  "indicator/hpbar-bg":
    "a flat fill the health bar stretches to 14x3 px (snapshot-sprites.ts), so a drawing would be squashed away",
  "indicator/hpbar-fill":
    "a flat fill the health bar stretches to its health fraction of 14x3 px (snapshot-sprites.ts), so a drawing would be squashed away",
};

/**
 * `--kind icon` for the items and the icons that float on their own; everything else stands on the ground. Crops are
 * items too: the seed and the ripe stage are the hotbar and inventory frames (`items.ts`), and the growing stage
 * takes the same kind so a crop's stages are drawn alike.
 */
const ICON_PREFIXES = ["crop/", "tool/", "fish/", "indicator/"];

export interface Entry {
  readonly no: number;
  readonly name: string;
  readonly batch: BatchId;
  readonly width: number;
  readonly height: number;
  /** `--size`: 16, or the recipe's larger side. */
  readonly drawSize: number;
  readonly kind: "icon" | "sprite";
  /** The clip's first frame, for a later frame the builder derives. */
  readonly derivedFrom: string | undefined;
  /** True when the first frame of a clip. */
  readonly animated: boolean;
  /** Why the recipe isn't in a batch script, when it isn't (a derived frame says so through `derivedFrom`). */
  readonly notDrawn: string | undefined;
  readonly subject: string;
  /** The opaque pixels' box in today's recipe: columns x0-x1, rows y0-y1. */
  readonly box: { x0: number; x1: number; y0: number; y1: number } | undefined;
  readonly recipe: PixelRecipe;
}

const widthOf = (r: PixelRecipe): number => r.width ?? r.pixels[0]?.length ?? r.size;
const heightOf = (r: PixelRecipe): number => r.height ?? r.pixels.length;

function boxOf(r: PixelRecipe): Entry["box"] {
  let x0 = Infinity,
    x1 = -1,
    y0 = Infinity,
    y1 = -1;
  r.pixels.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ".") continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  });
  return x1 < 0 ? undefined : { x0, x1, y0, y1 };
}

const batchOf = (name: string): BatchId => {
  const b = BATCHES.find((batch) => batch.prefixes.some((p) => name.startsWith(p)));
  if (b === undefined) throw new Error(`${name}: no batch`);
  return b.id;
};

const inScope = (r: PixelRecipe): boolean => !r.name.startsWith("tile/") && !r.name.startsWith("debug/");

function build(): Entry[] {
  const recipes = BASE_RECIPES.filter(inScope).sort(
    (a, b) => batchOf(a.name) - batchOf(b.name) || a.name.localeCompare(b.name),
  );
  const firstOf = new Map<string, string>();
  const firsts = new Set<string>();
  for (const clip of CLIPS) {
    const [first, ...rest] = clip;
    if (first === undefined) continue;
    firsts.add(first);
    for (const frame of rest) firstOf.set(frame, first);
  }
  const names = new Set(recipes.map((r) => r.name));
  for (const clip of CLIPS) for (const f of clip) if (!names.has(f)) throw new Error(`clip frame ${f}: no recipe`);

  return recipes.map((recipe, i) => {
    const width = widthOf(recipe);
    const height = heightOf(recipe);
    const drawSize = Math.max(16, width, height);
    const derivedFrom = firstOf.get(recipe.name);
    const notDrawn =
      derivedFrom !== undefined
        ? undefined
        : (KEPT[recipe.name] ??
          (drawSize > MAX_DRAW_SIZE
            ? `${width}x${height}: its ${drawSize} px side is past pixel-draw's ${MAX_DRAW_SIZE} px limit, so it keeps today's recipe`
            : undefined));
    return {
      no: i + 1,
      name: recipe.name,
      batch: batchOf(recipe.name),
      width,
      height,
      drawSize,
      kind: ICON_PREFIXES.some((p) => recipe.name.startsWith(p)) ? "icon" : "sprite",
      derivedFrom,
      animated: firsts.has(recipe.name),
      notDrawn,
      subject: SUBJECTS[recipe.name] ?? "",
      box: boxOf(recipe),
      recipe,
    };
  });
}

export const ENTRIES: readonly Entry[] = build();
