import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import { removeOneVillager } from "../sim-state";
import { VillagerSystem } from "./villager-system";
import type { SimState, PlayerState } from "../sim-state";
import type { VillagerComponent } from "../entities/villager";

function spawnProducer(state: SimState, type: string, x: number, y: number): number {
  const e = state.buildingWorld.spawn({ building: { type, x, y, w: 2, h: 2, ownerId: state.players[0]!.id } });
  state.buildingState.set(e.id!, { outputBuffer: 0, workerCount: 1, connected: true, productionTick: -1000, level: 1 });
  return e.id!;
}

function spawnWorkerAt(state: SimState, workX: number, workY: number): number {
  const p = state.players[0]!;
  const id = state.nextVillagerId++;
  const v: VillagerComponent = {
    id,
    ownerId: p.id,
    homeX: workX,
    homeY: workY,
    workX,
    workY,
    storeX: workX,
    storeY: workY,
    fsm: "work",
    pathX: [],
    pathY: [],
    pathStep: 0,
    carryGood: null,
    carryAmount: 0,
    ticksAtWork: 0,
  };
  state.villagerWorld.spawn({ villager: v });
  p.population++;
  return id;
}

function idsOf(state: SimState, p: PlayerState): number[] {
  const out: number[] = [];
  for (const e of state.villagerWorld.query("villager")) if (e.villager.ownerId === p.id) out.push(e.villager.id);
  return out.sort((a, b) => a - b);
}

describe("removeOneVillager — preferRedundant drops a glutted-producer worker, not the newest", () => {
  function setup(): { state: SimState; p: PlayerState; farmWorker: number; newestBakeryWorker: number } {
    const state = bootstrapSim({ seed: 0xd1, ticksPerDay: 20 }).state;
    const p = state.players[0]!;
    const farm = state.buildingWorld.spawn({ building: { type: "farm", x: 30, y: 30, w: 3, h: 3, ownerId: p.id } });
    state.buildingState.set(farm.id!, {
      outputBuffer: 0,
      workerCount: 1,
      connected: true,
      productionTick: -1000,
      level: 1,
    });
    spawnProducer(state, "bakery", 40, 40);
    p.stockpiles.grain = 500;
    p.stockpiles.bread = 0;
    const farmWorker = spawnWorkerAt(state, 31, 31);
    const newestBakeryWorker = spawnWorkerAt(state, 41, 41);
    return { state, p, farmWorker, newestBakeryWorker };
  }

  it("drops the redundant farm worker (glutted grain), sparing the newest bakery arrival", () => {
    const { state, p, farmWorker, newestBakeryWorker } = setup();
    expect(removeOneVillager(state, p, { preferRedundant: true })).toBe(true);
    const remaining = idsOf(state, p);
    expect(remaining).not.toContain(farmWorker);
    expect(remaining).toContain(newestBakeryWorker);
    expect(p.population).toBe(1);
  });

  it("without the flag it still drops the NEWEST (unchanged default for disease/raids)", () => {
    const { state, p, farmWorker, newestBakeryWorker } = setup();
    expect(removeOneVillager(state, p)).toBe(true);
    const remaining = idsOf(state, p);
    expect(remaining).toContain(farmWorker);
    expect(remaining).not.toContain(newestBakeryWorker);
  });

  it("falls back to the newest when NO worker is on a glutted producer", () => {
    const { state, p, farmWorker, newestBakeryWorker } = setup();
    p.stockpiles.grain = 5;
    expect(removeOneVillager(state, p, { preferRedundant: true })).toBe(true);
    const remaining = idsOf(state, p);
    expect(remaining).toContain(farmWorker);
    expect(remaining).not.toContain(newestBakeryWorker);
  });
});

describe("VillagerSystem — the glut-skip steers a new worker to the scarce bottleneck", () => {
  function town(grain: number): { state: SimState; farm2: number; bakery2: number } {
    const state = bootstrapSim({ seed: 0xd2, ticksPerDay: 20 }).state;
    const p = state.players[0]!;
    const mk = (type: string, x: number, y: number, w: number, h: number, workers: number): number => {
      const e = state.buildingWorld.spawn({ building: { type, x, y, w, h, ownerId: p.id } });
      state.buildingState.set(e.id!, {
        outputBuffer: 0,
        workerCount: workers,
        connected: true,
        productionTick: -1000,
        level: 1,
      });
      return e.id!;
    };
    mk("farm", 20, 20, 3, 3, 1);
    const farm2 = mk("farm", 26, 20, 3, 3, 0);
    mk("bakery", 20, 26, 2, 2, 1);
    const bakery2 = mk("bakery", 26, 26, 2, 2, 0);
    p.stockpiles.grain = grain;
    p.stockpiles.bread = 0;
    p.population = 4;
    state.villagerWorld.spawn({
      villager: {
        id: state.nextVillagerId++,
        ownerId: p.id,
        homeX: 27,
        homeY: 21,
        workX: 27,
        workY: 21,
        storeX: 27,
        storeY: 21,
        fsm: "idle",
        pathX: [],
        pathY: [],
        pathStep: 0,
        carryGood: null,
        carryAmount: 0,
        ticksAtWork: 0,
      },
    });
    new VillagerSystem(state).run({ tick: 0 });
    return { state, farm2, bakery2 };
  }

  it("with grain glutted, the villager staffs the second BAKERY, not the second farm", () => {
    const { state, farm2, bakery2 } = town(500);
    expect(state.buildingState.get(bakery2)!.workerCount).toBe(1);
    expect(state.buildingState.get(farm2)!.workerCount).toBe(0);
  });

  it("with grain NOT glutted, the normal tier order wins — it staffs the second farm", () => {
    const { state, farm2, bakery2 } = town(5);
    expect(state.buildingState.get(farm2)!.workerCount).toBe(1);
    expect(state.buildingState.get(bakery2)!.workerCount).toBe(0);
  });
});
