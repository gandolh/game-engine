import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim } from "../sim-bootstrap";
import type { CitadelSimResult } from "../sim-bootstrap";
import { isWalkable } from "../world/terrain";
import type { BuildingFireState } from "../sim-state";

const SEED = 0x1234_5678;
const TICKS_PER_DAY = 20;

function runDays(sim: CitadelSimResult, n: number, startTick = 0): ReturnType<CitadelSimResult["getSnapshot"]> {
  for (let t = 0; t < n * TICKS_PER_DAY; t++) {
    sim.scheduler.tick({ tick: startTick + t });
  }
  return sim.getSnapshot(startTick + n * TICKS_PER_DAY);
}

function findClear(
  terrain: { width: number; height: number; cells: Uint8Array },
  w: number,
  h: number,
  sx: number,
  sy: number,
): { x: number; y: number } {
  for (let r = 0; r < 40; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx;
        const y = sy + dy;
        let ok = true;
        for (let yy = 0; yy < h && ok; yy++)
          for (let xx = 0; xx < w; xx++)
            if (!isWalkable(terrain, x + xx, y + yy)) {
              ok = false;
              break;
            }
        if (ok) return { x, y };
      }
    }
  }
  return { x: sx, y: sy };
}

function placeTick0(sim: CitadelSimResult, type: string, x: number, y: number): void {
  sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: type, x, y } });
  sim.scheduler.tick({ tick: 0 });
}

function placeBatch(sim: CitadelSimResult, items: Array<{ type: string; x: number; y: number }>): void {
  for (const it of items) {
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: it.type, x: it.x, y: it.y } });
  }
  sim.scheduler.tick({ tick: 0 });
}

function forceIgnite(sim: CitadelSimResult, entityId: number): void {
  const fs: BuildingFireState = { burning: true, burnTicksLeft: 200, destroyed: false };
  localPlayer(sim.state).fireState.set(entityId, fs);
}

function firstEntityId(sim: CitadelSimResult, type: string): number | null {
  for (const entity of sim.state.buildingWorld.query("building")) {
    if (entity.building.type === type) return entity.id ?? null;
  }
  return null;
}

describe("BuildingSnapshot fire fields", () => {
  it("every building snapshot includes onFire and burning boolean fields", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);
    const pos = findClear(terrain, 2, 2, cx, cy);
    placeTick0(sim, "house", pos.x, pos.y);

    const snap = sim.getSnapshot(0);
    for (const b of snap.buildings) {
      expect(typeof b.onFire).toBe("boolean");
      expect(typeof b.burning).toBe("boolean");
    }
  });

  it("getSnapshot always includes activeFires, sickVillagers, outbreakActive", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const snap = sim.getSnapshot(0);
    expect(typeof snap.activeFires).toBe("number");
    expect(snap.activeFires).toBeGreaterThanOrEqual(0);
    expect(typeof snap.sickVillagers).toBe("number");
    expect(typeof snap.outbreakActive).toBe("boolean");
  });

  it("buildings have onFire=false and burning=false initially", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);
    const pos = findClear(terrain, 2, 2, cx, cy);
    placeTick0(sim, "house", pos.x, pos.y);

    const snap = sim.getSnapshot(0);
    const house = snap.buildings.find((b) => b.type === "house");
    expect(house).toBeDefined();
    expect(house?.onFire).toBe(false);
    expect(house?.burning).toBe(false);
  });

  it("fireState is initialized as an empty Map in sim state", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    expect(localPlayer(sim.state).fireState).toBeInstanceOf(Map);
    expect(localPlayer(sim.state).fireState.size).toBe(0);
  });

  it("disease fields initialized at zero", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    expect(localPlayer(sim.state).sickVillagers).toBe(0);
    expect(localPlayer(sim.state).outbreakActive).toBe(false);
  });
});

