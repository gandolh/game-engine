import { TILE_SIZE } from "@citadel/sim-core";
import type { BuildingSnapshot } from "@citadel/sim-core";
import { CITADEL_PAL as EDG } from "./citadel-palette";
import { packTint } from "./quads";
import type { QuadSpec } from "./quads";
import { tileKey } from "./autotile";

export interface Cluster {
  members: BuildingSnapshot[];
  minTx: number;
  minTy: number;
  maxTx: number;
  maxTy: number;
  tiles: Set<number>;
}

export function clusterBuildings(buildings: readonly BuildingSnapshot[], type = "house"): Cluster[] {
  const subjects = buildings.filter((b) => b.type === type);

  const tileOwner = new Map<number, number>();
  for (const [i, b] of subjects.entries()) {
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        tileOwner.set(tileKey(b.x + dx, b.y + dy), i);
      }
    }
  }

  const seen = new Array<boolean>(subjects.length).fill(false);
  const clusters: Cluster[] = [];

  for (let start = 0; start < subjects.length; start++) {
    if (seen[start]) continue;
    const queue = [start];
    seen[start] = true;
    const members: BuildingSnapshot[] = [];
    const tiles = new Set<number>();
    let minTx = Infinity;
    let minTy = Infinity;
    let maxTx = -Infinity;
    let maxTy = -Infinity;

    for (let idx = queue.pop(); idx !== undefined; idx = queue.pop()) {
      const b = subjects[idx];
      if (b === undefined) continue;
      members.push(b);
      minTx = Math.min(minTx, b.x);
      minTy = Math.min(minTy, b.y);
      maxTx = Math.max(maxTx, b.x + b.w);
      maxTy = Math.max(maxTy, b.y + b.h);
      for (let dy = 0; dy < b.h; dy++) {
        for (let dx = 0; dx < b.w; dx++) {
          const tx = b.x + dx;
          const ty = b.y + dy;
          tiles.add(tileKey(tx, ty));
          const neighbours = [tileKey(tx, ty - 1), tileKey(tx + 1, ty), tileKey(tx, ty + 1), tileKey(tx - 1, ty)];
          for (const nk of neighbours) {
            const owner = tileOwner.get(nk);
            if (owner !== undefined && !seen[owner]) {
              seen[owner] = true;
              queue.push(owner);
            }
          }
        }
      }
    }

    clusters.push({ members, tiles, minTx, minTy, maxTx, maxTy });
  }
  return clusters;
}

export function clusterBorderQuads(cluster: Cluster): QuadSpec[] {
  if (cluster.members.length < 2) return [];

  const bx = cluster.minTx * TILE_SIZE;
  const by = cluster.minTy * TILE_SIZE;
  const bw = (cluster.maxTx - cluster.minTx) * TILE_SIZE;
  const bh = (cluster.maxTy - cluster.minTy) * TILE_SIZE;
  const border = packTint(EDG.woodDark, Math.round(0xff * 0.5));
  const t = Math.max(1, TILE_SIZE * 0.1);
  return [
    { x: bx, y: by, width: bw, height: t, tintRgba: border },
    { x: bx, y: by + bh - t, width: bw, height: t, tintRgba: border },
    { x: bx, y: by, width: t, height: bh, tintRgba: border },
    { x: bx + bw - t, y: by, width: t, height: bh, tintRgba: border },
  ];
}
