import { CITADEL_PAL as EDG } from "./citadel-palette";
import { panel, label } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import type { BuildingSnapshot } from "@citadel/sim-core";

export type TileToCss = (tx: number, ty: number) => { x: number; y: number };

const INFRA_TYPES = new Set(["road", "wall", "bridge", "gate"]);

const CHIP_PADDING = { top: 2, bottom: 2, left: 5, right: 5 };

interface PooledChip {
  readonly container: ContainerNode;
  readonly lbl: LabelNode;
}

export interface ActiveChip {
  readonly node: ContainerNode;
  readonly x: number;
  readonly y: number;
}

export class OccupancyBadgeLayer {
  private readonly pool: PooledChip[] = [];
  private active: ActiveChip[] = [];

  update(buildings: readonly BuildingSnapshot[], ownerId: number, tileToCss: TileToCss): void {
    let i = 0;
    for (const b of buildings) {
      if (b.ownerId !== ownerId) continue;
      if (b.occupancy <= 0) continue;
      if (INFRA_TYPES.has(b.type)) continue;

      const cxTile = b.x + b.w / 2;
      const topTile = b.y;
      const p = tileToCss(cxTile, topTile);

      const chip = this.chipAt(i++);
      chip.lbl.text = String(b.occupancy);
      chip.container.opacity = 1;

      this.active[i - 1] = {
        node: chip.container,
        x: Math.round(p.x),
        y: Math.round(p.y),
      };
    }

    const activeCount = i;
    for (let j = activeCount; j < this.pool.length; j++) {
      this.pool[j]!.container.opacity = 0;
    }

    this.active.length = activeCount;
  }

  get activeChips(): readonly ActiveChip[] {
    return this.active;
  }

  clear(): void {
    for (const chip of this.pool) chip.container.opacity = 0;
    this.active.length = 0;
  }

  private chipAt(i: number): PooledChip {
    let chip = this.pool[i];
    if (chip === undefined) {
      const lbl = label("0", {
        color: EDG.yellow,
        layout: {},
      });
      const container = panel({ direction: "row", padding: CHIP_PADDING, align: "center" }, [lbl]);
      chip = { container, lbl };
      this.pool[i] = chip;
      this.active.push({ node: container, x: 0, y: 0 });
    }
    return chip;
  }
}
