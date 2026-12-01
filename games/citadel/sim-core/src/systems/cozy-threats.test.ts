import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim } from "../sim-bootstrap";
import type { CitadelSimResult } from "../sim-bootstrap";
import { isWalkable } from "../world/terrain";
import type { BuildingFireState } from "../sim-state";
import { grainMultiplier } from "../world/seasons";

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

function placeBatch(sim: CitadelSimResult, items: Array<{ type: string; x: number; y: number }>): void {
  for (const it of items) {
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: it.type, x: it.x, y: it.y } });
  }
  sim.scheduler.tick({ tick: 0 });
}

function forceIgnite(sim: CitadelSimResult, entityId: number, burnTicksLeft = 60): void {
  const fs: BuildingFireState = { burning: true, burnTicksLeft, destroyed: false };
  localPlayer(sim.state).fireState.set(entityId, fs);
}

function firstEntityId(sim: CitadelSimResult, type: string): number | null {
  for (const entity of sim.state.buildingWorld.query("building")) {
    if (entity.building.type === type) return entity.id ?? null;
  }
  return null;
}

function findGrass(
  terrain: { width: number; height: number; cells: Uint8Array },
  w: number,
  h: number,
  sx: number,
  sy: number,
): { x: number; y: number } {
  return findClear(terrain, w, h, sx, sy);
}

describe("cozy fire — recoverable, never razes", () => {
  it("a force-ignited building extinguishes on its own and is never destroyed (popCap intact)", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);
    const pos = findClear(terrain, 2, 2, cx, cy);
    placeBatch(sim, [{ type: "house", x: pos.x, y: pos.y }]);

    const id = firstEntityId(sim, "house");
    expect(id).not.toBeNull();
    const popCapBefore = localPlayer(sim.state).popCap;
    const buildingCountBefore = sim.getBuildings().filter((b) => b.type === "house").length;

    forceIgnite(sim, id!, 60);
    expect(localPlayer(sim.state).fireState.get(id!)?.burning).toBe(true);

    runDays(sim, 5, 1);

    const fs = localPlayer(sim.state).fireState.get(id!);
    expect(fs?.burning).toBe(false);
    expect(fs?.destroyed).toBe(false);

    const buildingCountAfter = sim.getBuildings().filter((b) => b.type === "house").length;
    expect(buildingCountAfter).toBe(buildingCountBefore);
    const stillPresent = sim.getBuildings().some((b) => b.type === "house" && b.x === pos.x && b.y === pos.y);
    expect(stillPresent).toBe(true);

    expect(localPlayer(sim.state).popCap).toBe(popCapBefore);

    const snap = sim.getSnapshot(1 + 5 * TICKS_PER_DAY);
    const house = snap.buildings.find((b) => b.type === "house");
    expect(house?.onFire).toBe(false);
    expect(house?.burning).toBe(false);
  });
});

describe("cozy fire — dents nearby mood", () => {
  it("a house near a burning building has measurably lower mood than a far-away house", () => {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    const { terrain } = sim;
    const cx = Math.floor(terrain.width / 2);
    const cy = Math.floor(terrain.height / 2);

    const firePos = findClear(terrain, 2, 2, cx, cy);
    const nearPos = findClear(terrain, 2, 2, cx + 2, cy);
    const farPos = findClear(terrain, 2, 2, cx + 30, cy + 30);

    placeBatch(sim, [
      { type: "bakery", x: firePos.x, y: firePos.y },
      { type: "house", x: nearPos.x, y: nearPos.y },
      { type: "house", x: farPos.x, y: farPos.y },
    ]);

    runDays(sim, 3, 1);

    const nearId = sim.getBuildings().find((b) => b.type === "house" && b.x === nearPos.x && b.y === nearPos.y);
    const farId = sim.getBuildings().find((b) => b.type === "house" && b.x === farPos.x && b.y === farPos.y);
    expect(nearId).toBeDefined();
    expect(farId).toBeDefined();
    const nearMoodBefore = nearId!.mood;
    const farMoodBefore = farId!.mood;

    const bakeryId = firstEntityId(sim, "bakery");
    expect(bakeryId).not.toBeNull();
    forceIgnite(sim, bakeryId!, 200);

    runDays(sim, 3, 1 + 3 * TICKS_PER_DAY);

    const nearAfter = sim.getBuildings().find((b) => b.type === "house" && b.x === nearPos.x && b.y === nearPos.y);
    const farAfter = sim.getBuildings().find((b) => b.type === "house" && b.x === farPos.x && b.y === farPos.y);
    expect(nearAfter).toBeDefined();
    expect(farAfter).toBeDefined();

    expect(nearAfter!.mood).toBeLessThan(nearMoodBefore);
    expect(farAfter!.mood).toBeGreaterThan(nearAfter!.mood);
    void farMoodBefore;
  });
});

