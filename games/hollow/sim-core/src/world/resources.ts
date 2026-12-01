import type { Rng } from "@engine/core";
import { GRID_SIZE } from "./grid";

export type ResourceKind = "food" | "material";

export interface ResourceNode {
  readonly id: number;
  readonly kind: ResourceKind;
  readonly gx: number;
  readonly gy: number;
  stock: number;
  readonly maxStock: number;
  readonly regenPerTick: number;
}

export interface ResourceWorldOptions {
  foodNodeCount: number;
  materialNodeCount: number;
  foodNodeMaxStock: number;
  foodNodeRegenPerTick: number;
  materialNodeMaxStock: number;
  materialNodeRegenPerTick: number;
}

export class ResourceWorld {
  readonly nodes: ResourceNode[] = [];
  private readonly byId = new Map<number, ResourceNode>();
  private readonly regenMultiplier: Record<ResourceKind, number> = { food: 1, material: 1 };

  constructor(rng: Rng, opts: ResourceWorldOptions) {
    const placementRng = rng.fork("resource-node-placement");
    let nextId = 1;
    for (let i = 0; i < opts.foodNodeCount; i++) {
      this.addNode(nextId++, "food", placementRng, opts.foodNodeMaxStock, opts.foodNodeRegenPerTick);
    }
    for (let i = 0; i < opts.materialNodeCount; i++) {
      this.addNode(nextId++, "material", placementRng, opts.materialNodeMaxStock, opts.materialNodeRegenPerTick);
    }
  }

  private addNode(id: number, kind: ResourceKind, placementRng: Rng, maxStock: number, regenPerTick: number): void {
    const node: ResourceNode = {
      id,
      kind,
      gx: placementRng.int(0, GRID_SIZE),
      gy: placementRng.int(0, GRID_SIZE),
      stock: maxStock,
      maxStock,
      regenPerTick,
    };
    this.nodes.push(node);
    this.byId.set(id, node);
  }

  getNode(id: number): ResourceNode | undefined {
    return this.byId.get(id);
  }

  nearestNode(kind: ResourceKind, gx: number, gy: number): ResourceNode | undefined {
    let best: ResourceNode | undefined;
    let bestDist = Infinity;
    for (const node of this.nodes) {
      if (node.kind !== kind) continue;
      const dx = node.gx - gx;
      const dy = node.gy - gy;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = node;
      }
    }
    return best;
  }

  harvest(id: number, amount: number): number {
    const node = this.byId.get(id);
    if (!node || amount <= 0) return 0;
    const taken = Math.min(node.stock, amount);
    node.stock -= taken;
    return taken;
  }

  regenTick(): void {
    for (const node of this.nodes) {
      const effectiveRegen = node.regenPerTick * this.regenMultiplier[node.kind];
      if (node.stock < node.maxStock || effectiveRegen < 0) {
        node.stock = Math.max(0, Math.min(node.maxStock, node.stock + effectiveRegen));
      }
    }
  }

  setRegenMultiplier(kind: ResourceKind, multiplier: number): void {
    this.regenMultiplier[kind] = multiplier;
  }

  destroyNode(id: number): void {
    const node = this.byId.get(id);
    if (node) node.stock = 0;
  }
}
