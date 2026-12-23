import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { RunRegistry } from "./run-registry";
import type { ClientSocket, MakeHostFn } from "./run-registry";
import { encodeStaticLayer } from "@farm/sim-core/protocol";
import type { SimInitMsg, SimOutbound, SimStaticLayerMsg, SimSnapshotMsg } from "@farm/sim-core/protocol";
import type { SendFn } from "./sim-host";

class FakeSocket implements ClientSocket {
  readonly OPEN = 1;
  readonly CLOSED = 3;
  readyState: number = this.OPEN;
  bufferedAmount = 0;
  sent: string[] = [];
  closeCode: number | null = null;

  send(data: string): void {
    this.sent.push(data);
  }

  close(code: number): void {
    this.readyState = this.CLOSED;
    this.closeCode = code;
  }

  sentParsed(): SimOutbound[] {
    return this.sent.map((s) => JSON.parse(s) as SimOutbound);
  }

  lastParsed(): SimOutbound | undefined {
    const s = this.sent[this.sent.length - 1];
    return s !== undefined ? (JSON.parse(s) as SimOutbound) : undefined;
  }
}

class StubHost {
  stopped = false;
  inboundLog: SimInitMsg[] = [];
  controlLog: Array<SimOutbound | { type: string }> = [];

  _send: SendFn;

  constructor(send: SendFn) {
    this._send = send;
  }

  handleInbound(msg: SimInitMsg | { type: string }): void {
    if ((msg as SimInitMsg).type === "init") {
      this.inboundLog.push(msg as SimInitMsg);
    } else {
      this.controlLog.push(msg);
    }
  }

  stop(): void {
    this.stopped = true;
  }
}

function makeInit(seed = 1, ticksPerDay = 20, maxDays = 5): SimInitMsg {
  return { type: "init", seed, ticksPerDay, maxDays, tickRateHz: 20 };
}

function makeStaticMsg(): SimStaticLayerMsg {
  const tile = {
    x: 24,
    y: 8,
    width: 16,
    height: 16,
    frame: "tile/dirt",
    atlasId: "terrain",
    rotation: 0,
    layer: 0,
    alpha: 1,
  };
  return {
    type: "static-layer",
    grid: encodeStaticLayer([tile], { originX: 0, originY: 0, tileSize: 16, tilesX: 50, tilesY: 38 }),
    worldWidthPx: 800,
    worldHeightPx: 600,
  };
}

function makeSnapshotMsg(day = 1): SimSnapshotMsg {
  return {
    type: "snapshot",
    snapshot: {
      wealthSeries: [{ farmerId: 1, name: "Alice", personality: "conservative", rows: [] }],
      day,
      tick: day * 20,
      sprites: [],
      entityCount: 0,
      gameOver: false,
      leaderboard: [],
      slate: [],
      meets: [],
      events: [],
      relationships: { farmers: [], trust: {} },
      rivalries: [],
      finalSummary: null,
      recap: null,
      shock: null,
      weather: { season: "spring", condition: "sunny" },
      playerHotbar: null,
      playerInventory: null,
      observer: null,
    } as unknown as SimSnapshotMsg["snapshot"],
  };
}

let stubs: StubHost[] = [];

function makeRegistry(
  reapGraceMs = 50,
  extra: { maxRuns?: number } = {},
): { registry: RunRegistry; stubs: StubHost[] } {
  stubs = [];
  const makeHost: MakeHostFn = (send, _init) => {
    const stub = new StubHost(send);
    stubs.push(stub);

    return stub as unknown as ReturnType<MakeHostFn>;
  };
  const registry = new RunRegistry(makeHost, { reapGraceMs, ...extra });
  return { registry, stubs };
}

describe("RunRegistry — a run without its player", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits two minutes by default", () => {
    vi.useFakeTimers();
    let stub: StubHost | undefined;
    const registry = new RunRegistry((send) => {
      stub = new StubHost(send);
      return stub as unknown as ReturnType<MakeHostFn>;
    });
    const socket = new FakeSocket();
    registry.attachInit(socket, makeInit());
    registry.detach(socket);

    vi.advanceTimersByTime(119_000);
    expect(stub!.stopped).toBe(false);
    expect(registry.runCount()).toBe(1);

    vi.advanceTimersByTime(2_000);
    expect(stub!.stopped).toBe(true);
    expect(registry.runCount()).toBe(0);
  });
});

