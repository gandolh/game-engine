import { lerpEntityPositions, SnapshotInterpBuffer, type InterpPosition } from "@engine/core/render";
import type { HollowSnapshot } from "@hollow/sim-core/sim-bootstrap";

export interface InterpAgentLike {
  readonly id: number;
  readonly gx: number;
  readonly gy: number;
}

export type InterpPos = InterpPosition;

function toXY(a: InterpAgentLike): { id: number; x: number; y: number } {
  return { id: a.id, x: a.gx, y: a.gy };
}

export function lerpAgentPositions(
  prev: readonly InterpAgentLike[],
  next: readonly InterpAgentLike[],
  alpha: number,
): Map<number, InterpPos> {
  return lerpEntityPositions(prev.map(toXY), next.map(toXY), alpha);
}

export class SnapshotBuffer {
  private prev: HollowSnapshot | null = null;
  private latest: HollowSnapshot | null = null;

  private readonly positions = new SnapshotInterpBuffer<{ id: number; x: number; y: number }>(1000 / 20);

  ingest(snapshot: HollowSnapshot, nowMs: number): void {
    if (this.latest) this.prev = this.latest;
    this.latest = snapshot;
    this.positions.ingest(snapshot.agents.map(toXY), nowMs);
  }

  getLatest(): HollowSnapshot | null {
    return this.latest;
  }

  alpha(nowMs: number): number {
    return this.positions.alpha(nowMs);
  }

  interpolatedAgentPositions(nowMs: number): Map<number, InterpPos> {
    return this.positions.interpolatedPositions(nowMs);
  }

  interpolatedTick(nowMs: number): number {
    if (!this.latest) return 0;
    if (!this.prev) return this.latest.tick;
    return this.prev.tick + (this.latest.tick - this.prev.tick) * this.alpha(nowMs);
  }
}
