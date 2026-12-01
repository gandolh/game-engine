import { quad, type Mesh } from "@engine/core/render3d";
import { GRID_SIZE } from "@hollow/sim-core/world";
import { groundHeightAt } from "./terrain";

export const TERRITORY_TINT_Z_OFFSET = 0.03;

export function buildGroundMesh(size: number = GRID_SIZE): Mesh {
  const cols = size + 1;
  const positions: [number, number, number][] = [];
  for (let gy = 0; gy <= size; gy++) {
    for (let gx = 0; gx <= size; gx++) {
      positions.push([gx, gy, groundHeightAt(gx, gy)]);
    }
  }
  const index = (gx: number, gy: number): number => gy * cols + gx;

  const tris: { a: number; b: number; c: number; material: string }[] = [];
  for (let gy = 0; gy < size; gy++) {
    for (let gx = 0; gx < size; gx++) {
      const a = index(gx, gy);
      const b = index(gx + 1, gy);
      const c = index(gx + 1, gy + 1);
      const d = index(gx, gy + 1);
      tris.push({ a, b, c, material: "grass" });
      tris.push({ a, b: c, c: d, material: "grass" });
    }
  }
  return { positions, tris };
}

export function buildTerritoryTileMesh(materialKey: string): Mesh {
  return quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], materialKey);
}
