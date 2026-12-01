import { relationshipScore } from "@engine/core/agent";
import type { HollowEntity } from "../components";

type TrustCarrier = HollowEntity & {
  id: number;
  relationships: NonNullable<HollowEntity["relationships"]>;
};

export function mutualTrust(a: TrustCarrier, b: TrustCarrier): number {
  return (relationshipScore(a.relationships, b.id) + relationshipScore(b.relationships, a.id)) / 2;
}

export function connectedComponents(ids: readonly number[], hasEdge: (a: number, b: number) => boolean): number[][] {
  const sorted = [...ids].sort((x, y) => x - y);
  const visited = new Set<number>();
  const components: number[][] = [];
  for (const start of sorted) {
    if (visited.has(start)) continue;
    visited.add(start);
    const queue: number[] = [start];
    const comp: number[] = [];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const other of sorted) {
        if (visited.has(other)) continue;
        if (hasEdge(cur, other)) {
          visited.add(other);
          queue.push(other);
        }
      }
    }
    comp.sort((x, y) => x - y);
    components.push(comp);
  }
  components.sort((x, y) => x[0]! - y[0]!);
  return components;
}

export function density(ids: readonly number[], hasEdge: (a: number, b: number) => boolean): number {
  const n = ids.length;
  if (n < 2) return 0;
  const sorted = [...ids].sort((x, y) => x - y);
  let edges = 0;
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (hasEdge(sorted[i]!, sorted[j]!)) edges++;
    }
  }
  const possible = (n * (n - 1)) / 2;
  return edges / possible;
}

export function distributeEvenly(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  const remainder = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}
