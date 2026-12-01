import { describe, it, expect, vi } from "vitest";
import { CitadelSimHost } from "./sim-host";

describe("Citadel 38 P1#7 — room lifecycle / reconnect", () => {
  it("resets after the grace window so a reconnect gets a FRESH ticking sim (not frozen)", () => {
    vi.useFakeTimers();
    const host = new CitadelSimHost({ worldWidth: 96, worldHeight: 96, enforceTerritory: false, reapGraceMs: 100 });

    const peer0 = host.attach(() => {});
    host.handleInbound(peer0, { type: "init", seed: 1, ticksPerDay: 20 });
    host.step();
    const firstSim = host.simResult;
    expect(firstSim).not.toBeNull();

    host.detach(peer0);
    expect(host.simResult).not.toBeNull();

    vi.advanceTimersByTime(101);
    expect(host.simResult).toBeNull();
    expect(host.peerCount).toBe(0);
    expect(host.hostPlayerId).toBeNull();

    const peer1 = host.attach(() => {});
    expect(host.simResult).toBeNull();
    host.handleInbound(peer1, { type: "init", seed: 2, ticksPerDay: 20 });
    expect(host.simResult).not.toBeNull();
    expect(host.simResult).not.toBe(firstSim);
    expect([...host.simResult!.world.query("building")].length).toBe(0);
    expect(() => host.step()).not.toThrow();

    vi.useRealTimers();
  });

  it("a reconnect within the grace window keeps the SAME live room (reap canceled)", () => {
    vi.useFakeTimers();
    const host = new CitadelSimHost({ worldWidth: 96, worldHeight: 96, enforceTerritory: false, reapGraceMs: 200 });

    const peer0 = host.attach(() => {});
    host.handleInbound(peer0, { type: "init", seed: 1, ticksPerDay: 20 });
    const liveSim = host.simResult;
    expect(liveSim).not.toBeNull();

    host.detach(peer0);
    const peer1 = host.attach(() => {});
    expect(host.simResult).toBe(liveSim);

    vi.advanceTimersByTime(201);
    expect(host.simResult).toBe(liveSim);
    expect(host.peerCount).toBe(1);
    expect(host.hostPlayerId).toBe(peer1.playerId);

    vi.useRealTimers();
  });
});