describe("RunRegistry — run sharing", () => {
  it("two attachInit with identical params → one run, one host; both sockets receive the same fan-out payload", () => {
    const { registry } = makeRegistry();
    const init = makeInit();
    const a = new FakeSocket();
    const b = new FakeSocket();

    registry.attachInit(a, init);
    registry.attachInit(b, init);

    expect(registry.runCount()).toBe(1);

    expect(stubs.length).toBe(1);

    const stub = stubs[0]!;
    const staticMsg = makeStaticMsg();
    stub._send(staticMsg);

    const lastA = a.sent[a.sent.length - 1];
    const lastB = b.sent[b.sent.length - 1];
    expect(lastA).toBeDefined();
    expect(lastB).toBeDefined();
    expect(lastA).toBe(lastB);
  });

  it("same seed/params but distinct clientId → separate runs, each socket owns its own Pip", () => {
    const { registry } = makeRegistry();
    const a = new FakeSocket();
    const b = new FakeSocket();

    registry.attachInit(a, { ...makeInit(), clientId: "tab-a" });
    registry.attachInit(b, { ...makeInit(), clientId: "tab-b" });

    expect(registry.runCount()).toBe(2);
    expect(stubs.length).toBe(2);

    const attachA = JSON.parse(a.sent[0]!) as { type: string; owner: boolean };
    const attachB = JSON.parse(b.sent[0]!) as { type: string; owner: boolean };
    expect(attachA).toEqual({ type: "attach", owner: true });
    expect(attachB).toEqual({ type: "attach", owner: true });
  });

  it("two different run keys → two separate runs and hosts", () => {
    const { registry } = makeRegistry();
    const a = new FakeSocket();
    const b = new FakeSocket();

    registry.attachInit(a, makeInit(1));
    registry.attachInit(b, makeInit(2));

    expect(registry.runCount()).toBe(2);
    expect(stubs.length).toBe(2);
  });
});

describe("RunRegistry — owner control", () => {
  let registry: RunRegistry;
  let owner: FakeSocket;
  let spectator: FakeSocket;
  let stub: StubHost;

  beforeEach(() => {
    ({ registry } = makeRegistry());
    owner = new FakeSocket();
    spectator = new FakeSocket();
    const init = makeInit();

    registry.attachInit(owner, init);
    registry.attachInit(spectator, init);
    stub = stubs[0]!;
  });

  it("first attached socket receives owner:true", () => {
    const attachMsg = owner.sentParsed().find((m) => m.type === "attach");
    expect(attachMsg).toEqual({ type: "attach", owner: true });
  });

  it("second attached socket receives owner:false", () => {
    const attachMsg = spectator.sentParsed().find((m) => m.type === "attach");
    expect(attachMsg).toEqual({ type: "attach", owner: false });
  });

  it("pause from owner IS forwarded to the host", () => {
    registry.handleControl(owner, { type: "pause", paused: true });
    expect(stub.controlLog).toHaveLength(1);
    expect(stub.controlLog[0]).toEqual({ type: "pause", paused: true });
  });

  it("pause from spectator is NOT forwarded to the host", () => {
    registry.handleControl(spectator, { type: "pause", paused: true });
    expect(stub.controlLog).toHaveLength(0);
  });

  it("input from owner IS forwarded to the host", () => {
    registry.handleControl(owner, { type: "input", moveX: "right", moveY: null, action: false, selectSlot: null });
    expect(stub.controlLog).toHaveLength(1);
    expect(stub.controlLog[0]).toEqual({ type: "input", moveX: "right", moveY: null, action: false, selectSlot: null });
  });

  it("input from spectator is NOT forwarded to the host", () => {
    registry.handleControl(spectator, { type: "input", moveX: "right", moveY: null, action: false, selectSlot: null });
    expect(stub.controlLog).toHaveLength(0);
  });

  it("stop from spectator does NOT stop the shared run", () => {
    registry.handleControl(spectator, { type: "stop" });
    expect(stub.stopped).toBe(false);
  });
});

