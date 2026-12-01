import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import { makePlayerState } from "../sim-state";
import type { SimState } from "../sim-state";
import { VillagerSystem } from "./villager-system";
import type { VillagerComponent } from "../entities/villager";
import type { BuildingRuntimeState } from "../entities/building";

function addBuilding(
  state: SimState,
  type: string,
  x: number,
  y: number,
  w: number,
  h: number,
  ownerId: number,
): number {
  const entity = state.buildingWorld.spawn({ building: { type, x, y, w, h, ownerId } });
  const rs: BuildingRuntimeState = {
    outputBuffer: 0,
    workerCount: 0,
    connected: true,
    productionTick: 0,
    level: 1,
  };
  state.buildingState.set(entity.id!, rs);
  return entity.id!;
}

function addIdleVillager(state: SimState, ownerId: number, homeX: number, homeY: number): VillagerComponent {
  const v: VillagerComponent = {
    id: state.nextVillagerId++,
    ownerId,
    homeX,
    homeY,
    workX: 0,
    workY: 0,
    storeX: 0,
    storeY: 0,
    fsm: "idle",
    pathX: [],
    pathY: [],
    pathStep: 0,
    carryGood: null,
    carryAmount: 0,
    ticksAtWork: 0,
  };
  state.villagerWorld.spawn({ villager: v });
  return v;
}

function setup(): { state: SimState; p0FarmId: number; p1FarmId: number } {
  const sim = bootstrapSim({ seed: 1, ticksPerDay: 20, worldWidth: 96, worldHeight: 96 });
  sim.state.players.push(makePlayerState(1));
  const p0FarmId = addBuilding(sim.state, "farm", 28, 30, 3, 3, 0);
  addBuilding(sim.state, "storehouse", 24, 30, 3, 2, 0);
  const p1FarmId = addBuilding(sim.state, "farm", 50, 30, 3, 3, 1);
  addBuilding(sim.state, "storehouse", 54, 30, 3, 2, 1);
  return { state: sim.state, p0FarmId, p1FarmId };
}

describe("Citadel 38 P1#5 — villager owner filter", () => {
  it("a player-1 villager skips the NEARER rival farm for its own (farther) farm", () => {
    const { state, p0FarmId, p1FarmId } = setup();
    const v = addIdleVillager(state, 1, 30, 30);

    new VillagerSystem(state).run({ tick: 0 });

    expect(v.fsm).toBe("walkToWork");
    expect({ x: v.workX, y: v.workY }).toEqual({ x: 51, y: 31 });
    expect({ x: v.storeX, y: v.storeY }).toEqual({ x: 55, y: 31 });
    expect(state.buildingState.get(p0FarmId)!.workerCount).toBe(0);
    expect(state.buildingState.get(p1FarmId)!.workerCount).toBe(1);
  });

  it("normal nearest-workplace assignment still works within an owner (control)", () => {
    const { state, p0FarmId, p1FarmId } = setup();
    const v = addIdleVillager(state, 0, 30, 30);

    new VillagerSystem(state).run({ tick: 0 });

    expect(v.fsm).toBe("walkToWork");
    expect({ x: v.workX, y: v.workY }).toEqual({ x: 29, y: 31 });
    expect(state.buildingState.get(p0FarmId)!.workerCount).toBe(1);
    expect(state.buildingState.get(p1FarmId)!.workerCount).toBe(0);
  });
});
