import type { LoadedAtlasImage, PixelRect } from "@engine/core";
import { QUAD_ATLAS_ID, QUAD_FRAME } from "../quads";
import { ALL_RECIPES } from "./recipes";
import { rasterizeRecipe, packShelf, type PackItem } from "./rasterize";
import { MESH_OVERRIDES } from "./mesh";

export async function createCitadelSpriteAtlas(): Promise<LoadedAtlasImage> {
  const rasters = [...MESH_OVERRIDES.values(), ...ALL_RECIPES.map((r) => rasterizeRecipe(r))];

  const items: PackItem[] = [
    { name: QUAD_FRAME, width: 1, height: 1 },
    ...rasters.map((r) => ({ name: r.name, width: r.width, height: r.height })),
  ];
  const packed = packShelf(items);

  const canvas = document.createElement("canvas");
  canvas.width = packed.width;
  canvas.height = packed.height;
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("createCitadelSpriteAtlas: failed to acquire 2d context");

  const blit = (rgba: Uint8ClampedArray, w: number, h: number, x: number, y: number): void => {
    const img = ctx.createImageData(w, h);
    img.data.set(rgba);
    ctx.putImageData(img, x, y);
  };

  const frameRect = (frame: string): Readonly<PixelRect> => {
    const rect = packed.frames[frame];
    if (rect === undefined) throw new Error(`citadel sprite atlas: unknown frame ${frame}`);
    return rect;
  };

  const pxRect = frameRect(QUAD_FRAME);
  blit(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1, pxRect.x, pxRect.y);

  for (const r of rasters) {
    const rect = frameRect(r.name);
    blit(r.rgba, r.width, r.height, rect.x, rect.y);
  }

  const bitmap = await createImageBitmap(canvas);

  return {
    manifest: {
      id: QUAD_ATLAS_ID,
      imageUrl: "",
      width: packed.width,
      height: packed.height,
      frames: packed.frames,
    },
    bitmap,
    frameRect,
  };
}
