import type { PathfinderGrid } from "@engine/core";

interface PathPoint {
  x: number;
  y: number;
}

const STEPS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

export class JsPathfinder {
  findPath(grid: PathfinderGrid, start: PathPoint, end: PathPoint): PathPoint[] {
    const { cells, width, height } = grid;

    const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;
    const isWalkable = (x: number, y: number) => inBounds(x, y) && cells[y * width + x] === 0;

    if (!isWalkable(start.x, start.y) || !isWalkable(end.x, end.y)) return [];
    if (start.x === end.x && start.y === end.y) return [{ x: start.x, y: start.y }];

    const size = width * height;
    const visited = new Uint8Array(size);
    const parent = new Int32Array(size).fill(-1);

    const queue: number[] = [];
    const startIdx = start.y * width + start.x;
    const endIdx = end.y * width + end.x;
    visited[startIdx] = 1;
    queue.push(startIdx);

    let found = false;

    for (const cur of queue) {
      if (cur === endIdx) {
        found = true;
        break;
      }

      const cx = cur % width;
      const cy = Math.floor(cur / width);

      for (const [dx, dy] of STEPS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!inBounds(nx, ny)) continue;
        const ni = ny * width + nx;
        if (visited[ni] || !isWalkable(nx, ny)) continue;
        visited[ni] = 1;
        parent[ni] = cur;
        queue.push(ni);
      }
    }

    if (!found) return [];

    const path: PathPoint[] = [];
    let cur = endIdx;
    while (cur !== -1) {
      path.push({ x: cur % width, y: Math.floor(cur / width) });
      cur = parent[cur] ?? -1;
    }
    path.reverse();
    return path;
  }
}
