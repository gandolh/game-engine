import { ISO_HW, ISO_HH, ISO_HEIGHT_STEP, ISO_ART_SCALE, isoArtDims } from "../../iso";
import type { RasterizedRecipe } from "../rasterize";
import { MATERIALS, type Rgba, type FaceTones } from "./materials";
import { cross, dot, normalize, sub } from "./geometry";
import type { MeshModel, Vec3 } from "./types";

interface P2 {
  readonly x: number;
  readonly y: number;
}

const VIEWER: Vec3 = normalize([1, 1, 1]);
const SUN: Vec3 = normalize([0.3, 0.5, 0.9]);

function toneForNormal(n: Vec3, tones: FaceTones): Rgba {
  const b = dot(n, SUN);
  if (b >= 0.72) return tones.top;
  if (b >= 0.42) return tones.left;
  return tones.right;
}

function makeProjector(model: MeshModel): { W: number; H: number; project: (p: Vec3) => P2 } {
  const S = ISO_ART_SCALE;
  const dims = isoArtDims(model.footprintW, model.footprintD, model.heightTiles);
  const W = dims.width;
  const H = dims.height;
  const offX = model.footprintD * ISO_HW * S;
  const offY = H - (model.footprintW + model.footprintD) * ISO_HH * S;
  const project = (p: Vec3): P2 => ({
    x: (p[0] - p[1]) * ISO_HW * S + offX,
    y: (p[0] + p[1]) * ISO_HH * S - p[2] * ISO_HEIGHT_STEP * S + offY,
  });
  return { W, H, project };
}

function depthOf(p: Vec3): number {
  return p[0] + p[1] + p[2];
}

function edge(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  return (px - ax) * (by - ay) - (py - ay) * (bx - ax);
}

export function renderMeshModel(model: MeshModel): RasterizedRecipe {
  const { W, H, project } = makeProjector(model);
  const rgba = new Uint8ClampedArray(W * H * 4);
  const zbuf = new Float32Array(W * H).fill(-Infinity);
  const outlineBuf = new Int32Array(W * H).fill(-1);
  const depthBuf = zbuf;

  const { positions, tris } = model.mesh;

  for (const t of tris) {
    const v0 = positions[t.a],
      v1 = positions[t.b],
      v2 = positions[t.c];
    if (v0 === undefined || v1 === undefined || v2 === undefined) {
      throw new Error(`mesh "${model.name}": a triangle points past its ${positions.length} vertices`);
    }
    const n = cross(sub(v1, v0), sub(v2, v0));
    if (dot(n, VIEWER) <= 0) continue;
    const tones = MATERIALS[t.material];
    const fill = tones.emissive ? tones.top : toneForNormal(normalize(n), tones);
    const packedOutline = (tones.outline[0] << 16) | (tones.outline[1] << 8) | tones.outline[2];

    const s0 = project(v0),
      s1 = project(v1),
      s2 = project(v2);
    const d0 = depthOf(v0),
      d1 = depthOf(v1),
      d2 = depthOf(v2);

    const minX = Math.max(0, Math.floor(Math.min(s0.x, s1.x, s2.x)));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(s0.x, s1.x, s2.x)));
    const minY = Math.max(0, Math.floor(Math.min(s0.y, s1.y, s2.y)));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(s0.y, s1.y, s2.y)));

    const area = edge(s0.x, s0.y, s1.x, s1.y, s2.x, s2.y);
    if (area === 0) continue;
    const inv = 1 / area;

    for (let py = minY; py <= maxY; py++) {
      const yc = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const xc = px + 0.5;
        const w0 = edge(s1.x, s1.y, s2.x, s2.y, xc, yc);
        const w1 = edge(s2.x, s2.y, s0.x, s0.y, xc, yc);
        const w2 = edge(s0.x, s0.y, s1.x, s1.y, xc, yc);
        const b0 = w0 * inv,
          b1 = w1 * inv,
          b2 = w2 * inv;
        if (b0 < 0 || b1 < 0 || b2 < 0) continue;
        const depth = b0 * d0 + b1 * d1 + b2 * d2;
        const idx = py * W + px;
        if (depth <= (zbuf[idx] ?? -Infinity)) continue;
        zbuf[idx] = depth;
        const o = idx * 4;
        rgba[o] = fill[0];
        rgba[o + 1] = fill[1];
        rgba[o + 2] = fill[2];
        rgba[o + 3] = 255;
        outlineBuf[idx] = packedOutline;
      }
    }
  }

  outlinePass(rgba, zbuf, depthBuf, outlineBuf, W, H);
  return { name: model.name, width: W, height: H, rgba };
}

function outlinePass(
  rgba: Uint8ClampedArray,
  zbuf: Float32Array,
  depth: Float32Array,
  outlineBuf: Int32Array,
  W: number,
  H: number,
): void {
  const CREASE = 0.9;
  const isEdge = (x: number, y: number): boolean => {
    const idx = y * W + x;
    if (rgba[idx * 4 + 3] === 0) return false;
    const d = depth[idx] ?? -Infinity;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx,
        ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) return true;
      const ni = ny * W + nx;
      if (rgba[ni * 4 + 3] === 0) return true;
      if (d - (zbuf[ni] ?? -Infinity) > CREASE) return true;
    }
    return false;
  };
  const edges: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isEdge(x, y)) edges.push(y * W + x);
  for (const idx of edges) {
    const packed = outlineBuf[idx] ?? -1;
    if (packed < 0) continue;
    const o = idx * 4;
    rgba[o] = (packed >> 16) & 0xff;
    rgba[o + 1] = (packed >> 8) & 0xff;
    rgba[o + 2] = packed & 0xff;
    rgba[o + 3] = 255;
  }
}
