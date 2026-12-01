import type { BuildingSnapshot } from "@citadel/sim-core";

/**
 * Placements the player has made that the sim has not answered yet (corpus brief 35).
 *
 * A `placeBuilding` command goes to the sim on the release, but the building only arrives with the sim's next tick
 * and snapshot, and then eases in from nothing (brief 17's `placementScale`): before this, a click showed nothing
 * for several frames, and the owner read that as the click not acting. The client knows what it asked for, so it
 * draws it at once: the release's frame shows the building, see-through, where it will stand. When a snapshot
 * brings a building of that type at that origin tile, the pending entry is done and the real one takes over,
 * settled (it was already on screen). A placement the sim refuses (no wood, say) is simply never confirmed, and
 * its stamp goes after {@link PENDING_PLACEMENT_MS}.
 *
 * Render-side only: the sim never sees this list, and the stamp never changes what the sim does.
 */

/** How long a stamp waits for the sim: far past a solo answer (one 20 Hz tick and a snapshot, ~50-70 ms). */
export const PENDING_PLACEMENT_MS = 500;
/** The stamp's opacity: plainly the building, plainly not built yet. */
export const PENDING_PLACEMENT_ALPHA = 0.55;

export interface PendingPlacement {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Render clock (ms) when the command was sent. */
  readonly at: number;
  /** The stamp drawn for it: a building snapshot the renderer draws like any other. */
  readonly snapshot: BuildingSnapshot;
}

export class PendingPlacements {
  private list: PendingPlacement[] = [];
  private readonly stamps = new Set<BuildingSnapshot>();

  /** Record a placement just sent to the sim, at render-clock `at`, drawn as `ownerId`'s. */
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

  /** Placements still waiting. */
  get current(): readonly PendingPlacement[] {
    return this.list;
  }

  /**
   * Drop the placements `buildings` confirms (a building of the same type at the same origin tile) and return
   * them, so the caller can settle their real buildings; drop the ones older than {@link PENDING_PLACEMENT_MS}.
   */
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

  /** `buildings` plus a stamp for each pending placement (the same array when there are none). */
  withPending(buildings: readonly BuildingSnapshot[]): readonly BuildingSnapshot[] {
    if (this.list.length === 0) return buildings;
    return [...buildings, ...this.list.map((p) => p.snapshot)];
  }

  /** Is `b` one of the stamps {@link withPending} added? */
  isStamp(b: BuildingSnapshot): boolean {
    return this.stamps.has(b);
  }

  clear(): void {
    this.list = [];
    this.stamps.clear();
  }
}

/** The one list input.ts fills and render-loop.ts draws. */
export const pendingPlacements = new PendingPlacements();