describe("RunRegistry — late-join replay", () => {
  it("a late joiner receives the cached static-layer and patched snapshot", () => {
    const { registry } = makeRegistry();
    const init = makeInit();
    const first = new FakeSocket();

    registry.attachInit(first, init);
    const stub = stubs[0]!;

    const staticMsg = makeStaticMsg();
    const snapMsg = makeSnapshotMsg(3);
    stub._send(staticMsg);
    stub._send(snapMsg);

    const late = new FakeSocket();
    registry.attachInit(late, init);

    const parsed = late.sentParsed();
    expect(parsed[0]).toEqual({ type: "attach", owner: false });

    const staticReceived = parsed.find((m) => m.type === "static-layer");
    expect(staticReceived).toEqual(staticMsg);

    const snapReceived = parsed.find((m) => m.type === "snapshot");
    expect(snapReceived).toBeDefined();
    expect(snapReceived?.type).toBe("snapshot");

    if (snapReceived?.type === "snapshot") {
      expect(snapReceived.snapshot.wealthSeries).toEqual(snapMsg.snapshot.wealthSeries);
    }
  });

  it("late-join replay does NOT call host.handleInbound(init) again", () => {
    const { registry } = makeRegistry();
    const init = makeInit();
    const first = new FakeSocket();
    const second = new FakeSocket();

    registry.attachInit(first, init);
    const stub = stubs[0]!;

    expect(stub.inboundLog).toHaveLength(1);

    registry.attachInit(second, init);

    expect(stub.inboundLog).toHaveLength(1);
  });
});

describe("RunRegistry — zero-socket reaping", () => {
  it("detaching the last socket → host.stop() called after grace; run removed", async () => {
    vi.useFakeTimers();
    const { registry } = makeRegistry(100);
    const socket = new FakeSocket();
    const init = makeInit();

    registry.attachInit(socket, init);
    expect(registry.runCount()).toBe(1);

    registry.detach(socket);

    expect(stubs[0]!.stopped).toBe(false);
    expect(registry.runCount()).toBe(1);

    vi.advanceTimersByTime(101);
    expect(stubs[0]!.stopped).toBe(true);
    expect(registry.runCount()).toBe(0);

    vi.useRealTimers();
  });

  it("attaching before grace fires cancels the reap", async () => {
    vi.useFakeTimers();
    const { registry } = makeRegistry(200);
    const a = new FakeSocket();
    const b = new FakeSocket();
    const init = makeInit();

    registry.attachInit(a, init);
    registry.detach(a);

    expect(stubs[0]!.stopped).toBe(false);

    registry.attachInit(b, init);

    vi.advanceTimersByTime(201);
    expect(stubs[0]!.stopped).toBe(false);
    expect(registry.runCount()).toBe(1);

    vi.useRealTimers();
  });

  it("owner-promotion: when owner leaves, next socket becomes owner and gets attach:true", () => {
    const { registry } = makeRegistry();
    const a = new FakeSocket();
    const b = new FakeSocket();
    const init = makeInit();

    registry.attachInit(a, init);
    registry.attachInit(b, init);

    registry.detach(a);

    const msgs = b.sentParsed();
    const attachMsgs = msgs.filter((m) => m.type === "attach");

    expect(attachMsgs).toHaveLength(2);
    expect(attachMsgs[0]).toEqual({ type: "attach", owner: false });
    expect(attachMsgs[1]).toEqual({ type: "attach", owner: true });
  });
});

