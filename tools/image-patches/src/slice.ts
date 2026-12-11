import { PNG } from "pngjs";
import { DEFAULT_PATCH_SIZE, slicePatches } from "@engine/core/render";
import type { PatchManifest } from "@engine/core/render";

export interface PatchFile {
  readonly file: string;
  readonly png: PNG;
}

export function slicePng(source: PNG, size = DEFAULT_PATCH_SIZE): { manifest: PatchManifest; files: PatchFile[] } {
  const rects = slicePatches(source.width, source.height, size);
  const fileOf = (r: (typeof rects)[number]): string => `patch-${r.col}-${r.row}.png`;
  const files: PatchFile[] = rects.map((r) => {
    const png = new PNG({ width: r.w, height: r.h });
    PNG.bitblt(source, png, r.x, r.y, r.w, r.h, 0, 0);
    return { file: fileOf(r), png };
  });
  const manifest: PatchManifest = {
    version: 1,
    width: source.width,
    height: source.height,
    patchSize: size,
    patches: rects.map((r) => ({ file: fileOf(r), x: r.x, y: r.y, w: r.w, h: r.h })),
  };
  return { manifest, files };
}
