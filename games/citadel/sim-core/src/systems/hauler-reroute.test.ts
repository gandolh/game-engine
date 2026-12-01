import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import type { CitadelCommand } from "../snapshot/index";
import { villagerPos } from "./villager-system";
import { villagerWalkable } from "../sim-state";
import type { SimState } from "../sim-state";
import type { VillagerComponent, VillagerFsm } from "../entities/villager";
import type { GoodType } from "../entities/building";
import { bfsPath } from "../world/pathfinder";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

interface ScheduledCmd {
  atTick: number;
  cmd: CitadelCommand;
}

function roadRow(y: number, x0: number, x1: number): CitadelCommand {
  const tiles: Array<{ x: number; y: number }> = [];
  for (let x = x0; x <= x1; x++) tiles.push({ x, y });
  return { type: "placeRoad", payload: { tiles } };
}

function road(...tiles: Array<{ x: number; y: number }>): CitadelCommand {
  return { type: "placeRoad", payload: { tiles } };
}

function detourLayout(): ScheduledCmd[] {
  return [
    { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 10 } } },
    { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "house", x: 10, y: 6 } } },
    { atTick: 0, cmd: roadRow(10, 13, 17) },
    { atTick: 0, cmd: roadRow(12, 13, 17) },
    { atTick: 0, cmd: road({ x: 13, y: 11 }, { x: 17, y: 11 }) },
    { atTick: 0, cmd: road({ x: 11, y: 8 }, { x: 11, y: 9 }) },
    { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "farm", x: 18, y: 10 } } },
  ];
}

type Sim = ReturnType<typeof bootstrapSim>;

function makeSim(cmds: ScheduledCmd[]): { sim: Sim; pending: ScheduledCmd[]; tick: number } {
  const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
  return { sim, pending: [...cmds], tick: 0 };
}

function advanceTicks(ctx: { sim: Sim; pending: ScheduledCmd[]; tick: number }, n: number): void {
  for (let k = 0; k < n; k++) {
    while (ctx.pending.length > 0 && ctx.pending[0]!.atTick === ctx.tick) {
      ctx.sim.commands.enqueue(ctx.pending.shift()!.cmd);
    }
    ctx.sim.scheduler.tick({ tick: ctx.tick });
    ctx.tick++;
  }
}

function villagers(sim: Sim): VillagerComponent[] {
  const out: VillagerComponent[] = [];
  for (const e of sim.villagerWorld.query("villager")) out.push(e.villager);
  return out;
}

function isRoadTile(state: SimState, x: number, y: number): boolean {
  return state.roadGrid[y * state.width + x] === 1;
}

function blockTile(state: SimState, x: number, y: number): void {
  const idx = y * state.width + x;
  state.roadGrid[idx] = 0;
  state.buildingTiles.delete(idx);
}

function wipeAllRoads(state: SimState): void {
  for (let i = 0; i < state.roadGrid.length; i++) {
    if (state.roadGrid[i] === 1) {
      state.roadGrid[i] = 0;
      state.buildingTiles.delete(i);
    }
  }
}

function pathSig(v: VillagerComponent): string {
  return v.pathX.join(",") + "|" + v.pathY.join(",");
}

function spawnHauler(
  state: SimState,
  opts: {
    fsm: VillagerFsm;
    from: { x: number; y: number };
    to: { x: number; y: number };
    carry?: { good: GoodType; amount: number };
    path?: Array<{ x: number; y: number }>;
  },
): VillagerComponent {
  let path = opts.path;
  if (path === undefined) {
    const r = bfsPath(
      opts.from.x,
      opts.from.y,
      opts.to.x,
      opts.to.y,
      (tx, ty) => villagerWalkable(state, tx, ty),
      state.width,
      state.height,
    );
    if (r === null || r.length === 0) {
      throw new Error(`spawnHauler: no route from ${opts.from.x},${opts.from.y} to ${opts.to.x},${opts.to.y}`);
    }
    path = r;
  }
  const id = state.nextVillagerId++;
  const v: VillagerComponent = {
    id,
    ownerId: 0,
    homeX: opts.from.x,
    homeY: opts.from.y,
    workX: opts.to.x,
    workY: opts.to.y,
    storeX: opts.to.x,
    storeY: opts.to.y,
    fsm: opts.fsm,
    pathX: path.map((p) => p.x),
    pathY: path.map((p) => p.y),
    pathStep: 0,
    carryGood: opts.carry?.good ?? null,
    carryAmount: opts.carry?.amount ?? 0,
    ticksAtWork: 0,
  };
  state.villagerWorld.spawn({ villager: v });
  return v;
}

