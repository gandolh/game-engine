import type { BuildingSnapshot } from "@citadel/sim-core";

export const PENDING_PLACEMENT_MS = 500;
export const PENDING_PLACEMENT_ALPHA = 0.55;

export interface PendingPlacement {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly at: number;
  readonly snapshot: BuildingSnapshot;
}

export class PendingPlacements {
  private list: PendingPlacement[] = [];
  private readonly stamps = new Set<BuildingSnapshot>();

  add(type: string, x: number, y: number, w: number, h: number, at: number, ownerId: number): void {
    const snapshot: BuildingSnapshot = {
      type,
      x,
      y,
      w,
      h,
      connected: true,
      outputBuffer: 0,
      workerCount: 0,
      occupancy: 0,
      ownerId,
      onFire: false,
      burning: false,
      level: 1,
      lacksFaith: false,
      lacksSafety: false,
      lacksGoods: false,
      mood: 100,
      wellServed: false,
    };
    this.list.push({ type, x, y, w, h, at, snapshot });
    this.stamps.add(snapshot);
  }

  get current(): readonly PendingPlacement[] {
    return this.list;
  }

  sync(buildings: readonly BuildingSnapshot[], nowMs: number): readonly PendingPlacement[] {
    if (this.list.length === 0) return [];
    const confirmed: PendingPlacement[] = [];
    const kept: PendingPlacement[] = [];
    for (const p of this.list) {
      if (buildings.some((b) => b.x === p.x && b.y === p.y && b.type === p.type)) confirmed.push(p);
      else if (nowMs - p.at <= PENDING_PLACEMENT_MS) kept.push(p);
      else this.stamps.delete(p.snapshot);
    }
    for (const p of confirmed) this.stamps.delete(p.snapshot);
    this.list = kept;
    return confirmed;
  }

  withPending(buildings: readonly BuildingSnapshot[]): readonly BuildingSnapshot[] {
    if (this.list.length === 0) return buildings;
    return [...buildings, ...this.list.map((p) => p.snapshot)];
  }

  isStamp(b: BuildingSnapshot): boolean {
    return this.stamps.has(b);
  }

  clear(): void {
    this.list = [];
    this.stamps.clear();
  }
}

export const pendingPlacements = new PendingPlacements();