describe("RunRegistry — double-init on one socket", () => {
  it("a socket that re-inits has its previous run reaped IMMEDIATELY, not after the grace", () => {
    vi.useFakeTimers();
    const { registry, stubs } = makeRegistry(100);
    const socket = new FakeSocket();

    registry.attachInit(socket, makeInit(1));
    const firstKey = registry.runKeyFor(makeInit(1));
    expect(registry.runCount()).toBe(1);

    registry.attachInit(socket, makeInit(2));
    const secondKey = registry.runKeyFor(makeInit(2));

    expect(registry.getRun(firstKey)).toBeUndefined();
    expect(stubs[0]!.stopped).toBe(true);
    expect(registry.getRun(secondKey)?.sockets.has(socket)).toBe(true);
    expect(registry.runCount()).toBe(1);

    vi.advanceTimersByTime(101);
    expect(registry.runCount()).toBe(1);
    expect(registry.getRun(secondKey)).toBeDefined();

    vi.useRealTimers();
  });

  it("re-init does NOT reap a run another socket is still attached to", () => {
    vi.useFakeTimers();
    const { registry, stubs } = makeRegistry(100);
    const a = new FakeSocket();
    const b = new FakeSocket();

    registry.attachInit(a, makeInit(1));
    registry.attachInit(b, makeInit(1));
    const firstKey = registry.runKeyFor(makeInit(1));
    expect(registry.getRun(firstKey)?.sockets.size).toBe(2);

    registry.attachInit(a, makeInit(2));

    expect(registry.getRun(firstKey)?.sockets.has(b)).toBe(true);
    expect(stubs[0]!.stopped).toBe(false);
    expect(registry.runCount()).toBe(2);

    vi.useRealTimers();
  });

  it("a genuinely detached socket still gets its full reconnect grace", () => {
    vi.useFakeTimers();
    const { registry, stubs } = makeRegistry(100);
    const socket = new FakeSocket();

    registry.attachInit(socket, makeInit(1));
    const key = registry.runKeyFor(makeInit(1));

    registry.detach(socket);

    expect(registry.getRun(key)).toBeDefined();
    expect(stubs[0]!.stopped).toBe(false);

    vi.advanceTimersByTime(101);
    expect(registry.getRun(key)).toBeUndefined();
    expect(stubs[0]!.stopped).toBe(true);

    vi.useRealTimers();
  });
});

describe("RunRegistry — concurrent-run cap (audit-42)", () => {
  it("refuses the run past the cap with a structured error and allocates no world", () => {
    const { registry, stubs } = makeRegistry(100, { maxRuns: 3 });
    const sockets = [new FakeSocket(), new FakeSocket(), new FakeSocket(), new FakeSocket()];

    for (let i = 0; i < 3; i++) {
      expect(registry.attachInit(sockets[i]!, makeInit(i + 1))).toBeNull();
    }
    expect(registry.runCount()).toBe(3);
    const hostsBefore = stubs.length;

    const refusal = registry.attachInit(sockets[3]!, makeInit(99));

    expect(refusal).not.toBeNull();
    expect(refusal!.code).toBe("run-limit");
    expect(registry.runCount()).toBe(3);
    expect(stubs.length).toBe(hostsBefore);
    expect(registry.getRun(registry.runKeyFor(makeInit(99)))).toBeUndefined();
  });

  it("an init LOOP with fresh clientIds cannot outgrow the cap", () => {
    const { registry } = makeRegistry(100, { maxRuns: 3 });
    let refusals = 0;

    for (let i = 0; i < 50; i++) {
      const s = new FakeSocket();
      if (registry.attachInit(s, { ...makeInit(1), clientId: `c${String(i)}` }) !== null) refusals++;
    }

    expect(registry.runCount()).toBe(3);
    expect(refusals).toBe(47);
  });

  it("attaching to an EXISTING run is never refused, even at the cap", () => {
    const { registry } = makeRegistry(100, { maxRuns: 2 });
    const a = new FakeSocket();
    const b = new FakeSocket();
    const c = new FakeSocket();

    registry.attachInit(a, makeInit(1));
    registry.attachInit(b, makeInit(2));
    expect(registry.runCount()).toBe(2);

    expect(registry.attachInit(c, makeInit(1))).toBeNull();
    expect(registry.getRun(registry.runKeyFor(makeInit(1)))?.sockets.has(c)).toBe(true);
  });

  it("a refused socket frees its slot again once a run is reaped", () => {
    vi.useFakeTimers();
    const { registry } = makeRegistry(100, { maxRuns: 1 });
    const a = new FakeSocket();
    const b = new FakeSocket();

    registry.attachInit(a, makeInit(1));
    expect(registry.attachInit(b, makeInit(2))?.code).toBe("run-limit");

    registry.detach(a);
    vi.advanceTimersByTime(101);
    expect(registry.runCount()).toBe(0);

    expect(registry.attachInit(b, makeInit(2))).toBeNull();
    expect(registry.runCount()).toBe(1);

    vi.useRealTimers();
  });
});

