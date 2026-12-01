import { describe, it, expect } from "vitest";
import { CitadelSimHost } from "./sim-host";
import type { WorkerOutbound, RenderSnapshot } from "@citadel/sim-core/snapshot";
import type { TerrainGrid } from "@citadel/sim-core/world/terrain";
import { TerrainType } from "@citadel/sim-core/world/terrain";

function lastSnapshot(msgs: WorkerOutbound[]): RenderSnapshot | undefined {
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i]!;
    if (m.type === "snapshot") return m.snapshot;
  }
  return undefined;
}

function findGrass(t: TerrainGrid, w: number, h: number, sx: number, sy: number): { x: number; y: number } {
  for (let r = 0; r < 40; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = sx + dx,
          y = sy + dy;
        if (x < 0 || y < 0 || x + w > t.width || y + h > t.height) continue;
        let ok = true;
        for (let yy = 0; yy < h && ok; yy++)
          for (let xx = 0; xx < w; xx++)
            if (t.cells[(y + yy) * t.width + (x + xx)] !== TerrainType.Grass) {
              ok = false;
              break;
            }
        if (ok) return { x, y };
      }
    }
  }
  return { x: sx, y: sy };
}

describe("Citadel 38 P0#3 — host drops client-injected setActivePlayer", () => {
  it("a forged routing marker never enters the command stream; real commands still route", () => {
    const host = new CitadelSimHost({ worldWidth: 96, worldHeight: 96, enforceTerritory: false });
    const peer0 = host.attach(() => {});
    const peer1 = host.attach(() => {});
    host.handleInbound(peer0, { type: "init", seed: 1, ticksPerDay: 20 });

    host.handleInbound(peer1, { type: "command", command: { type: "setActivePlayer", payload: { id: 0 } } });
    host.step();
    expect(host.simResult!.state.commandLog.length).toBe(0);

    const s = findGrass(host.simResult!.terrain, 3, 3, 24, 24);
    host.handleInbound(peer1, {
      type: "command",
      command: { type: "placeBuilding", payload: { buildingType: "town-hall", x: s.x, y: s.y } },
    });
    host.step();

    const log = host.simResult!.state.commandLog;
    expect(log.some((e) => e.command.type === "setActivePlayer" && e.command.payload.id === 1)).toBe(true);
    expect(log.some((e) => e.command.type === "placeBuilding")).toBe(true);
    expect(log.some((e) => e.command.type === "setActivePlayer" && e.command.payload.id === 0)).toBe(false);
  });
});

describe("Citadel 38 P0#4 — room control is host-only", () => {
  it("ignores pause/speed from a non-host peer, honors the host, and migrates on host leave", () => {
    const host = new CitadelSimHost({ worldWidth: 96, worldHeight: 96, enforceTerritory: false });
    const peer0 = host.attach(() => {});
    const peer1 = host.attach(() => {});
    host.handleInbound(peer0, { type: "init", seed: 1, ticksPerDay: 20 });
    expect(host.hostPlayerId).toBe(0);

    host.handleInbound(peer1, { type: "pause" });
    expect(host.isPaused).toBe(false);
    host.handleInbound(peer1, { type: "speed", multiplier: 4 });
    expect(host.speedMultiplier).toBe(1);

    host.handleInbound(peer0, { type: "pause" });
    expect(host.isPaused).toBe(true);
    host.handleInbound(peer0, { type: "speed", multiplier: 3 });
    expect(host.speedMultiplier).toBe(3);

    host.detach(peer0);
    expect(host.hostPlayerId).toBe(1);
    host.handleInbound(peer1, { type: "resume" });
    expect(host.isPaused).toBe(false);
  });
});

describe("Citadel 97/13 — snapshot carries authoritative paused/speed/isHost per peer", () => {
  it("fans out the host-authoritative pacing, greys non-host, and re-broadcasts on control change", () => {
    const p0msgs: WorkerOutbound[] = [];
    const p1msgs: WorkerOutbound[] = [];
    const host = new CitadelSimHost({ worldWidth: 96, worldHeight: 96, enforceTerritory: false });
    const peer0 = host.attach((m) => p0msgs.push(m));
    const peer1 = host.attach((m) => p1msgs.push(m));
    host.handleInbound(peer0, { type: "init", seed: 1, ticksPerDay: 20 });
    host.step();

    expect(lastSnapshot(p0msgs)?.isHost).toBe(true);
    expect(lastSnapshot(p1msgs)?.isHost).toBe(false);
    expect(lastSnapshot(p0msgs)?.paused).toBe(false);
    expect(lastSnapshot(p0msgs)?.speed).toBe(1);

    host.handleInbound(peer0, { type: "pause" });
    expect(lastSnapshot(p0msgs)?.paused).toBe(true);
    expect(lastSnapshot(p1msgs)?.paused).toBe(true);

    host.handleInbound(peer0, { type: "speed", multiplier: 4 });
    expect(lastSnapshot(p0msgs)?.speed).toBe(4);
    expect(lastSnapshot(p1msgs)?.speed).toBe(4);

    host.handleInbound(peer0, { type: "resume" });
    host.handleInbound(peer1, { type: "pause" });
    expect(host.isPaused).toBe(false);
    expect(lastSnapshot(p1msgs)?.paused).toBe(false);

    host.detach(peer0);
    expect(lastSnapshot(p1msgs)?.isHost).toBe(true);
  });
});