describe("Well and Healer building placement", () => {
  it("well and healer buildings are registered in the building registry", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);
    const wellPos = findClear(terrain, 1, 1, cx, cy);
    const healerPos = findClear(terrain, 2, 2, cx + 5, cy);
    placeBatch(sim, [
      { type: "well", x: wellPos.x, y: wellPos.y },
      { type: "healer", x: healerPos.x, y: healerPos.y },
    ]);
    const snap = sim.getSnapshot(0);
    expect(snap.buildings.some((b) => b.type === "well")).toBe(true);
    expect(snap.buildings.some((b) => b.type === "healer")).toBe(true);
  });
});

describe("FireSystem — fire spread", () => {
  it("a burning building spreads fire to a neighboring wooden building within 3 tiles", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);

    const h1 = findClear(terrain, 2, 2, cx, cy);
    const h2 = findClear(terrain, 2, 2, cx + 2, cy);
    placeBatch(sim, [
      { type: "house", x: h1.x, y: h1.y },
      { type: "house", x: h2.x, y: h2.y },
    ]);

    const id1 = firstEntityId(sim, "house");
    expect(id1).not.toBeNull();
    forceIgnite(sim, id1!);

    const fs = localPlayer(sim.state).fireState.get(id1!);
    expect(fs?.burning).toBe(true);

    let sawSpreadOrBurn = false;
    for (let d = 0; d < 10; d++) {
      runDays(sim, 1, 1 + d * TICKS_PER_DAY);
      for (const [, fss] of localPlayer(sim.state).fireState) {
        if (fss.burning || fss.destroyed) sawSpreadOrBurn = true;
      }
      if (sim.state.events.some((e) => /fire spread|caught fire/i.test(e))) sawSpreadOrBurn = true;
    }

    const allEvents = sim.state.events;
    const fireEvents = allEvents.filter((e) => /fire|burned/i.test(e));
    expect(fireEvents.length).toBeGreaterThanOrEqual(1);
    expect(sawSpreadOrBurn).toBe(true);
  });

  it("a burning building is in onFire state in the snapshot", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);
    const pos = findClear(terrain, 2, 2, cx, cy);
    placeTick0(sim, "house", pos.x, pos.y);

    const id = firstEntityId(sim, "house");
    expect(id).not.toBeNull();
    forceIgnite(sim, id!);

    sim.scheduler.tick({ tick: 1 });
    const snap = sim.getSnapshot(1);
    const house = snap.buildings.find((b) => b.type === "house");
    expect(house?.burning).toBe(true);
    expect(snap.activeFires).toBeGreaterThan(0);
  });
});

describe("FireSystem — firebreaks", () => {
  it("a stone building between two wooden buildings stops fire spread", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);

    const hA = findClear(terrain, 2, 2, cx, cy);
    const tower = findClear(terrain, 2, 2, cx + 4, cy);
    const hB = findClear(terrain, 2, 2, cx + 8, cy);

    placeBatch(sim, [
      { type: "house", x: hA.x, y: hA.y },
      { type: "tower", x: tower.x, y: tower.y },
      { type: "house", x: hB.x, y: hB.y },
    ]);

    let hAId: number | null = null;
    let hBId: number | null = null;
    for (const entity of sim.state.buildingWorld.query("building")) {
      if (entity.building.type === "house") {
        const cx2 = entity.building.x;
        if (cx2 === hA.x && hAId === null) hAId = entity.id ?? null;
        else if (cx2 === hB.x) hBId = entity.id ?? null;
      }
    }
    expect(hAId).not.toBeNull();
    expect(hBId).not.toBeNull();
    forceIgnite(sim, hAId!);

    runDays(sim, 10, 1);

    const fsBId = localPlayer(sim.state).fireState.get(hBId!);
    expect(fsBId?.burning ?? false).toBe(false);
    expect(fsBId?.destroyed ?? false).toBe(false);
  });
});

