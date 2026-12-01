import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createTickPump } from "./tick-pump";

describe("createTickPump", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it("start/stop/isRunning lifecycle", () => {
    const pump = createTickPump({ hz: 20, onTick: () => {} });
    expect(pump.isRunning()).toBe(false);
    pump.start();
    expect(pump.isRunning()).toBe(true);
    pump.stop();
    expect(pump.isRunning()).toBe(false);
  });

  it("start() is idempotent — does not reset or recreate an already-running pump", () => {
    const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
    const pump = createTickPump({ hz: 20, onTick: () => {} });
    pump.start();
    pump.start();
    pump.start();
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
  });

  it("stop() before start() and double-stop are both no-ops", () => {
    const clearIntervalSpy = vi.spyOn(globalThis, "clearInterval");
    const pump = createTickPump({ hz: 20, onTick: () => {} });
    pump.stop();
    expect(clearIntervalSpy).not.toHaveBeenCalled();
    pump.start();
    pump.stop();
    pump.stop();
    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
  });

  it("fires at the fixed period derived from hz", () => {
    let fires = 0;
    const pump = createTickPump({ hz: 20, onTick: () => {}, onFire: () => fires++ });
    pump.start();
    vi.advanceTimersByTime(50);
    expect(fires).toBe(1);
    vi.advanceTimersByTime(150);
    expect(fires).toBe(4);
    pump.stop();
  });

  it("batch size equals the current getBatchSize() value — one onTick call per logical tick", () => {
    let speed = 3;
    const ticks: number[] = [];
    const pump = createTickPump({
      hz: 20,
      getBatchSize: () => speed,
      onTick: () => ticks.push(1),
    });
    pump.start();
    vi.advanceTimersByTime(50);
    expect(ticks.length).toBe(3);

    speed = 7;
    vi.advanceTimersByTime(50);
    expect(ticks.length).toBe(3 + 7);
    pump.stop();
  });

  it("onFire receives the exact ticksThisFire, including 0 for a caller-modeled paused fire", () => {
    let batchSize = 0;
    const fires: number[] = [];
    const pump = createTickPump({
      hz: 20,
      getBatchSize: () => batchSize,
      onTick: () => {},
      onFire: (n) => fires.push(n),
    });
    pump.start();
    vi.advanceTimersByTime(50);
    expect(fires).toEqual([0]);

    batchSize = 5;
    vi.advanceTimersByTime(50);
    expect(fires).toEqual([0, 5]);
    pump.stop();
  });

  it("fixed period is NOT re-periodized when the batch size (speed) changes", () => {
    let speed = 1;
    let fires = 0;
    const pump = createTickPump({ hz: 20, getBatchSize: () => speed, onTick: () => {}, onFire: () => fires++ });
    pump.start();

    speed = 1;
    vi.advanceTimersByTime(100);
    speed = 8;
    vi.advanceTimersByTime(200);
    speed = 2;
    vi.advanceTimersByTime(200);
    expect(fires).toBe(10);
    pump.stop();
  });

  it("a speed change does not tear down/recreate the timer (no extra setInterval/clearInterval calls)", () => {
    const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
    const clearIntervalSpy = vi.spyOn(globalThis, "clearInterval");
    let speed = 1;
    const pump = createTickPump({ hz: 20, getBatchSize: () => speed, onTick: () => {} });
    pump.start();
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    speed = 4;
    vi.advanceTimersByTime(50);
    speed = 1;
    vi.advanceTimersByTime(50);
    speed = 16;
    vi.advanceTimersByTime(50);

    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
    expect(clearIntervalSpy).not.toHaveBeenCalled();
    pump.stop();
    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
  });

  it("batch overrun caps the batch and drops debt — never scales ticks by elapsed wall-clock time", () => {
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    let ticks = 0;
    const pump = createTickPump({ hz: 20, getBatchSize: () => 3, onTick: () => ticks++ });
    pump.start();

    nowSpy.mockReturnValue(1_000_000 + 60_000);
    vi.advanceTimersByTime(50);
    expect(ticks).toBe(3);

    vi.advanceTimersByTime(50);
    expect(ticks).toBe(6);
    pump.stop();
    nowSpy.mockRestore();
  });

  it("a fire whose onTick calls run long does not inflate the NEXT fire's batch", () => {
    const ticks: number[] = [];
    let fireIndex = 0;
    const pump = createTickPump({
      hz: 20,
      getBatchSize: () => 2,
      onTick: () => ticks.push(fireIndex),
      onFire: () => {
        fireIndex++;
      },
    });
    pump.start();
    vi.advanceTimersByTime(500);
    expect(ticks.length).toBe(10 * 2);
    pump.stop();
  });

  it("clamps a fractional or negative getBatchSize() to a non-negative integer", () => {
    let raw = -3.7;
    const ticks: number[] = [];
    const pump = createTickPump({ hz: 20, getBatchSize: () => raw, onTick: () => ticks.push(1) });
    pump.start();
    vi.advanceTimersByTime(50);
    expect(ticks.length).toBe(0);

    raw = 2.9;
    vi.advanceTimersByTime(50);
    expect(ticks.length).toBe(2);
    pump.stop();
  });

  it("defaults getBatchSize to a constant 1 when omitted", () => {
    const ticks: number[] = [];
    const pump = createTickPump({ hz: 20, onTick: () => ticks.push(1) });
    pump.start();
    vi.advanceTimersByTime(150);
    expect(ticks.length).toBe(3);
    pump.stop();
  });

  it("throws for a non-positive hz", () => {
    expect(() => createTickPump({ hz: 0, onTick: () => {} })).toThrow();
    expect(() => createTickPump({ hz: -5, onTick: () => {} })).toThrow();
  });
});
