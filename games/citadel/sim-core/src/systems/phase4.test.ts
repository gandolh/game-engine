import { describe, it, expect } from "vitest";
import { localPlayer } from "../sim-state";
import { bootstrapSim } from "../sim-bootstrap";
import { TerrainType, WORLD_WIDTH } from "../world/terrain";
import type { TerrainGrid } from "../world/terrain";
import type { CitadelCommand, RenderSnapshot } from "../snapshot/index";
import { computeRaiderPath } from "./raid-spawn";
import { bfsPath } from "../world/pathfinder";

const SEED = 0xc17ade1;
const TICKS_PER_DAY = 20;

function boot(seed = SEED, cozyThreats = true) {
  return bootstrapSim({ seed, ticksPerDay: TICKS_PER_DAY, cozyThreats });
}

function findGrass(terrain: TerrainGrid, w: number, h: number, sx: number, sy: number): { x: number; y: number } {
  for (let r = 0; r < 40; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx;
        const y = sy + dy;
        let ok = true;
        for (let yy = 0; yy < h && ok; yy++)
          for (let xx = 0; xx < w; xx++) {
            const t = terrain.cells[(y + yy) * terrain.width + (x + xx)];
            if (t !== TerrainType.Grass) {
              ok = false;
              break;
            }
          }
        if (ok) return { x, y };
      }
    }
  }
  return { x: sx, y: sy };
}

function findStone(terrain: TerrainGrid): { x: number; y: number } | null {
  for (let y = 1; y < terrain.height - 2; y++) {
    for (let x = 1; x < terrain.width - 2; x++) {
      let stone = false;
      let blocked = false;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const t = terrain.cells[(y + dy) * terrain.width + (x + dx)]!;
          if (t === TerrainType.Stone) stone = true;
          if (t === TerrainType.Water || t === TerrainType.Rough) blocked = true;
        }
      }
      if (stone && !blocked) return { x, y };
    }
  }
  return null;
}

describe("Phase 4 — walls & gates", () => {
  it("wall blocks the walkable grid; gate stays passable", () => {
    const sim = boot();
    localPlayer(sim.state).tier = "Town";
    const g = findGrass(sim.terrain, 1, 1, 20, 20);
    const wallX = g.x;
    const wallY = g.y;
    const gateX = g.x + 4;
    const gateY = g.y;

    sim.commands.enqueue({ type: "placeWall", payload: { tiles: [{ x: wallX, y: wallY }] } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "gate", x: gateX, y: gateY } });
    sim.scheduler.tick({ tick: 0 });

    const wallIdx = wallY * WORLD_WIDTH + wallX;
    const gateIdx = gateY * WORLD_WIDTH + gateX;

    expect(sim.walkable[wallIdx]).toBe(0);
    expect(localPlayer(sim.state).wallTiles.has(wallIdx)).toBe(true);

    expect(sim.walkable[gateIdx]).toBe(1);
    expect(localPlayer(sim.state).gateTiles.has(gateIdx)).toBe(true);
  });
});

describe("Phase 4 — raid spawning", () => {
  it("raiders spawn on the expected deterministic tick and have a path", () => {
    const sim = boot();
    localPlayer(sim.state).tier = "Town";
    const g = findGrass(sim.terrain, 3, 3, 36, 36);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });
    for (let tick = 0; tick < 5 * TICKS_PER_DAY; tick++) sim.scheduler.tick({ tick });
    expect(localPlayer(sim.state).raiders.length).toBe(0);
    expect(localPlayer(sim.state).nextRaidTick).toBeGreaterThanOrEqual(5 * TICKS_PER_DAY);

    const firstRaidTick = localPlayer(sim.state).nextRaidTick;
    for (let tick = 5 * TICKS_PER_DAY; tick <= firstRaidTick; tick++) sim.scheduler.tick({ tick });

    expect(localPlayer(sim.state).raidCount).toBe(1);
    expect(localPlayer(sim.state).raiders.length).toBeGreaterThanOrEqual(1);
    const r = localPlayer(sim.state).raiders[0]!;
    expect(r.strength).toBe(10);
    expect(r.pathStep).toBe(0);
    expect(localPlayer(sim.state).threatLevel).toBeGreaterThan(0);
  });
});