describe("cozy disease — never kills, always recovers", () => {
  function buildProvenTown(): CitadelSimResult {
    const sim = bootstrapSim({ seed: 0xc17ade1, ticksPerDay: TICKS_PER_DAY });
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

  it("population never drops below its pre-outbreak value and the outbreak ends within a bounded window", () => {
    const sim = buildProvenTown();
    for (let t = 1; t <= 30 * TICKS_PER_DAY; t++) sim.scheduler.tick({ tick: t });
    const popBeforeOutbreak = localPlayer(sim.state).population;
    expect(popBeforeOutbreak).toBeGreaterThan(0);

    let outbreakEnded = false;
    const maxOutbreakDays = 60;
    let t = 30 * TICKS_PER_DAY + 1;
    for (let day = 0; day < maxOutbreakDays; day++) {
      for (let i = 0; i < TICKS_PER_DAY; i++, t++) {
        if (day < 5 && localPlayer(sim.state).population > 0) {
          localPlayer(sim.state).outbreakActive = true;
          localPlayer(sim.state).sickVillagers = localPlayer(sim.state).population;
        }
        sim.scheduler.tick({ tick: t });
      }
      if (!localPlayer(sim.state).outbreakActive && day >= 5) {
        outbreakEnded = true;
        break;
      }
    }

    const popAfterOutbreak = localPlayer(sim.state).population;
    expect(popAfterOutbreak).toBeGreaterThanOrEqual(popBeforeOutbreak);
    expect(outbreakEnded).toBe(true);
    expect(localPlayer(sim.state).outbreakActive).toBe(false);
    expect(localPlayer(sim.state).sickVillagers).toBe(0);
  });
});

describe("cozy raids — pilfer goods, never sack", () => {
  it("a resolved raid decreases stockpiled goods but leaves buildings, population, and the keep intact", () => {
    const sim = bootstrapSim({ seed: 0xc17ade1, ticksPerDay: TICKS_PER_DAY });
    const lp = localPlayer(sim.state);
    lp.tier = "Town";
    const g = findGrass(sim.terrain, 3, 3, 48, 48);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });
    sim.scheduler.tick({ tick: 0 });

    lp.stockpiles.grain = 100;
    lp.stockpiles.wood = 100;
    lp.stockpiles.tools = 50;

    const buildingCountBefore = sim.getBuildings().length;
    const popBefore = lp.population;
    const totalGoodsBefore = Object.values(lp.stockpiles).reduce((a, b) => a + b, 0);

    let raidResolved = false;
    for (let tick = 1; tick < 60 * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });
      if (sim.state.events.some((e) => /made off with some goods|found little worth taking/i.test(e))) {
        raidResolved = true;
        break;
      }
      if (lp.gameOver) break;
    }
    expect(raidResolved).toBe(true);

    const totalGoodsAfter = Object.values(lp.stockpiles).reduce((a, b) => a + b, 0);
    const buildingCountAfter = sim.getBuildings().length;

    expect(totalGoodsAfter).toBeLessThan(totalGoodsBefore);
    expect(buildingCountAfter).toBe(buildingCountBefore);
    expect(lp.population).toBe(popBefore);
    expect(lp.keepSacked).toBe(false);
    expect(lp.gameOver).toBe(false);
  });
});

describe("cozy-copy contract — threat toasts read tended, never a loss", () => {
  function spreadEvents(cozyThreats: boolean): string[] {
    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY, cozyThreats });
    const cx = Math.floor(sim.terrain.width / 2);
    const cy = Math.floor(sim.terrain.height / 2);
    const h1 = findClear(sim.terrain, 2, 2, cx, cy);
    const h2 = findClear(sim.terrain, 2, 2, cx + 2, cy);
    placeBatch(sim, [
      { type: "house", x: h1.x, y: h1.y },
      { type: "house", x: h2.x, y: h2.y },
    ]);
    const id = firstEntityId(sim, "house");
    expect(id).not.toBeNull();
    forceIgnite(sim, id!);
    for (let d = 0; d < 10; d++) runDays(sim, 1, 1 + d * TICKS_PER_DAY);
    return sim.state.events;
  }

  it("cozy fire reads 'smouldering'/'a well', never 'caught fire!'/'fire spread'", () => {
    const events = spreadEvents(true);
    expect(events.some((e) => /smoulder|hearth|well/i.test(e))).toBe(true);
    expect(events.some((e) => e.includes("caught fire!") || e.includes("fire spread"))).toBe(false);
  });

  it("sharp fire still reads 'caught fire!'/'fire spread' under cozyThreats:false", () => {
    const events = spreadEvents(false);
    expect(events.some((e) => e.includes("caught fire!") || e.includes("fire spread"))).toBe(true);
    expect(events.some((e) => /smoulder/i.test(e))).toBe(false);
  });
});

describe("cozyThreats:false — the sharp path still bites (regression guard)", () => {
  it("an undefended keep is still sacked -> gameOver with cozyThreats:false", () => {
    const sim = bootstrapSim({ seed: 0xc17ade1, ticksPerDay: TICKS_PER_DAY, cozyThreats: false });
    const lp = localPlayer(sim.state);
    lp.tier = "Town";
    const g = findGrass(sim.terrain, 3, 3, 48, 48);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });

    let sacked = false;
    for (let tick = 0; tick < 60 * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });
      if (lp.keepSacked) {
        sacked = true;
        break;
      }
    }
    expect(sacked).toBe(true);
    expect(lp.gameOver).toBe(true);
  });
});

describe("winter grain floor", () => {
  it('grainMultiplier("winter") is 0.5, not 0', () => {
    expect(grainMultiplier("winter")).toBe(0.5);
  });

  it("a farm still produces grain in winter (sim-level, cozy default)", () => {
    const sim = bootstrapSim({ seed: 0xc17ade1, ticksPerDay: TICKS_PER_DAY, startDay: 12 });
    const roadTiles: Array<{ x: number; y: number }> = [];
    for (let x = 10; x <= 40; x++) roadTiles.push({ x, y: 13 });
    sim.commands.enqueue({ type: "placeRoad", payload: { tiles: roadTiles } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "storehouse", x: 10, y: 11 } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "farm", x: 14, y: 14 } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "house", x: 24, y: 14 } });

    for (let tick = 0; tick < 60 * TICKS_PER_DAY; tick++) sim.scheduler.tick({ tick });

    expect(sim.stockpiles.grain).toBeGreaterThan(0);
  });
});
