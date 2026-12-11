import type { System, SimContext } from "@engine/core";
import { getProductionDef } from "../entities/building";
import type { BuildingEntity, GoodType } from "../entities/building";
import type { VillagerComponent } from "../entities/villager";
import type { SimState } from "../sim-state";
import { villagerWalkable, playerById } from "../sim-state";
import { scaleTicks } from "../pacing";

const GLUT_WORKER_DAYS = 8;
import { bfsPath } from "../world/pathfinder";

const WORK_TICKS = 5;

const REPLAN_BUDGET_PER_TICK = 8;

interface AssignCandidate {
  readonly id: number;
  readonly ownerId: number;
  readonly type: string;
  readonly cx: number;
  readonly cy: number;
  readonly workerSlots: number;
  readonly outputGood: GoodType | undefined;
}

type TierBucketKey = "GP" | "GC" | "SP" | "SC";

function tierBucketKey(wantGoods: boolean, wantPrimary: boolean): TierBucketKey {
  return wantGoods ? (wantPrimary ? "GP" : "GC") : wantPrimary ? "SP" : "SC";
}

export class VillagerSystem implements System {
  private readonly state: SimState;

  readonly name = "VillagerSystem";

  private readonly pendingReplan = new Set<number>();

  private readonly lastFailedAssignDay = new Map<number, number>();

  private candidatesCache: Map<TierBucketKey, AssignCandidate[]> | null = null;

  private buildingCountWatermark = -1;

  constructor(state: SimState) {
    this.state = state;
  }

  run(ctx: SimContext): void {
    const state = this.state;
    for (const entity of state.villagerWorld.query("villager")) {
      this.step(entity.villager, ctx);
    }
    this.drainReplans();
  }

  private drainReplans(): void {
    if (this.pendingReplan.size === 0) return;
    const byId = new Map<number, VillagerComponent>();
    for (const entity of this.state.villagerWorld.query("villager")) {
      if (this.pendingReplan.has(entity.villager.id)) byId.set(entity.villager.id, entity.villager);
    }
    for (const id of [...this.pendingReplan]) {
      if (!byId.has(id)) this.pendingReplan.delete(id);
    }
    const sortedIds = [...this.pendingReplan].sort((a, b) => a - b);
    let budget = REPLAN_BUDGET_PER_TICK;
    for (const id of sortedIds) {
      if (budget <= 0) break;
      const v = byId.get(id);
      if (v === undefined) {
        this.pendingReplan.delete(id);
        continue;
      }
      budget--;
      const target = this.fsmTarget(v);
      if (target === null) {
        this.pendingReplan.delete(id);
        continue;
      }
      const pos = villagerPos(v);
      const route = this.replanRoute(pos.x, pos.y, target.x, target.y);
      if (route === null) {
        continue;
      }
      v.pathX = [pos.x, ...route.x];
      v.pathY = [pos.y, ...route.y];
      v.pathStep = 1;
      this.pendingReplan.delete(id);
    }
  }

  private fsmTarget(v: VillagerComponent): { x: number; y: number } | null {
    switch (v.fsm) {
      case "walkToWork":
        return { x: v.workX, y: v.workY };
      case "haulToStore":
        return { x: v.storeX, y: v.storeY };
      case "walkHome":
        return { x: v.homeX, y: v.homeY };
      default:
        return null;
    }
  }

  private replanRoute(fromX: number, fromY: number, toX: number, toY: number): { x: number[]; y: number[] } | null {
    const state = this.state;
    const path = bfsPath(
      fromX,
      fromY,
      toX,
      toY,
      (tx, ty) => villagerWalkable(state, tx, ty),
      state.width,
      state.height,
    );
    if (path === null || path.length === 0) return null;
    return { x: path.map((p) => p.x), y: path.map((p) => p.y) };
  }

