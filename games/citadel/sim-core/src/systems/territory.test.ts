import { describe, it, expect } from "vitest";
import { bootstrapSim } from "../sim-bootstrap";
import { localPlayer, makePlayerState } from "../sim-state";
import { recomputeTerritory, canBuildAt, tileClaimedBy } from "./territory";

function boot() {
  return bootstrapSim({ seed: 1, ticksPerDay: 20, worldWidth: 64, worldHeight: 64 });
}

describe("Citadel 30 — territory", () => {
  it("grows as an influence radius around owned buildings", () => {
    const sim = boot();
    const lp = localPlayer(sim.state);
    const W = sim.state.width;
    expect(lp.territory.size).toBe(0);

    sim.world.spawn({ building: { type: "town-hall", x: 30, y: 30, w: 3, h: 3, ownerId: 0 } });
    recomputeTerritory(sim.state, 5);

    const cx = 31,
      cy = 31;
    expect(lp.territory.size).toBeGreaterThan(0);
    expect(lp.territory.has(cy * W + cx)).toBe(true);
    expect(lp.territory.has((cy + 4) * W + cx)).toBe(true);
    expect(lp.territory.has((cy + 20) * W + cx)).toBe(false);
  });

  it("is recomputed (auto-grows) when a second building is added", () => {
    const sim = boot();
    const lp = localPlayer(sim.state);
    sim.world.spawn({ building: { type: "town-hall", x: 10, y: 10, w: 3, h: 3, ownerId: 0 } });
    recomputeTerritory(sim.state, 5);
    const after1 = lp.territory.size;
    sim.world.spawn({ building: { type: "house", x: 30, y: 30, w: 2, h: 2, ownerId: 0 } });
    recomputeTerritory(sim.state, 5);
    expect(lp.territory.size).toBeGreaterThan(after1);
  });

  it("keeps each player's claim distinct (lowest id wins overlap)", () => {
    const sim = boot();
    sim.state.players.push(makePlayerState(1));
    const W = sim.state.width;
    sim.world.spawn({ building: { type: "town-hall", x: 10, y: 10, w: 3, h: 3, ownerId: 0 } });
    sim.world.spawn({ building: { type: "town-hall", x: 40, y: 40, w: 3, h: 3, ownerId: 1 } });
    recomputeTerritory(sim.state, 5);
    expect(tileClaimedBy(sim.state, 11 * W + 11)).toBe(0);
    expect(tileClaimedBy(sim.state, 41 * W + 41)).toBe(1);
    expect(tileClaimedBy(sim.state, 0)).toBe(-1);
  });

  it("canBuildAt: anchor anywhere unclaimed; then territory ∪ adjacent; never a rival's", () => {
    const sim = boot();
    const p0 = localPlayer(sim.state);

    expect(canBuildAt(sim.state, p0, 30, 30, 3, 3)).toBe(true);

    sim.world.spawn({ building: { type: "town-hall", x: 30, y: 30, w: 3, h: 3, ownerId: 0 } });
    recomputeTerritory(sim.state, 5);

    expect(canBuildAt(sim.state, p0, 31, 31, 1, 1)).toBe(true);
    expect(canBuildAt(sim.state, p0, 55, 55, 1, 1)).toBe(false);
    expect(canBuildAt(sim.state, p0, -1, 31, 1, 1)).toBe(false);

    sim.state.players.push(makePlayerState(1));
    sim.world.spawn({ building: { type: "town-hall", x: 44, y: 44, w: 3, h: 3, ownerId: 1 } });
    recomputeTerritory(sim.state, 5);
    expect(canBuildAt(sim.state, p0, 45, 45, 1, 1)).toBe(false);
  });
});