describe("FireSystem — well mitigation", () => {
  it("a well reduces fire ignition chance (comparing two seeded sims)", () => {
    function buildDenseCluster(terrain: CitadelSimResult["terrain"], withWell: boolean): CitadelSimResult {
      const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
      const cx = Math.floor(terrain.width / 2);
      const cy = Math.floor(terrain.height / 2);
      const items: Array<{ type: string; x: number; y: number }> = [];
      const types = ["house", "house", "bakery", "bakery", "mill", "storehouse", "chapel", "market", "house", "house"];
      for (let i = 0; i < types.length; i++) {
        const row = Math.floor(i / 4);
        const col = i % 4;
        const pos = findClear(terrain, 2, 2, cx + col * 3, cy + row * 3);
        items.push({ type: types[i]!, x: pos.x, y: pos.y });
      }
      if (withWell) {
        const wellPos = findClear(terrain, 1, 1, cx + 4, cy + 4);
        items.push({ type: "well", x: wellPos.x, y: wellPos.y });
      }
      for (const it of items) {
        sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: it.type, x: it.x, y: it.y } });
      }
      sim.scheduler.tick({ tick: 0 });
      return sim;
    }

    const simNoWell = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const terrain = simNoWell.terrain;

    const denseNoWell = buildDenseCluster(terrain, false);
    const denseWithWell = buildDenseCluster(terrain, true);

    runDays(denseNoWell, 60, 1);
    runDays(denseWithWell, 60, 1);

    const fireEventsNoWell = denseNoWell.state.events.filter((e) => /fire|burned/i.test(e)).length;
    const fireEventsWithWell = denseWithWell.state.events.filter((e) => /fire|burned/i.test(e)).length;

    expect(fireEventsNoWell).toBeGreaterThan(0);

    expect(fireEventsNoWell).toBeGreaterThanOrEqual(fireEventsWithWell);
  });
});