describe("Phase 4 — siege resolution math", () => {
  it("computes defensive strength from defensive buildings and adjacent walls", () => {
    const sim = boot();
    localPlayer(sim.state).tier = "Town";
    const g = findGrass(sim.terrain, 3, 3, 30, 30);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });
    sim.scheduler.tick({ tick: 0 });
    expect(localPlayer(sim.state).defensiveStrength).toBeGreaterThanOrEqual(8);
  });

  it("strong defenses repel a raid; the keep survives", () => {
    const sim = boot(SEED, false);
    localPlayer(sim.state).tier = "Town";
    const g = findGrass(sim.terrain, 3, 3, 40, 40);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "garrison", x: g.x, y: g.y + 4 } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "tower", x: g.x + 4, y: g.y } });
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "tower", x: g.x, y: g.y + 7 } });

    for (let tick = 0; tick < 30 * TICKS_PER_DAY; tick++) sim.scheduler.tick({ tick });

    expect(localPlayer(sim.state).defensiveStrength).toBeGreaterThan(15);
    expect(localPlayer(sim.state).keepSacked).toBe(false);
  });
});

describe("Phase 4 — raid casualties keep entity count == population", () => {
  function ownedVillagers(state: import("../sim-state").SimState, ownerId: number): number {
    let n = 0;
    for (const e of state.villagerWorld.query("villager")) {
      if (e.villager.ownerId === ownerId) n++;
    }
    return n;
  }

  it("the on-map villager count equals population across a raid that inflicts casualties", () => {
    const sim = boot(SEED, false);
    const lp = localPlayer(sim.state);
    lp.tier = "Town";

    const g = findGrass(sim.terrain, 3, 3, 48, 48);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });
    sim.scheduler.tick({ tick: 0 });
    for (let i = 0; i < 8; i++) {
      sim.state.villagerWorld.spawn({
        villager: {
          id: sim.state.nextVillagerId++,
          ownerId: lp.id,
          homeX: g.x,
          homeY: g.y,
          workX: g.x,
          workY: g.y,
          storeX: g.x,
          storeY: g.y,
          fsm: "idle",
          pathX: [],
          pathY: [],
          pathStep: 0,
          carryGood: null,
          carryAmount: 0,
          ticksAtWork: 0,
        },
      });
      lp.population++;
    }
    expect(ownedVillagers(sim.state, lp.id)).toBe(lp.population);

    let sawCasualty = false;
    let prevPop = lp.population;
    for (let tick = 1; tick < 60 * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });
      expect(ownedVillagers(sim.state, lp.id)).toBe(lp.population);
      if (lp.population < prevPop) sawCasualty = true;
      prevPop = lp.population;
      if (lp.gameOver) break;
    }
    expect(sawCasualty).toBe(true);
  });
});

describe("Phase 4 — keep sacked", () => {
  it("an undefended keep is eventually sacked → gameOver", () => {
    const sim = boot(SEED, false);
    localPlayer(sim.state).tier = "Town";
    const g = findGrass(sim.terrain, 3, 3, 48, 48);
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } });

    let sacked = false;
    for (let tick = 0; tick < 60 * TICKS_PER_DAY; tick++) {
      sim.scheduler.tick({ tick });
      if (localPlayer(sim.state).keepSacked) {
        sacked = true;
        break;
      }
    }
    expect(sacked).toBe(true);
    expect(localPlayer(sim.state).gameOver).toBe(true);
  });
});

describe("Phase 4 — refining chains", () => {
  it("quarry on stone → stone; sawmill wood → planks; smith stone → tools", () => {
    const sim = boot();
    localPlayer(sim.state).tier = "Town";
    const terrain = sim.terrain;
    const stoneSpot = findStone(terrain);
    expect(stoneSpot).not.toBeNull();
    const s = stoneSpot!;

    const cmds: CitadelCommand[] = [];
    const store = findGrass(terrain, 3, 2, s.x + 6, s.y);
    const farm = findGrass(terrain, 3, 3, store.x + 5, store.y);
    const mill = findGrass(terrain, 2, 2, store.x + 5, store.y + 4);
    const bakery = findGrass(terrain, 2, 2, store.x, store.y + 5);
    const house1 = findGrass(terrain, 2, 2, store.x, store.y + 8);
    const house2 = findGrass(terrain, 2, 2, store.x + 4, store.y + 8);
    const house3 = findGrass(terrain, 2, 2, store.x + 8, store.y + 8);
    const sawmill = findGrass(terrain, 2, 2, store.x + 10, store.y);
    const smith = findGrass(terrain, 2, 2, store.x + 10, store.y + 4);

    cmds.push({ type: "placeBuilding", payload: { buildingType: "storehouse", x: store.x, y: store.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "quarry", x: s.x, y: s.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "sawmill", x: sawmill.x, y: sawmill.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "smith", x: smith.x, y: smith.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "farm", x: farm.x, y: farm.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "mill", x: mill.x, y: mill.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "bakery", x: bakery.x, y: bakery.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "house", x: house1.x, y: house1.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "house", x: house2.x, y: house2.y } });
    cmds.push({ type: "placeBuilding", payload: { buildingType: "house", x: house3.x, y: house3.y } });

    const roadTiles: Array<{ x: number; y: number }> = [];
    const xs = [s.x, sawmill.x, smith.x, store.x, farm.x, mill.x, bakery.x, house1.x, house2.x, house3.x];
    const ys = [s.y, sawmill.y, smith.y, store.y, farm.y, mill.y, bakery.y, house1.y, house2.y, house3.y];
    const minX = Math.min(...xs) - 2;
    const maxX = Math.max(...xs) + 5;
    const minY = Math.min(...ys) - 2;
    const maxY = Math.max(...ys) + 5;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (x < 0 || y < 0 || x >= terrain.width || y >= terrain.height) continue;
        const t = terrain.cells[y * terrain.width + x];
        if (t === TerrainType.Grass) roadTiles.push({ x, y });
      }
    }
    cmds.push({ type: "placeRoad", payload: { tiles: roadTiles } });

    for (const c of cmds) sim.commands.enqueue(c);

    for (let tick = 0; tick < 20 * TICKS_PER_DAY; tick++) {
      if (tick % TICKS_PER_DAY === 0) localPlayer(sim.state).stockpiles.wood += 4;
      sim.scheduler.tick({ tick });
    }

    expect(localPlayer(sim.state).stockpiles.stone).toBeGreaterThan(0);
    expect(localPlayer(sim.state).stockpiles.planks).toBeGreaterThan(0);
    expect(localPlayer(sim.state).stockpiles.tools).toBeGreaterThan(0);
  });
});