  private step(v: VillagerComponent, ctx: SimContext): void {
    switch (v.fsm) {
      case "idle": {
        if (this.lastFailedAssignDay.get(v.id) === this.state.day) break;
        if (this.assign(v)) {
          this.lastFailedAssignDay.delete(v.id);
        } else {
          this.lastFailedAssignDay.set(v.id, this.state.day);
        }
        break;
      }
      case "walkToWork":
        if (this.advance(v)) {
          v.fsm = "work";
          v.ticksAtWork = 0;
        }
        break;
      case "work":
        v.ticksAtWork++;
        if (v.ticksAtWork >= scaleTicks(WORK_TICKS, this.state.ticksPerDay)) {
          const wb = this.buildingAt(v.workX, v.workY);
          if (wb !== null) {
            const rs = this.state.buildingState.get(wb.id ?? -1);
            const def = getProductionDef(wb.building.type);
            if (rs !== undefined && def?.outputGood !== undefined && rs.outputBuffer > 0) {
              v.carryGood = def.outputGood;
              v.carryAmount = rs.outputBuffer;
              rs.outputBuffer = 0;
            }
          }
          this.planPath(v, v.workX, v.workY, v.storeX, v.storeY);
          v.fsm = "haulToStore";
        }
        break;
      case "haulToStore":
        if (this.advance(v)) {
          if (v.carryGood !== null && v.carryAmount > 0) {
            const owner = playerById(this.state, v.ownerId);
            if (owner !== undefined) owner.stockpiles[v.carryGood] += v.carryAmount;
          }
          v.carryGood = null;
          v.carryAmount = 0;
          this.planPath(v, v.storeX, v.storeY, v.workX, v.workY);
          v.fsm = "walkToWork";
        }
        break;
      case "walkHome":
        if (this.advance(v)) {
          v.fsm = "idle";
        }
        break;
    }
    void ctx;
  }

  private assign(v: VillagerComponent): boolean {
    const state = this.state;

    const staffedTypes = this.computeStaffedTypes(v.ownerId);

    const tiers: Array<[boolean, boolean, boolean]> = [
      [true, true, true],
      [true, false, true],
      [true, true, false],
      [true, false, false],
      [false, true, true],
      [false, false, true],
      [false, true, false],
      [false, false, false],
    ];

    const owner = playerById(state, v.ownerId);
    if (this.tryAssignPass(v, staffedTypes, tiers, owner, true)) return true;
    return this.tryAssignPass(v, staffedTypes, tiers, owner, false);
  }

  private computeStaffedTypes(ownerId: number): Set<string> {
    const state = this.state;
    const staffed = new Set<string>();
    for (const bucket of this.getCandidates().values()) {
      for (const c of bucket) {
        if (c.ownerId !== ownerId) continue;
        const rs = state.buildingState.get(c.id);
        if (rs !== undefined && rs.workerCount > 0) staffed.add(c.type);
      }
    }
    return staffed;
  }

  private getCandidates(): ReadonlyMap<TierBucketKey, readonly AssignCandidate[]> {
    const state = this.state;
    const liveCount = state.buildingWorld.query("building").entities.length;
    if (this.candidatesCache === null || liveCount !== this.buildingCountWatermark) {
      this.buildingCountWatermark = liveCount;
      const cache = new Map<TierBucketKey, AssignCandidate[]>([
        ["GP", []],
        ["GC", []],
        ["SP", []],
        ["SC", []],
      ]);
      for (const entity of state.buildingWorld.query("building")) {
        const id = entity.id;
        if (id === undefined) continue;
        const b = entity.building;
        const def = getProductionDef(b.type);
        if (def === undefined || def.workerSlots <= 0) continue;
        const producesGoods = def.outputGood !== undefined || def.inputGood !== undefined;
        const isPrimary = def.inputGood === undefined;
        const bucket = cache.get(tierBucketKey(producesGoods, isPrimary));
        bucket?.push({
          id,
          ownerId: b.ownerId,
          type: b.type,
          cx: b.x + Math.floor(b.w / 2),
          cy: b.y + Math.floor(b.h / 2),
          workerSlots: def.workerSlots,
          outputGood: def.outputGood,
        });
      }
      this.candidatesCache = cache;
    }
    return this.candidatesCache;
  }