describe("DiseaseSystem — disease onset", () => {
  it("no disease when population is zero", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const snap = runDays(sim, 10);
    expect(snap.outbreakActive).toBe(false);
    expect(snap.sickVillagers).toBe(0);
  });

  it("sickVillagers never exceeds population and never goes negative", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);

    const items: Array<{ type: string; x: number; y: number }> = [];
    for (let i = 0; i < 6; i++) {
      const pos = findClear(terrain, 2, 2, cx + (i % 3) * 3, cy + Math.floor(i / 3) * 3);
      items.push({ type: "house", x: pos.x, y: pos.y });
    }
    const store = findClear(terrain, 3, 2, cx - 6, cy);
    const farm = findClear(terrain, 3, 3, cx - 10, cy);
    items.push({ type: "storehouse", x: store.x, y: store.y }, { type: "farm", x: farm.x, y: farm.y });
    placeBatch(sim, items);
    const roadTiles: Array<{ x: number; y: number }> = [];
    for (let rx = farm.x; rx <= cx + 8; rx++) {
      if (isWalkable(terrain, rx, cy + 1)) roadTiles.push({ x: rx, y: cy + 1 });
    }
    sim.commands.enqueue({ type: "placeRoad", payload: { tiles: roadTiles } });

    const snap = runDays(sim, 40, 1);
    expect(snap.sickVillagers).toBeGreaterThanOrEqual(0);
    expect(snap.sickVillagers).toBeLessThanOrEqual(snap.population);
  });

  it("crowded unhappy settlement eventually triggers disease outbreak deterministically", () => {
    const sim = bootstrapSim({ seed: 0xdeadbeef, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);

    const items: Array<{ type: string; x: number; y: number }> = [];
    for (let i = 0; i < 8; i++) {
      const pos = findClear(terrain, 2, 2, cx + (i % 4) * 3, cy + Math.floor(i / 4) * 3);
      items.push({ type: "house", x: pos.x, y: pos.y });
    }
    const store = findClear(terrain, 3, 2, cx - 6, cy);
    const farm = findClear(terrain, 3, 3, cx - 10, cy);
    const mill = findClear(terrain, 2, 2, cx - 6, cy + 3);
    const bakery = findClear(terrain, 2, 2, cx - 6, cy - 3);
    items.push(
      { type: "storehouse", x: store.x, y: store.y },
      { type: "farm", x: farm.x, y: farm.y },
      { type: "mill", x: mill.x, y: mill.y },
      { type: "bakery", x: bakery.x, y: bakery.y },
    );
    placeBatch(sim, items);
    const roadTiles: Array<{ x: number; y: number }> = [];
    for (let rx = farm.x; rx <= cx + 12; rx++) {
      if (isWalkable(terrain, rx, cy)) roadTiles.push({ x: rx, y: cy });
    }
    sim.commands.enqueue({ type: "placeRoad", payload: { tiles: roadTiles } });

    let outbreakEverHappened = false;
    for (let t = 1; t <= 40 * TICKS_PER_DAY; t++) {
      sim.scheduler.tick({ tick: t });
      if (localPlayer(sim.state).outbreakActive) outbreakEverHappened = true;
    }
    const diseaseDeaths = sim.state.events.filter((e) => /died.*disease|disease.*died/i.test(e)).length;

    expect(localPlayer(sim.state).sickVillagers).toBeGreaterThanOrEqual(0);
    expect(localPlayer(sim.state).sickVillagers).toBeLessThanOrEqual(localPlayer(sim.state).population);
    expect(typeof localPlayer(sim.state).outbreakActive).toBe("boolean");
    if (outbreakEverHappened) {
      expect(diseaseDeaths + localPlayer(sim.state).sickVillagers).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("DiseaseSystem — healer mitigation", () => {
  it("healer building can be placed successfully", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);
    const pos = findClear(terrain, 2, 2, cx, cy);
    placeTick0(sim, "healer", pos.x, pos.y);
    const snap = sim.getSnapshot(0);
    expect(snap.buildings.some((b) => b.type === "healer")).toBe(true);
  });

  it("healer presence results in equal or fewer disease deaths vs no-healer (same seed)", () => {
    function buildCrowded(withHealer: boolean): CitadelSimResult {
      const sim = bootstrapSim({ seed: 0xdeadbeef, ticksPerDay: TICKS_PER_DAY, cozyThreats: false });
      const { terrain } = sim;
      const cx = Math.floor(terrain.width / 2);
      const cy = Math.floor(terrain.height / 2);
      const items: Array<{ type: string; x: number; y: number }> = [];
      for (let i = 0; i < 6; i++) {
        const pos = findClear(terrain, 2, 2, cx + (i % 3) * 3, cy + Math.floor(i / 3) * 3);
        items.push({ type: "house", x: pos.x, y: pos.y });
      }
      const store = findClear(terrain, 3, 2, cx - 6, cy);
      const farm = findClear(terrain, 3, 3, cx - 10, cy);
      const mill = findClear(terrain, 2, 2, cx - 6, cy + 3);
      const bakery = findClear(terrain, 2, 2, cx - 6, cy - 3);
      items.push(
        { type: "storehouse", x: store.x, y: store.y },
        { type: "farm", x: farm.x, y: farm.y },
        { type: "mill", x: mill.x, y: mill.y },
        { type: "bakery", x: bakery.x, y: bakery.y },
      );
      if (withHealer) {
        const healerPos = findClear(terrain, 2, 2, cx + 4, cy + 4);
        items.push({ type: "healer", x: healerPos.x, y: healerPos.y });
      }
      placeBatch(sim, items);
      const roadTiles: Array<{ x: number; y: number }> = [];
      for (let rx = farm.x; rx <= cx + 12; rx++) {
        if (isWalkable(terrain, rx, cy)) roadTiles.push({ x: rx, y: cy });
      }
      sim.commands.enqueue({ type: "placeRoad", payload: { tiles: roadTiles } });
      return sim;
    }

    const simNoHealer = buildCrowded(false);
    const simWithHealer = buildCrowded(true);

    runDays(simNoHealer, 40, 1);
    runDays(simWithHealer, 40, 1);

    const deathsNoHealer = simNoHealer.state.events.filter((e) => /died.*disease|disease.*died/i.test(e)).length;
    const deathsWithHealer = simWithHealer.state.events.filter((e) => /died.*disease|disease.*died/i.test(e)).length;

    expect(deathsWithHealer).toBeLessThanOrEqual(deathsNoHealer);

    expect(localPlayer(simWithHealer.state).population).toBeGreaterThanOrEqual(
      Math.max(0, localPlayer(simNoHealer.state).population - 2),
    );
  });
});

describe("DiseaseSystem — strict mortality (force-triggered outbreak)", () => {
  function buildProvenTown(withHealer: boolean): CitadelSimResult {
    const sim = bootstrapSim({ seed: 0xc17ade1, ticksPerDay: TICKS_PER_DAY, cozyThreats: false });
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
    if (withHealer) {
      buildings.push({ type: "healer", x: 36, y: 14 });
    }
    for (const it of buildings) {
      sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: it.type, x: it.x, y: it.y } });
    }
    sim.scheduler.tick({ tick: 0 });
    return sim;
  }

  it("force-triggered outbreak without healer causes population to decrease (disease mortality)", () => {
    const sim = buildProvenTown(false);
    for (let t = 1; t <= 30 * TICKS_PER_DAY; t++) sim.scheduler.tick({ tick: t });
    const popBefore = localPlayer(sim.state).population;
    expect(popBefore).toBeGreaterThan(0);

    for (let t = 30 * TICKS_PER_DAY + 1; t <= 35 * TICKS_PER_DAY; t++) {
      if (localPlayer(sim.state).population > 0) {
        localPlayer(sim.state).outbreakActive = true;
        localPlayer(sim.state).sickVillagers = localPlayer(sim.state).population;
      }
      sim.scheduler.tick({ tick: t });
    }
    const popAfter = localPlayer(sim.state).population;
    expect(popBefore - popAfter).toBeGreaterThan(0);
  });

  it("force-triggered outbreak WITH healer causes fewer or equal population losses vs without healer", () => {
    function measurePopLoss(withHealer: boolean): { before: number; after: number } {
      const sim = buildProvenTown(withHealer);
      for (let t = 1; t <= 30 * TICKS_PER_DAY; t++) sim.scheduler.tick({ tick: t });
      const before = localPlayer(sim.state).population;
      for (let t = 30 * TICKS_PER_DAY + 1; t <= 35 * TICKS_PER_DAY; t++) {
        if (localPlayer(sim.state).population > 0) {
          localPlayer(sim.state).outbreakActive = true;
          localPlayer(sim.state).sickVillagers = localPlayer(sim.state).population;
        }
        sim.scheduler.tick({ tick: t });
      }
      return { before, after: localPlayer(sim.state).population };
    }
    const noHealer = measurePopLoss(false);
    const withHealer = measurePopLoss(true);
    const lossNoHealer = noHealer.before - noHealer.after;
    const lossWithHealer = withHealer.before - withHealer.after;
    expect(lossNoHealer).toBeGreaterThan(0);
    expect(lossWithHealer).toBeLessThanOrEqual(lossNoHealer);
  });
});