describe("Phase 4 — determinism", () => {
  function runScenario(): RenderSnapshot {
    const sim = boot();
    localPlayer(sim.state).tier = "Town";
    const g = findGrass(sim.terrain, 3, 3, 40, 40);
    const cmds: CitadelCommand[] = [
      { type: "placeBuilding", payload: { buildingType: "keep", x: g.x, y: g.y } },
      { type: "placeBuilding", payload: { buildingType: "tower", x: g.x + 4, y: g.y } },
      {
        type: "placeWall",
        payload: {
          tiles: [
            { x: g.x - 1, y: g.y },
            { x: g.x - 1, y: g.y + 1 },
            { x: g.x - 1, y: g.y + 2 },
          ],
        },
      },
    ];
    for (const c of cmds) sim.commands.enqueue(c);
    const totalTicks = 20 * TICKS_PER_DAY;
    for (let tick = 0; tick < totalTicks; tick++) sim.scheduler.tick({ tick });
    return sim.getSnapshot(totalTicks);
  }

  it("same seed + same commands produces a deep-equal snapshot", () => {
    const a = runScenario();
    const b = runScenario();
    expect(b).toEqual(a);
  });
});

describe("Phase 4 — wall reroutes raiders", () => {
  it("wall barrier forces a longer raider path than an unobstructed direct route", () => {
    const W = 40;
    const H = 40;
    const terrain: TerrainGrid = {
      width: W,
      height: H,
      cells: new Uint8Array(W * H).fill(TerrainType.Grass),
    };

    const sim = bootstrapSim({ seed: SEED, ticksPerDay: TICKS_PER_DAY });
    localPlayer(sim.state).tier = "Town";

    const keepX = 18;
    const keepY = 28;
    sim.commands.enqueue({ type: "placeBuilding", payload: { buildingType: "keep", x: keepX, y: keepY } });

    const wallTiles: Array<{ x: number; y: number }> = [];
    const barrierY = 15;
    const barrierX0 = 5;
    const barrierX1 = 30;
    for (let x = barrierX0; x <= barrierX1; x++) wallTiles.push({ x, y: barrierY });
    sim.commands.enqueue({ type: "placeWall", payload: { tiles: wallTiles } });

    sim.scheduler.tick({ tick: 0 });

    const spawnX = 18;
    const spawnY = 0;
    const targetX = keepX + 1;
    const targetY = keepY + 1;

    const directPath = bfsPath(
      spawnX,
      spawnY,
      targetX,
      targetY,
      (tx: number, ty: number) =>
        tx >= 0 && ty >= 0 && tx < W && ty < H && terrain.cells[ty * W + tx] !== TerrainType.Water,
      W,
      H,
    );

    const wallPath = computeRaiderPath(
      spawnX,
      spawnY,
      targetX,
      targetY,
      sim.state,
      localPlayer(sim.state),
      sim.terrain,
    );

    expect(directPath).not.toBeNull();
    expect(wallPath).not.toBeNull();

    expect(wallPath!.length).toBeGreaterThan(directPath!.length);
  });
});
