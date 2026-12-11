import type { AtlasManifest } from "@engine/core/assets";
import { EDG, rgbOf } from "@engine/core/render";
import { ICONS, ICON_SIZE, allIconNames } from "./icons";
import { PAINTED_SHADES, shadeIndexOf, validateIconRecipe, type IconRecipe, type PaintedShade } from "./recipe";

/**
 * Deterministic icon baking for `@engine/ui` — the icon-pipeline analogue of the font bake
 * (`../text/font.ts`): a code-literal recipe table → a pure bake → an `AtlasManifest` + RGBA
 * buffer, uploaded once via `./icon-atlas` into a `LoadedAtlasImage` the renderer's
 * textured-quad path can blit + tint.
 *
 * ## Ramp/tinting mechanism: THREE 1-bit mask sub-frames per icon (not a packed-channel frame)
 *
 * `RendererLike.pushUI`'s `UIQuad.color` is a single **multiplicative tint** applied to a whole
 * textured quad (see `engine/core/src/render/ui-draw.ts`'s `drawUIQuad`: `multiply` composited
 * against the quad's own colour, exactly how `drawText` tints a white/alpha glyph mask). There is
 * no per-pixel/per-channel tint path in either backend — a quad gets exactly one colour. A 3-tone
 * icon therefore cannot be "one frame, one draw call" without a renderer change (option (a) in the
 * brief, e.g. stashing the shade index in a colour channel) — that would need new shader/Canvas2D
 * compositing code in `@engine/core`, which this wave does not touch.
 *
 * So each icon bakes to **three independent white/alpha masks**, one per shade
 * (`frameNameForIcon(name, 1|2|3)`), each containing only the pixels at that shade. The widget
 * (`../widget/render.ts`) draws an icon as three stacked `UIQuad`s at the same rect, one per ramp
 * colour — since the three masks are pixel-disjoint (every source pixel is exactly one shade or
 * transparent), the three draws never blend into each other; they just union into the final
 * three-tone icon. This needs zero renderer changes, reuses the exact tint path text already
 * proves out, and keeps the bake byte-identical/deterministic like the font bake. The cost is 3x
 * the draw calls and 3x the atlas frames per icon versus option (a) — for a HUD set of a few dozen 16x16 icons
 * that's negligible (a few dozen tiny quads a frame, same order as a button's glyph run).
 */

/** Frame name for one shade of one icon in the baked atlas. */
export function frameNameForIcon(name: string, shade: PaintedShade): string {
  return `icon-${name}-${shade}`;
}

/** Shared atlas id every baked icon frame lives on (one atlas for the whole icon set). */
export const ICON_ATLAS_ID = "ui-icons";

/**
 * The widest the baked raster may be. WebGL2 guarantees a `MAX_TEXTURE_SIZE` of only 2048, so the atlas wraps into
 * rows of whole cells no wider than this rather than growing into one long strip.
 */
export const ICON_ATLAS_MAX_WIDTH = 2048;

/** A baked icon set: the raw RGBA raster + the atlas manifest describing its shade frames. */
export interface BakedIconAtlas {
  readonly manifest: AtlasManifest;
  /** Tightly-packed RGBA8 (width*height*4) pixel buffer. White where a shade's mask is lit. */
  readonly rgba: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

/**
 * Deterministically bake `icons` (default the full built-in {@link ICONS} registry) into an
 * RGBA raster + manifest: three `ICON_SIZE x ICON_SIZE` mask frames per icon (dark/mid/light,
 * see the module doc), packed left-to-right in icon-name order (sorted, so the layout never
 * depends on object key insertion order) into rows no wider than {@link ICON_ATLAS_MAX_WIDTH}. Pure — same input always yields a
 * byte-identical buffer; there is no runtime asset file and no platform rasterizer involved.
 */
export function bakeIconAtlas(icons: Readonly<Record<string, IconRecipe>> = ICONS): BakedIconAtlas {
  const names = icons === ICONS ? allIconNames() : Object.keys(icons).sort();
  const cols = names.length * PAINTED_SHADES.length;
  const perRow = Math.max(1, Math.floor(ICON_ATLAS_MAX_WIDTH / ICON_SIZE));
  const width = Math.min(cols, perRow) * ICON_SIZE;
  const height = Math.max(1, Math.ceil(cols / perRow)) * ICON_SIZE;
  const rgba = new Uint8ClampedArray(width * height * 4);

  const [wr, wg, wb] = rgbOf(EDG.white);

  const frames: AtlasManifest["frames"] = {};
  let col = 0;
  for (const name of names) {
    const recipe = icons[name];
    if (recipe === undefined) throw new Error(`icon "${name}" has no recipe`);
    validateIconRecipe(recipe);
    for (const shade of PAINTED_SHADES) {
      const cellX = (col % perRow) * ICON_SIZE;
      const cellY = Math.floor(col / perRow) * ICON_SIZE;
      for (const [y, row] of recipe.pixels.entries()) {
        for (let x = 0; x < recipe.width; x += 1) {
          if (shadeIndexOf(recipe, row.charAt(x)) !== shade) continue;
          const px = cellX + x;
          const o = ((cellY + y) * width + px) * 4;
          rgba[o] = wr;
          rgba[o + 1] = wg;
          rgba[o + 2] = wb;
          rgba[o + 3] = 255;
        }
      }
      frames[frameNameForIcon(name, shade)] = { x: cellX, y: cellY, w: ICON_SIZE, h: ICON_SIZE };
      col += 1;
    }
  }

  const manifest: AtlasManifest = {
    id: ICON_ATLAS_ID,
    imageUrl: "",
    width,
    height,
    frames,
  };

  return { manifest, rgba, width, height };
}
