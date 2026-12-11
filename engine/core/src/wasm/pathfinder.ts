import { loadWasmModule, fetchWasmModule } from "./loader";
import type { LoadedWasm } from "./loader";
import { WasmHeap } from "./memory";

interface PathfindingExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  alloc(size: number): number;
  free(ptr: number): void;
  findPath(
    gridPtr: number,
    width: number,
    height: number,
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    outPtr: number,
    outCap: number,
  ): number;
}

export interface PathPoint {
  x: number;
  y: number;
}

export interface PathfinderGrid {
  cells: Uint8Array;
  width: number;
  height: number;
}

export class Pathfinder {
  private readonly exports: PathfindingExports;
  private readonly heap: WasmHeap;

  readonly maxWaypoints: number;

  constructor(loaded: LoadedWasm<PathfindingExports>, opts?: { maxWaypoints?: number }) {
    this.exports = loaded.exports;
    this.heap = new WasmHeap(loaded.memory, {
      alloc: (n) => this.exports.alloc(n),
      free: (p) => this.exports.free(p),
    });
    this.maxWaypoints = opts?.maxWaypoints ?? 4096;
  }

  findPath(grid: PathfinderGrid, start: PathPoint, end: PathPoint): PathPoint[] {
    const { width, height, cells } = grid;
    if (cells.length !== width * height) {
      throw new Error(`Pathfinder.findPath: cells.length (${cells.length}) != width*height (${width * height})`);
    }

    const gridPtr = this.heap.alloc(cells.length);
    const outCap = this.maxWaypoints * 2;
    const outPtr = this.heap.alloc(outCap * 4);
    try {
      this.heap.u8(gridPtr, cells.length).set(cells);
      const length = this.exports.findPath(gridPtr, width, height, start.x, start.y, end.x, end.y, outPtr, outCap);
      if (length <= 0) return [];
      const view = this.heap.i32(outPtr, length * 2);
      const out: PathPoint[] = new Array(length);
      for (let i = 0; i < length; i++) {
        const x = view[i * 2];
        const y = view[i * 2 + 1];
        if (x === undefined || y === undefined) {
          throw new Error(`Pathfinder.findPath: waypoint ${i} lies past the ${view.length} returned coordinates`);
        }
        out[i] = { x, y };
      }
      return out;
    } finally {
      this.heap.free(outPtr);
      this.heap.free(gridPtr);
    }
  }
}

export async function createPathfinderFromBytes(
  bytes: BufferSource,
  opts?: { maxWaypoints?: number },
): Promise<Pathfinder> {
  const loaded = await loadWasmModule<PathfindingExports>({ bytes });
  return new Pathfinder(loaded, opts);
}

export async function createPathfinderFromUrl(url: string, opts?: { maxWaypoints?: number }): Promise<Pathfinder> {
  const loaded = await fetchWasmModule<PathfindingExports>(url);
  return new Pathfinder(loaded, opts);
}
