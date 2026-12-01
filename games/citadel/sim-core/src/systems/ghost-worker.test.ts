import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim } from "../sim-bootstrap";
import type { CitadelSimResult } from "../sim-bootstrap";
import { getProductionDef } from "../entities/building";
import type { BuildingEntity, BuildingRuntimeState } from "../entities/building";
import type { BuildingFireState } from "../sim-state";

const TICKS_PER_DAY = 20;

function buildProvenTown(opts: { cozyThreats?: boolean } = {}): CitadelSimResult {
  const sim = bootstrapSim({
    seed: 0xc17ade1,
    ticksPerDay: TICKS_PER_DAY,
    ...(opts.cozyThreats === undefined ? {} : { cozyThreats: opts.cozyThreats }),
  });
  const roadTiles: Array<{ x: number; y: number }> = [];
  for (let x = 10; x <= 45; x++) roadTiles.push({ x, y: 13 });
  sim.commands.enqueue({ type: "placeRoad", payload: { tiles: roadTiles } });
  const buildings: Array<{ type: string; x: number; y: number }> = [
    { type: "storehouse", x: 10, y: 11 },
    { type: "farm", x: 14, y: 14 },
    { type: "farm", x: 18, y: 14 },
    { type: "mill", x: 22, y: 14 },
    { type: "bakery", x: 25, y: 14 },
    { type: "house", x: 28, y: 14 },
    { type: "house", x: 32, y: 14 },
  ];
  for (const it of buildings) {
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: it.type, x: it.x, y: it.y } });
  }
  sim.scheduler.tick({ tick: 0 });
  return sim;
}

function tickTo(sim: CitadelSimResult, days: number): void {
  for (let t = 1; t <= days * TICKS_PER_DAY; t++) sim.scheduler.tick({ tick: t });
}

function villagersAt(sim: CitadelSimResult, b: { x: number; y: number; w: number; h: number }): number[] {
  const ids: number[] = [];
  for (const e of sim.state.villagerWorld.query("villager")) {
    const v = e.villager;
    if (v.workX >= b.x && v.workX < b.x + b.w && v.workY >= b.y && v.workY < b.y + b.h) ids.push(v.id);
  }
  return ids.sort((p, q) => p - q);
}

function findStaffedWoodenProducer(
  sim: CitadelSimResult,
): { entity: BuildingEntity; rs: BuildingRuntimeState; id: number } | null {
  const wooden = new Set([
    "house",
    "farm",
    "mill",
    "bakery",
    "woodcutter",
    "storehouse",
    "chapel",
    "market",
    "watchpost",
    "tradingpost",
    "garrison",
  ]);
  for (const e of sim.state.buildingWorld.query("building")) {
    const id = e.id;
    if (id === undefined) continue;
    const rs = sim.state.buildingState.get(id);
    const def = getProductionDef(e.building.type);
    if (rs === undefined || def === undefined) continue;
    if (!wooden.has(e.building.type)) continue;
    if (def.outputGood === undefined) continue;
    if (rs.workerCount === 1) return { entity: e, rs, id };
  }
  return null;
}

function forceIgnite(sim: CitadelSimResult, id: number, burnTicksLeft: number): void {
  const fs: BuildingFireState = { burning: true, burnTicksLeft, destroyed: false };
  localPlayer(sim.state).fireState.set(id, fs);
}

describe("ghost-worker — demolish releases the assigned villager", () => {
  it("demolishing an occupied workplace re-idles the villager (not a zombie) and keeps it reassignable", () => {
    const sim = buildProvenTown();
    tickTo(sim, 30);

    const target = findStaffedWoodenProducer(sim);
    expect(target).not.toBeNull();
    const targetType = target!.entity.building.type;
    const b = {
      x: target!.entity.building.x,
      y: target!.entity.building.y,
      w: target!.entity.building.w,
      h: target!.entity.building.h,
    };
    const workersBefore = villagersAt(sim, b);
    expect(workersBefore.length).toBe(1);
    const popBefore = localPlayer(sim.state).population;

    sim.commands.enqueue({ type: "demolish", payload: { x: b.x, y: b.y } });
    sim.scheduler.tick({ tick: 30 * TICKS_PER_DAY + 1 });

    const stillThere = sim.state.buildingState.has(target!.id);
    expect(stillThere).toBe(false);
    expect(villagersAt(sim, b).length).toBe(0);
    expect(localPlayer(sim.state).population).toBe(popBefore);

    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: targetType, x: b.x, y: b.y } });
    tickTo2(sim, 30 * TICKS_PER_DAY + 2, 4 * TICKS_PER_DAY);
    let staffed = false;
    for (const e of sim.state.buildingWorld.query("building")) {
      if (e.building.x !== b.x || e.building.y !== b.y) continue;
      const rs = e.id !== undefined ? sim.state.buildingState.get(e.id) : undefined;
      if (rs !== undefined && rs.workerCount > 0) staffed = true;
    }
    expect(staffed).toBe(true);
  });
});