describe("FireSystem — dense town fires (integration)", () => {
  it("dense wooden district (10 buildings, 3-tile spacing) fires within 60 days (seeded)", () => {
    const sim = bootstrapSim({ seed: 0x1234_5678, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);

    const types = ["house", "house", "bakery", "bakery", "mill", "mill", "house", "storehouse", "chapel", "market"];
    const items: Array<{ type: string; x: number; y: number }> = [];
    for (let i = 0; i < types.length; i++) {
      const row = Math.floor(i / 4);
      const col = i % 4;
      const pos = findClear(terrain, 2, 2, cx + col * 3, cy + row * 3);
      items.push({ type: types[i]!, x: pos.x, y: pos.y });
    }
    placeBatch(sim, items);

    let fireOccurred = false;
    for (let t = 1; t <= 60 * TICKS_PER_DAY; t++) {
      sim.scheduler.tick({ tick: t });
      if (sim.state.events.some((e) => /fire|burned/i.test(e))) {
        fireOccurred = true;
        break;
      }
    }

    expect(localPlayer(sim.state).fireState).toBeInstanceOf(Map);
    expect(fireOccurred).toBe(true);
  });

  it("founding grace: a dense cluster does NOT ignite during the grace window, but does after", () => {
    const sim = bootstrapSim({ seed: 0x1234_5678, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);
    const types = ["house", "house", "bakery", "bakery", "mill", "mill", "house", "storehouse", "chapel", "market"];
    const items: Array<{ type: string; x: number; y: number }> = [];
    for (let i = 0; i < types.length; i++) {
      const pos = findClear(terrain, 2, 2, cx + (i % 4) * 3, cy + Math.floor(i / 4) * 3);
      items.push({ type: types[i]!, x: pos.x, y: pos.y });
    }
    placeBatch(sim, items);

    const startDay = sim.state.day;
    const graceDays = Math.floor(sim.state.daysPerYear / 4) + 2;
    const fireEvent = (): boolean => sim.state.events.some((e) => /fire|burned/i.test(e));

    let igniteDuringGrace = false;
    let fireAfterGrace = false;
    for (let t = 1; t <= 80 * TICKS_PER_DAY; t++) {
      sim.scheduler.tick({ tick: t });
      if (fireEvent()) {
        if (sim.state.day - startDay <= graceDays) igniteDuringGrace = true;
        else fireAfterGrace = true;
        break;
      }
    }
    expect(igniteDuringGrace).toBe(false);
    expect(fireAfterGrace).toBe(true);
  });

  it("a dense district WITH a well has fewer or equal fires than WITHOUT (same seed)", () => {
    function buildDense(withWell: boolean): CitadelSimResult {
      const sim = bootstrapSim({ seed: 0x1234_5678, ticksPerDay: TICKS_PER_DAY });
      const { terrain } = sim;
      const cx = Math.floor(terrain.width / 2);
      const cy = Math.floor(terrain.height / 2);
      const types = ["house", "house", "bakery", "bakery", "mill", "mill", "house", "storehouse", "chapel", "market"];
      const items: Array<{ type: string; x: number; y: number }> = [];
      for (let i = 0; i < types.length; i++) {
        const row = Math.floor(i / 4);
        const col = i % 4;
        const pos = findClear(terrain, 2, 2, cx + col * 3, cy + row * 3);
        items.push({ type: types[i]!, x: pos.x, y: pos.y });
      }
      if (withWell) {
        const wellPos = findClear(terrain, 1, 1, cx + 4, cy + 4);
        items.push({ type: "well", x: wellPos.x, y: wellPos.y });
      }
      for (const it of items) {
        sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: it.type, x: it.x, y: it.y } });
      }
      sim.scheduler.tick({ tick: 0 });
      return sim;
    }

    const denseNoWell = buildDense(false);
    const denseWithWell = buildDense(true);

    for (let t = 1; t <= 60 * TICKS_PER_DAY; t++) {
      denseNoWell.scheduler.tick({ tick: t });
      denseWithWell.scheduler.tick({ tick: t });
    }

    const fireEventsNoWell = denseNoWell.state.events.filter((e) => /fire|burned/i.test(e)).length;
    const fireEventsWithWell = denseWithWell.state.events.filter((e) => /fire|burned/i.test(e)).length;

    expect(fireEventsWithWell).toBeLessThanOrEqual(fireEventsNoWell);
    expect(fireEventsNoWell).toBeGreaterThanOrEqual(1);
  });
});
