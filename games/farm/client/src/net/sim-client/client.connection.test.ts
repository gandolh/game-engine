import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RenderSnapshot, SnapshotSprite } from "@farm/sim-core/snapshot";
import { SimClient } from "./client";
import type { ConnectionState } from "./connection";

const RUN = { seed: 7, ticksPerDay: 1200, maxDays: 100, tickRateHz: 20, clientId: "page-a" };
const STANDING = { type: "input", moveX: null, moveY: null, action: false, selectSlot: null };

class FakeSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 3;
  static all: FakeSocket[] = [];

  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  readyState = FakeSocket.CONNECTING;
  sent: { type: string }[] = [];

  constructor() {
    FakeSocket.all.push(this);
  }

  send(data: string): void {
    if (this.readyState === FakeSocket.CONNECTING) throw new Error("sent before the socket was open");
    this.sent.push(JSON.parse(data) as { type: string });
  }

  close(): void {
    this.readyState = FakeSocket.CLOSED;
  }

  open(): void {
    this.readyState = FakeSocket.OPEN;
    this.onopen?.();
  }

  say(msg: object): void {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }

  hangUp(code = 1006): void {
    this.readyState = FakeSocket.CLOSED;
    this.onclose?.({ code });
  }
}

function socket(n: number): FakeSocket {
  const ws = FakeSocket.all[n - 1];
  if (ws === undefined) throw new Error(`the page has opened ${FakeSocket.all.length} sockets, not ${n}`);
  return ws;
}

function snapshotAt(tick: number, x: number): RenderSnapshot {
  const pip = { id: 1, x, y: 0, interpolate: true } as SnapshotSprite;
  return { tick, sprites: [pip], wealthSeries: null } as unknown as RenderSnapshot;
}

