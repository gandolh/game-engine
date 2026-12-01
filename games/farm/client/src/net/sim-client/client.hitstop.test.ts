import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SimClient } from "./client";
import type { RenderSnapshot, SnapshotSprite } from "@farm/sim-core/snapshot";

function makeSprite(id: number, x: number, y: number): SnapshotSprite {
  return {
    id,
    x,
    y,
    rotation: 0,
    layer: 0,
    frame: "farmer/down-0",
    alpha: 1,
    interpolate: true,
    action: null,
    label: null,
    description: null,
    facing: "down",
    flipX: false,
    bubble: null,
  };
}

function makeSnapshot(overrides: { tick?: number; sprites?: SnapshotSprite[] }): RenderSnapshot {
  return {
    tick: overrides.tick ?? 1,
    day: 1,
    sprites: overrides.sprites ?? [],
    meets: [],
    events: [],
    observer: {
      day: 1,
      season: "spring",
      farmers: [],
      weather: { condition: "normal", multiplier: 1 },
      forecast: [],
    },
    leaderboard: [],
    slate: [],
    entityCount: 0,
    shock: null,
    gameOver: false,
    finalSummary: null,
    recap: null,
    playerHotbar: null,
    playerInventory: null,
    relationships: { farmers: [], trust: {} },
    rivalries: [],
    wealthSeries: null,
    weather: { condition: "normal", season: "spring" },
    festival: null,
  };
}

type WsEventHandler = ((event: MessageEvent) => void) | null;

interface StubWs {
  onopen: (() => void) | null;
  onmessage: WsEventHandler;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  readyState: number;
  close(): void;
  send(_data: string): void;

  deliver(data: unknown): void;
}

function makeStubWebSocket(): StubWs {
  const ws: StubWs = {
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
    readyState: WebSocket.OPEN,
    close() {
      this.readyState = WebSocket.CLOSED;
    },
    send(_data: string) {},
    deliver(data: unknown) {
      const event = new MessageEvent("message", { data: JSON.stringify(data) });
      this.onmessage?.(event);
    },
  };
  return ws;
}

function deliverSnapshot(ws: StubWs, snapshot: RenderSnapshot): void {
  ws.deliver({ type: "snapshot", snapshot });
}

function makeClient(): { client: SimClient; ws: StubWs } {
  const ws = makeStubWebSocket();
  vi.stubGlobal("WebSocket", function () {
    return ws;
  });
  const client = new SimClient("ws://test-stub");

  ws.onopen?.();
  return { client, ws };
}

describe("SimClient — freezeInterp holds for exactly the requested number of getInterpolatedSprites() calls", () => {
  let nowMs = 1000;

  beforeEach(() => {
    nowMs = 1000;
    vi.stubGlobal("performance", { now: () => nowMs });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("freezeInterp(2) yields the identical frozen position on 2 calls, then live interpolation on the 3rd", () => {
    const { client, ws } = makeClient();
    const id = 9;

    nowMs = 1000;
    deliverSnapshot(ws, makeSnapshot({ tick: 0, sprites: [makeSprite(id, 0, 0)] }));
    nowMs = 1050;
    deliverSnapshot(ws, makeSnapshot({ tick: 1, sprites: [makeSprite(id, 16, 0)] }));

    nowMs = 1175;
    client.freezeInterp(2);

    nowMs = 1400;

    const x1 = client.getInterpolatedSprites().find((s) => s.id === id)!.x;
    const x2 = client.getInterpolatedSprites().find((s) => s.id === id)!.x;
    expect(x1).toBeCloseTo(8, 5);
    expect(x2).toBeCloseTo(8, 5);

    const x3 = client.getInterpolatedSprites().find((s) => s.id === id)!.x;
    expect(x3).toBe(16);
    expect(x3).not.toBeCloseTo(x1, 5);

    client.terminate();
  });

  it("a caller invoking getInterpolatedSprites() twice per frame burns the hitstop in half the requested frames (the item-15 bug, pinned to prove the contract)", () => {
    const { client, ws } = makeClient();
    const id = 3;

    nowMs = 1000;
    deliverSnapshot(ws, makeSnapshot({ tick: 0, sprites: [makeSprite(id, 0, 0)] }));
    nowMs = 1050;
    deliverSnapshot(ws, makeSnapshot({ tick: 1, sprites: [makeSprite(id, 16, 0)] }));

    nowMs = 1175;
    client.freezeInterp(2);
    nowMs = 1400;

    client.getInterpolatedSprites();
    client.getInterpolatedSprites();

    const s3 = client.getInterpolatedSprites().find((s) => s.id === id)!;
    expect(s3.x).toBe(16);

    client.terminate();
  });
});