function tickTo2(sim: CitadelSimResult, startTick: number, count: number): void {
  for (let i = 0; i < count; i++) sim.scheduler.tick({ tick: startTick + i });
}

describe("ghost-worker — fire smoulder keeps the same worker", () => {
  it("a burning building suppresses production without losing/duplicating its worker; recovers on extinguish", () => {
    const sim = buildProvenTown();
    tickTo(sim, 30);

    const target = findStaffedWoodenProducer(sim);
    expect(target).not.toBeNull();
    const b = {
      x: target!.entity.building.x,
      y: target!.entity.building.y,
      w: target!.entity.building.w,
      h: target!.entity.building.h,
    };
    const workerBefore = villagersAt(sim, b);
    expect(workerBefore.length).toBe(1);
    const workerId = workerBefore[0]!;
    const workerCountBefore = target!.rs.workerCount;
    expect(workerCountBefore).toBe(1);

    forceIgnite(sim, target!.id, 40);

    let tick = 30 * TICKS_PER_DAY + 1;
    let sawSuppressed = false;
    let maxWorkersDuringFire = 0;
    for (let guard = 0; guard < 10 * TICKS_PER_DAY; guard++) {
      sim.scheduler.tick({ tick });
      tick++;
      const rs = sim.state.buildingState.get(target!.id);
      const fs = localPlayer(sim.state).fireState.get(target!.id);
      if (rs?.suppressed === true) sawSuppressed = true;
      maxWorkersDuringFire = Math.max(maxWorkersDuringFire, villagersAt(sim, b).length);
      if (fs === undefined || fs.burning === false) break;
    }

    expect(sawSuppressed).toBe(true);
    expect(maxWorkersDuringFire).toBe(1);

    const fsAfter = localPlayer(sim.state).fireState.get(target!.id);
    expect(fsAfter?.destroyed ?? false).toBe(false);
    expect(sim.state.buildingState.has(target!.id)).toBe(true);

    sim.scheduler.tick({ tick });
    tick++;

    const rsAfter = sim.state.buildingState.get(target!.id);
    expect(rsAfter?.suppressed === true).toBe(false);
    expect(rsAfter?.workerCount).toBe(1);
    const workersAfter = villagersAt(sim, b);
    expect(workersAfter).toEqual([workerId]);

    const bufStart = rsAfter?.outputBuffer ?? 0;
    let bufMax = bufStart;
    for (let i = 0; i < 3 * TICKS_PER_DAY; i++) {
      sim.scheduler.tick({ tick });
      tick++;
      bufMax = Math.max(bufMax, sim.state.buildingState.get(target!.id)?.outputBuffer ?? 0);
    }
    expect(villagersAt(sim, b)).toEqual([workerId]);
    expect(bufMax).toBeGreaterThanOrEqual(bufStart);
  });
});

describe("ghost-worker — sharp-mode fire destruction releases workers", () => {
  it("cozyThreats:false burn-down despawns the building AND re-idles its worker (no zombie)", () => {
    const sim = buildProvenTown({ cozyThreats: false });
    tickTo(sim, 30);

    const target = findStaffedWoodenProducer(sim);
    expect(target).not.toBeNull();
    const b = {
      x: target!.entity.building.x,
      y: target!.entity.building.y,
      w: target!.entity.building.w,
      h: target!.entity.building.h,
    };
    const workerBefore = villagersAt(sim, b);
    expect(workerBefore.length).toBe(1);
    const workerId = workerBefore[0]!;

    forceIgnite(sim, target!.id, 20);

    let tick = 30 * TICKS_PER_DAY + 1;
    let destroyed = false;
    for (let guard = 0; guard < 10 * TICKS_PER_DAY; guard++) {
      sim.scheduler.tick({ tick });
      tick++;
      if (!sim.state.buildingState.has(target!.id)) {
        destroyed = true;
        break;
      }
    }

    expect(destroyed).toBe(true);
    expect(villagersAt(sim, b).length).toBe(0);
    const stillAlive = [...sim.state.villagerWorld.query("villager")].some((e) => e.villager.id === workerId);
    expect(stillAlive).toBe(true);
  });
});
