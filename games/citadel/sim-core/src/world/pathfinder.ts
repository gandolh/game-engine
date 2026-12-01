export interface PathNode {
  x: number;
  y: number;
}

const NEIGHBORS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

let scratchPrev = new Uint32Array(0);
let scratchStamp = new Uint32Array(0);
let scratchTotal = 0;
let scratchGen = 0;

function nextGeneration(total: number): { prev: Uint32Array; stamp: Uint32Array; gen: number } {
  if (scratchTotal !== total) {
    scratchPrev = new Uint32Array(total);
    scratchStamp = new Uint32Array(total);
    scratchTotal = total;
    scratchGen = 0;
  }
  scratchGen++;
  if (scratchGen >= 0xffffffff) {
    scratchStamp.fill(0);
    scratchGen = 1;
  }
  return { prev: scratchPrev, stamp: scratchStamp, gen: scratchGen };
}

export function bfsPath(
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  walkable: (tx: number, ty: number) => boolean,
  width: number,
  height: number,
): PathNode[] | null {
  if (startX < 0 || startY < 0 || startX >= width || startY >= height) return null;
  if (goalX < 0 || goalY < 0 || goalX >= width || goalY >= height) return null;

  if (startX === goalX && startY === goalY) return [];

  const total = width * height;
  const { prev, stamp, gen } = nextGeneration(total);

  const startIdx = startY * width + startX;
  const goalIdx = goalY * width + goalX;

  prev[startIdx] = startIdx;
  stamp[startIdx] = gen;

  const queue: number[] = [startIdx];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head]!;
    head++;
    if (cur === goalIdx) break;

    const cx = cur % width;
    const cy = (cur - cx) / width;

    for (const [dx, dy] of NEIGHBORS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (stamp[nIdx] === gen) continue;
      if (nIdx !== goalIdx && !walkable(nx, ny)) continue;
      prev[nIdx] = cur;
      stamp[nIdx] = gen;
      queue.push(nIdx);
    }
  }

  if (stamp[goalIdx] !== gen) return null;

  const path: PathNode[] = [];
  let cur = goalIdx;
  while (cur !== startIdx) {
    const cx = cur % width;
    const cy = (cur - cx) / width;
    path.push({ x: cx, y: cy });
    const p = prev[cur]!;
    cur = p;
  }
  path.reverse();
  return path;
}