describe("Citadel brief 10 — hauler rerouting", () => {
  it("does not advance through a blocked next-step tile; re-paths around it", () => {
    const ctx = makeSim(detourLayout());
    let hauler: VillagerComponent | undefined;
    for (let i = 0; i < TICKS_PER_DAY * 30 && hauler === undefined; i++) {
      advanceTicks(ctx, 1);
      hauler = villagers(ctx.sim).find((v) => {
        if (v.fsm !== "walkToWork" && v.fsm !== "haulToStore") return false;
        if (v.pathStep <= 0 || v.pathStep >= v.pathX.length - 1) return false;
        const nx = v.pathX[v.pathStep]!;
        const ny = v.pathY[v.pathStep]!;
        return ny === 10 && nx >= 13 && nx <= 17 && isRoadTile(ctx.sim.state, nx, ny);
      });
    }
    expect(hauler).toBeDefined();
    const v = hauler!;

    const nextX = v.pathX[v.pathStep]!;
    const nextY = v.pathY[v.pathStep]!;
    expect(villagerWalkable(ctx.sim.state, nextX, nextY)).toBe(true);
    const sigBefore = pathSig(v);
    const posBefore = villagerPos(v);

    blockTile(ctx.sim.state, nextX, nextY);

    advanceTicks(ctx, 1);
    const posAfter = villagerPos(v);
    expect(posAfter).toEqual(posBefore);
    expect(posAfter.x === nextX && posAfter.y === nextY).toBe(false);
    expect(villagerWalkable(ctx.sim.state, posAfter.x, posAfter.y)).toBe(true);

    const sigAfter = pathSig(v);
    expect(sigAfter).not.toEqual(sigBefore);
    for (let i = 0; i < v.pathX.length; i++) {
      expect(v.pathX[i] === nextX && v.pathY[i] === nextY).toBe(false);
    }
  });

  it("holds in place (no teleport) and keeps cargo when the target is fully disconnected", () => {
    const ctx = makeSim([
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 14 } } },
      { atTick: 0, cmd: roadRow(13, 5, 32) },
      { atTick: 0, cmd: road({ x: 11, y: 13 }) },
    ]);
    advanceTicks(ctx, 1);
    const store = ctx.sim.getBuildings().find((b) => b.type === "storehouse")!;
    const storeX = store.x + Math.floor(store.w / 2);
    const storeY = store.y + Math.floor(store.h / 2);
    const v = spawnHauler(ctx.sim.state, {
      fsm: "haulToStore",
      from: { x: 30, y: 13 },
      to: { x: storeX, y: storeY },
      carry: { good: "grain", amount: 7 },
    });
    advanceTicks(ctx, 2);
    expect(v.pathStep).toBeGreaterThan(0);
    expect(v.pathStep).toBeLessThan(v.pathX.length - 1);
    const posBefore = villagerPos(v);

    wipeAllRoads(ctx.sim.state);

    advanceTicks(ctx, 5);
    const posAfter = villagerPos(v);

    expect(posAfter.x === storeX && posAfter.y === storeY).toBe(false);
    const drift = Math.abs(posAfter.x - posBefore.x) + Math.abs(posAfter.y - posBefore.y);
    expect(drift).toBeLessThanOrEqual(1);
    expect(v.carryGood).toBe("grain");
    expect(v.carryAmount).toBe(7);
  });

  it("a full road wipe with no detour re-paths nobody (every flagged hauler holds)", () => {
    const ctx = makeSim([
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 5, y: 14 } } },
      { atTick: 0, cmd: roadRow(13, 5, 32) },
      { atTick: 0, cmd: road({ x: 6, y: 13 }) },
    ]);
    advanceTicks(ctx, 1);
    const store = ctx.sim.getBuildings().find((b) => b.type === "storehouse")!;
    const target = { x: store.x + Math.floor(store.w / 2), y: store.y + Math.floor(store.h / 2) };
    const haulers: VillagerComponent[] = [];
    for (let k = 0; k < 14; k++) {
      haulers.push(
        spawnHauler(ctx.sim.state, {
          fsm: "haulToStore",
          from: { x: 30 - k, y: 13 },
          to: target,
          carry: { good: "grain", amount: 1 },
        }),
      );
    }
    advanceTicks(ctx, 2);
    const midHaul = haulers.filter((v) => v.pathStep > 0 && v.pathStep < v.pathX.length - 1);
    expect(midHaul.length).toBeGreaterThan(8);
    const beforeSig = new Map<number, string>();
    const beforeStep = new Map<number, number>();
    const beforePos = new Map<number, string>();
    for (const v of midHaul) {
      beforeSig.set(v.id, pathSig(v));
      beforeStep.set(v.id, v.pathStep);
      const p = villagerPos(v);
      beforePos.set(v.id, `${p.x},${p.y}`);
    }

    for (let x = 5; x <= 32; x++) blockTile(ctx.sim.state, x, 13);

    advanceTicks(ctx, 1);

    for (const v of midHaul) {
      expect(pathSig(v)).toBe(beforeSig.get(v.id));
      expect(v.pathStep).toBe(beforeStep.get(v.id));
      const p = villagerPos(v);
      expect(`${p.x},${p.y}`).toBe(beforePos.get(v.id));
      expect(p.x === target.x && p.y === target.y).toBe(false);
    }
  });

  it("budget bounds successful replans to at most REPLAN_BUDGET_PER_TICK per tick", () => {
    const verticals: Array<{ x: number; y: number }> = [];
    for (let x = 5; x <= 32; x++) verticals.push({ x, y: 14 });
    const ctx = makeSim([
      { atTick: 0, cmd: { type: "placeBuilding", payload: { buildingType: "storehouse", x: 5, y: 16 } } },
      { atTick: 0, cmd: roadRow(13, 5, 32) },
      { atTick: 0, cmd: roadRow(15, 5, 32) },
      { atTick: 0, cmd: { type: "placeRoad", payload: { tiles: verticals } } },
    ]);
    advanceTicks(ctx, 1);
    const store = ctx.sim.getBuildings().find((b) => b.type === "storehouse")!;
    const target = { x: store.x + Math.floor(store.w / 2), y: store.y + Math.floor(store.h / 2) };
    function row13Path(fromX: number): Array<{ x: number; y: number }> {
      const p: Array<{ x: number; y: number }> = [];
      for (let x = fromX - 1; x >= 6; x--) p.push({ x, y: 13 });
      p.push({ x: 6, y: 14 }, { x: 6, y: 15 }, { x: 6, y: 16 }, { x: target.x, y: target.y });
      return p;
    }
    const haulers: VillagerComponent[] = [];
    for (let k = 0; k < 20; k++) {
      const fromX = 30 - k;
      haulers.push(
        spawnHauler(ctx.sim.state, {
          fsm: "haulToStore",
          from: { x: fromX, y: 13 },
          to: target,
          carry: { good: "grain", amount: 1 },
          path: row13Path(fromX),
        }),
      );
    }
    advanceTicks(ctx, 2);
    const midHaul = haulers.filter((v) => v.pathStep > 0 && v.pathStep < v.pathX.length - 1);
    expect(midHaul.length).toBeGreaterThan(8);
    const before = new Map<number, string>();
    for (const v of midHaul) before.set(v.id, pathSig(v));

    for (let x = 5; x <= 32; x++) blockTile(ctx.sim.state, x, 13);

    advanceTicks(ctx, 1);

    let changed = 0;
    for (const v of midHaul) if (pathSig(v) !== before.get(v.id)) changed++;
    expect(changed).toBeGreaterThan(0);
    expect(changed).toBeLessThanOrEqual(8);
  });

  it("is deterministic: same seed + same scenario yields identical positions/paths", () => {
    function runScenario(): { positions: string; paths: string } {
      const ctx = makeSim(detourLayout());
      advanceTicks(ctx, TICKS_PER_DAY * 8);
      for (let x = 13; x <= 17; x++) blockTile(ctx.sim.state, x, 10);
      advanceTicks(ctx, TICKS_PER_DAY * 4);
      const vs = villagers(ctx.sim).sort((a, b) => a.id - b.id);
      const positions = vs
        .map((v) => {
          const p = villagerPos(v);
          return `${v.id}:${p.x},${p.y},${v.fsm},${v.pathStep}`;
        })
        .join(";");
      const paths = vs.map((v) => `${v.id}:[${pathSig(v)}]`).join(";");
      return { positions, paths };
    }
    const a = runScenario();
    const b = runScenario();
    expect(b.positions).toEqual(a.positions);
    expect(b.paths).toEqual(a.paths);
  });
});