describe("RunRegistry — a page comes back (resume)", () => {
  const page = (): SimInitMsg => ({ ...makeInit(), clientId: "page-a" });
  const back = (): SimInitMsg => ({ ...page(), resume: true });
  const walkRight = { type: "input", moveX: "right", moveY: null, action: false, selectSlot: null } as const;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("joins the run it left, as its owner, and the run outlives the grace", () => {
    const { registry, stubs } = makeRegistry(10_000);
    const first = new FakeSocket();
    registry.attachInit(first, page());
    stubs[0]!._send(makeStaticMsg());
    stubs[0]!._send(makeSnapshotMsg(4));
    registry.detach(first);
    vi.advanceTimersByTime(9_000);

    const second = new FakeSocket();
    expect(registry.attachInit(second, back())).toBeNull();
    vi.advanceTimersByTime(60_000);

    expect(second.sentParsed().map((m) => m.type)).toEqual(["attach", "static-layer", "snapshot"]);
    expect(second.sentParsed()[0]).toEqual({ type: "attach", owner: true });
    expect(second.sentParsed()[2]).toMatchObject({ snapshot: { tick: 80 } });
    expect(stubs).toHaveLength(1);
    expect(stubs[0]!.stopped).toBe(false);
    registry.handleControl(second, walkRight);
    expect(stubs[0]!.controlLog).toEqual([walkRight]);
  });

  it("takes the run over from the page's old socket, whose late close then changes nothing", () => {
    const { registry, stubs } = makeRegistry(10_000);
    const old = new FakeSocket();
    registry.attachInit(old, page());

    const fresh = new FakeSocket();
    registry.attachInit(fresh, back());

    expect(old.closeCode).toBe(4001);
    expect(fresh.sentParsed()[0]).toEqual({ type: "attach", owner: true });
    registry.handleControl(old, { type: "pause", paused: true });
    registry.handleControl(fresh, walkRight);
    expect(stubs[0]!.controlLog).toEqual([walkRight]);

    registry.detach(old);
    vi.advanceTimersByTime(60_000);
    expect(stubs[0]!.stopped).toBe(false);
    registry.handleControl(fresh, walkRight);
    expect(stubs[0]!.controlLog).toEqual([walkRight, walkRight]);
    expect(fresh.closeCode).toBeNull();
  });

  it("counts the old socket out at once: when the page leaves for good, the run is reaped without its close", () => {
    const { registry, stubs } = makeRegistry(10_000);
    registry.attachInit(new FakeSocket(), page());
    const fresh = new FakeSocket();
    registry.attachInit(fresh, back());
    registry.detach(fresh);
    vi.advanceTimersByTime(10_000);
    expect(stubs[0]!.stopped).toBe(true);
  });

  it("drops again during the join and still finds the run, whose grace starts anew", () => {
    const { registry, stubs } = makeRegistry(10_000);
    const first = new FakeSocket();
    registry.attachInit(first, page());
    registry.detach(first);
    vi.advanceTimersByTime(8_000);

    const second = new FakeSocket();
    second.readyState = second.CLOSED;
    registry.attachInit(second, back());
    registry.detach(second);
    vi.advanceTimersByTime(8_000);

    const third = new FakeSocket();
    expect(registry.attachInit(third, back())).toBeNull();
    expect(third.sentParsed()[0]).toEqual({ type: "attach", owner: true });
    expect(stubs).toHaveLength(1);

    registry.detach(third);
    vi.advanceTimersByTime(10_000);
    expect(stubs[0]!.stopped).toBe(true);
  });

  it("is refused with run-gone when the run was reaped, and starts nothing", () => {
    const { registry, stubs } = makeRegistry(10_000);
    const first = new FakeSocket();
    registry.attachInit(first, page());
    registry.detach(first);
    vi.advanceTimersByTime(10_000);

    const late = new FakeSocket();
    expect(registry.attachInit(late, back())?.code).toBe("run-gone");
    expect(late.sent).toEqual([]);
    expect(stubs).toHaveLength(1);
    expect(registry.runCount()).toBe(0);
  });

  it("reaches no other page's run: another client id or another seed is run-gone", () => {
    const { registry } = makeRegistry();
    const owner = new FakeSocket();
    registry.attachInit(owner, page());

    expect(registry.attachInit(new FakeSocket(), { ...back(), clientId: "page-b" })?.code).toBe("run-gone");
    expect(registry.attachInit(new FakeSocket(), { ...back(), seed: 2 })?.code).toBe("run-gone");
    expect(owner.closeCode).toBeNull();
  });

  it("two pages with one client id: the second watches, and only its resume takes the run over", () => {
    const { registry, stubs } = makeRegistry();
    const a = new FakeSocket();
    const b = new FakeSocket();
    registry.attachInit(a, page());

    registry.attachInit(b, page());
    expect(b.sentParsed()[0]).toEqual({ type: "attach", owner: false });
    registry.handleControl(b, walkRight);
    expect(stubs[0]!.controlLog).toEqual([]);
    expect(a.closeCode).toBeNull();

    registry.attachInit(b, back());
    expect(b.lastParsed()).toEqual({ type: "attach", owner: true });
    expect(a.closeCode).toBe(4001);
    registry.handleControl(b, walkRight);
    expect(stubs[0]!.controlLog).toEqual([walkRight]);
    expect(stubs[0]!.stopped).toBe(false);
  });

  it("joins at the server's run limit, because it starts nothing", () => {
    const { registry } = makeRegistry(10_000, { maxRuns: 1 });
    registry.attachInit(new FakeSocket(), page());
    expect(registry.attachInit(new FakeSocket(), back())).toBeNull();
  });

  it("hears of a fault that happened while it was away", () => {
    const { registry, stubs } = makeRegistry();
    const first = new FakeSocket();
    registry.attachInit(first, page());
    registry.detach(first);
    stubs[0]!._send({ type: "fault", tick: 7, message: "boom" });

    const second = new FakeSocket();
    registry.attachInit(second, back());
    expect(second.lastParsed()).toEqual({ type: "fault", tick: 7, message: "boom" });
  });
});

describe("RunRegistry — drop-stale", () => {
  it("snapshot not sent to socket with bufferedAmount > 1 MB", () => {
    const { registry } = makeRegistry();
    const init = makeInit();
    const fast = new FakeSocket();
    const slow = new FakeSocket();
    slow.bufferedAmount = 1_100_000;

    registry.attachInit(fast, init);
    registry.attachInit(slow, init);

    const stub = stubs[0]!;
    stub._send(makeSnapshotMsg());

    const fastMsgs = fast.sentParsed().filter((m) => m.type === "snapshot");
    const slowMsgs = slow.sentParsed().filter((m) => m.type === "snapshot");
    expect(fastMsgs).toHaveLength(1);
    expect(slowMsgs).toHaveLength(0);
  });

  it("static-layer is never dropped even if bufferedAmount > 1 MB", () => {
    const { registry } = makeRegistry();
    const init = makeInit();
    const slow = new FakeSocket();
    slow.bufferedAmount = 2_000_000;

    registry.attachInit(slow, init);
    const stub = stubs[0]!;
    stub._send(makeStaticMsg());

    const staticMsgs = slow.sentParsed().filter((m) => m.type === "static-layer");
    expect(staticMsgs).toHaveLength(1);
  });
});