describe("SimClient: a connection that comes back", () => {
  let client: SimClient;
  let states: ConnectionState[];
  const last = (): ConnectionState | undefined => states[states.length - 1];

  beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.all = [];
    vi.stubGlobal("WebSocket", FakeSocket);
    states = [];
    client = new SimClient("ws://test");
    client.onConnection((state) => states.push(state));
    client.init(RUN);
  });

  afterEach(() => {
    client.terminate();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.getElementById("sim-fault-banner")?.remove();
  });

  function goLive(): void {
    socket(1).open();
    socket(1).say({ type: "attach", owner: true });
  }

  it("sends the init once the first socket is open, and is live when the server lets it in", () => {
    expect(socket(1).sent).toEqual([]);
    socket(1).open();
    expect(socket(1).sent).toEqual([{ type: "init", ...RUN }]);
    expect(states).toEqual([]);
    socket(1).say({ type: "attach", owner: true });
    expect(states).toEqual([{ kind: "live" }]);
  });

  it("tries again after 1, 2 and 4 seconds and then every 5, while the server is away", () => {
    goLive();
    const waits: number[] = [];
    for (let n = 2; n <= 7; n += 1) {
      socket(n - 1).hangUp();
      expect(last()).toEqual({ kind: "lost" });
      let waited = 0;
      while (FakeSocket.all.length < n && waited < 60_000) {
        vi.advanceTimersByTime(500);
        waited += 500;
      }
      waits.push(waited);
    }
    expect(waits).toEqual([1000, 2000, 4000, 5000, 5000, 5000]);
  });

  it("comes back to its own run, and the next loss waits one second again", () => {
    goLive();
    socket(1).hangUp();
    vi.advanceTimersByTime(1000);
    socket(2).hangUp();
    vi.advanceTimersByTime(2000);
    socket(3).open();
    expect(socket(3).sent).toEqual([{ type: "init", ...RUN, resume: true }]);
    expect(last()).toEqual({ kind: "lost" });
    socket(3).say({ type: "attach", owner: true });
    expect(last()).toEqual({ kind: "live" });

    socket(3).hangUp();
    vi.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(4);
  });

  it("sends nothing that was pressed while away, only the direction held now", () => {
    goLive();
    client.sendInput("right", null, false);
    socket(1).hangUp();
    for (let s = 0; s < 30; s += 1) {
      client.sendInput(s % 2 === 0 ? "left" : null, "up", true, 3, { x: s, y: 0 });
      client.swapSlots(0, 1);
      client.step();
      client.skipToHighlight();
      vi.advanceTimersByTime(1000);
      for (const ws of FakeSocket.all) if (ws.readyState === FakeSocket.CONNECTING) ws.hangUp();
    }
    vi.advanceTimersByTime(5000);

    const back = socket(FakeSocket.all.length);
    back.open();
    client.sendInput("left", null, true);
    client.sendInput(null, "down", false);
    back.say({ type: "attach", owner: true });
    expect(back.sent).toEqual([
      { type: "init", ...RUN, resume: true },
      { type: "pause", paused: false },
      { type: "speed", multiplier: 1 },
      { ...STANDING, moveY: "down" },
    ]);
  });

  it("tells the run the pause and the speed the page shows, when they changed while away", () => {
    goLive();
    client.setPaused(true);
    client.setSpeed(2);
    socket(1).hangUp();
    client.setPaused(false);
    client.setSpeed(4);
    vi.advanceTimersByTime(1000);
    socket(2).open();
    socket(2).say({ type: "attach", owner: true });
    expect(socket(2).sent.slice(1)).toEqual([
      { type: "pause", paused: false },
      { type: "speed", multiplier: 4 },
      STANDING,
    ]);
  });

  it("ignores the old socket's close when it arrives after the new one is open", () => {
    goLive();
    socket(1).onerror?.();
    vi.advanceTimersByTime(1000);
    socket(2).open();
    socket(1).hangUp();
    expect(last()).toEqual({ kind: "lost" });
    socket(2).say({ type: "attach", owner: true });
    socket(1).hangUp();
    socket(1).say({ type: "rejected", forType: "init", code: "run-gone", message: "" });

    expect(last()).toEqual({ kind: "live" });
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(2);
    client.step();
    expect(socket(2).sent).toContainEqual({ type: "step" });
  });

  it("goes on trying when the connection drops again during the join", () => {
    goLive();
    socket(1).hangUp();
    vi.advanceTimersByTime(1000);
    socket(2).open();
    socket(2).hangUp();
    expect(last()).toEqual({ kind: "lost" });
    vi.advanceTimersByTime(1999);
    expect(FakeSocket.all).toHaveLength(2);
    vi.advanceTimersByTime(1);
    socket(3).open();
    socket(3).say({ type: "attach", owner: true });
    expect(last()).toEqual({ kind: "live" });
  });

  it("opens no socket after the page is left, whether a retry waits or opens", () => {
    goLive();
    socket(1).hangUp();
    client.terminate();
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);

    const other = new SimClient("ws://test");
    other.init(RUN);
    socket(2).hangUp();
    vi.advanceTimersByTime(1000);
    other.terminate();
    expect(socket(3).readyState).toBe(FakeSocket.CLOSED);
    socket(3).hangUp();
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(3);
  });

  it("ends with a run that is gone: no socket stays and none is opened", () => {
    goLive();
    socket(1).hangUp();
    vi.advanceTimersByTime(1000);
    socket(2).open();
    socket(2).say({
      type: "rejected",
      forType: "init",
      code: "run-gone",
      message: "the server no longer has this run",
    });
    expect(last()).toEqual({ kind: "gone" });
    expect(socket(2).readyState).toBe(FakeSocket.CLOSED);
    socket(2).hangUp();
    vi.advanceTimersByTime(60_000);
    expect(last()).toEqual({ kind: "gone" });
    expect(FakeSocket.all).toHaveLength(2);
  });

  it("starts the run after all when its first init was never answered and the server has none", () => {
    socket(1).open();
    socket(1).hangUp();
    vi.advanceTimersByTime(1000);
    socket(2).open();
    socket(2).say({ type: "rejected", forType: "init", code: "run-gone", message: "" });
    expect(socket(2).sent).toEqual([
      { type: "init", ...RUN, resume: true },
      { type: "init", ...RUN },
    ]);
    expect(last()).toEqual({ kind: "lost" });
    socket(2).say({ type: "attach", owner: true });
    expect(last()).toEqual({ kind: "live" });
  });

  it("says why the server refused the run, and doesn't try again", () => {
    socket(1).open();
    socket(1).say({ type: "rejected", forType: "init", code: "run-limit", message: "the server is full" });
    expect(last()).toEqual({ kind: "refused", reason: "The run didn't start: the server is full" });
    socket(1).hangUp();
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("says why the start threw, instead of a crash at a tick that never ran", () => {
    goLive();
    socket(1).say({ type: "fault", tick: -1, message: "no world" });
    expect(last()).toEqual({ kind: "refused", reason: "The run didn't start: no world" });
    expect(document.getElementById("sim-fault-banner")).toBeNull();
    expect(socket(1).readyState).toBe(FakeSocket.CLOSED);
  });

  it("leaves the run to another page with the same client id, instead of taking it back for ever", () => {
    goLive();
    socket(1).hangUp(4001);
    expect(last()).toEqual({ kind: "refused", reason: "This run goes on in another window." });
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("shows the run where it is now, without a glide from where it was", () => {
    const rejoins = vi.fn();
    client.onRejoin(rejoins);
    goLive();
    socket(1).say({ type: "snapshot", snapshot: snapshotAt(1, 0) });
    socket(1).hangUp();
    vi.advanceTimersByTime(1000);
    socket(2).open();
    socket(2).say({ type: "attach", owner: true });
    expect(client.tick).toBe(1);
    expect(rejoins).not.toHaveBeenCalled();

    socket(2).say({ type: "snapshot", snapshot: snapshotAt(21, 16) });
    expect(client.getInterpolatedSprites()[0]?.x).toBe(16);
    socket(2).say({ type: "snapshot", snapshot: snapshotAt(22, 32) });
    expect(rejoins).toHaveBeenCalledTimes(1);
    expect(client.getInterpolatedSprites()[0]?.x).toBeLessThan(32);
  });
});