  private tryAssignPass(
    v: VillagerComponent,
    staffedTypes: Set<string>,
    tiers: ReadonlyArray<readonly [boolean, boolean, boolean]>,
    owner: ReturnType<typeof playerById>,
    skipGlut: boolean,
  ): boolean {
    const state = this.state;
    const candidates = this.getCandidates();
    for (const [wantGoods, wantPrimary, wantUnstaffedType] of tiers) {
      const bucket = candidates.get(tierBucketKey(wantGoods, wantPrimary)) ?? [];
      let best: AssignCandidate | null = null;
      let bestDist = Infinity;
      for (const c of bucket) {
        if (c.ownerId !== v.ownerId) continue;
        const rs = state.buildingState.get(c.id);
        if (rs === undefined || !rs.connected) continue;
        if (rs.workerCount >= c.workerSlots) continue;
        const typeStaffed = staffedTypes.has(c.type);
        if (wantUnstaffedType !== !typeStaffed) continue;
        if (
          skipGlut &&
          typeStaffed &&
          c.outputGood !== undefined &&
          owner !== undefined &&
          owner.stockpiles[c.outputGood] >= GLUT_WORKER_DAYS * Math.max(1, owner.population)
        ) {
          continue;
        }
        const d = Math.abs(c.cx - v.homeX) + Math.abs(c.cy - v.homeY);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      if (best !== null) {
        const rs = state.buildingState.get(best.id);
        if (rs === undefined) return false;
        rs.workerCount++;
        v.workX = best.cx;
        v.workY = best.cy;
        const store = this.firstStore(v.ownerId);
        if (store !== null) {
          v.storeX = store.x;
          v.storeY = store.y;
        } else {
          v.storeX = v.workX;
          v.storeY = v.workY;
        }
        this.planPath(v, v.homeX, v.homeY, v.workX, v.workY);
        v.fsm = "walkToWork";
        return true;
      }
    }
    return false;
  }

  private firstStore(ownerId: number): { x: number; y: number } | null {
    for (const entity of this.state.buildingWorld.query("building")) {
      if (entity.building.ownerId !== ownerId) continue;
      const def = getProductionDef(entity.building.type);
      if (def?.isStorage === true) {
        const b = entity.building;
        return { x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) };
      }
    }
    return null;
  }

  private buildingAt(tx: number, ty: number): BuildingEntity | null {
    for (const entity of this.state.buildingWorld.query("building")) {
      const b = entity.building;
      if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) return entity;
    }
    return null;
  }

  private planPath(v: VillagerComponent, fromX: number, fromY: number, toX: number, toY: number): void {
    const state = this.state;
    const path = bfsPath(
      fromX,
      fromY,
      toX,
      toY,
      (tx, ty) => villagerWalkable(state, tx, ty),
      state.width,
      state.height,
    );
    v.pathStep = 0;
    if (path === null || path.length === 0) {
      v.pathX = [toX];
      v.pathY = [toY];
      return;
    }
    v.pathX = path.map((p) => p.x);
    v.pathY = path.map((p) => p.y);
  }

  private advance(v: VillagerComponent): boolean {
    const nextX = v.pathX[v.pathStep];
    const nextY = v.pathY[v.pathStep];
    if (nextX === undefined || nextY === undefined) return true;
    const isFinalStep = v.pathStep === v.pathX.length - 1;
    if (!isFinalStep && !villagerWalkable(this.state, nextX, nextY)) {
      this.pendingReplan.add(v.id);
      return false;
    }
    v.pathStep++;
    return v.pathStep >= v.pathX.length;
  }
}

export function villagerPos(v: VillagerComponent): { x: number; y: number } {
  if (v.pathStep > 0) {
    const x = v.pathX[v.pathStep - 1];
    const y = v.pathY[v.pathStep - 1];
    if (x !== undefined && y !== undefined) return { x, y };
  }
  if (v.fsm === "idle" || v.fsm === "walkToWork") {
    return { x: v.homeX, y: v.homeY };
  }
  return { x: v.workX, y: v.workY };
}
