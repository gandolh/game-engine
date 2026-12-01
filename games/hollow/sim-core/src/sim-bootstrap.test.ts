import { describe, it, expect, vi } from "vitest";
import { bootstrapHollowSim } from "./sim-bootstrap";

describe("bootstrapHollowSim — empty scaffolding tick loop (chunk hollow-01)", () => {
  it("starts at tick 0 and ticks 100 times deterministically with an empty system list", () => {
    const sim = bootstrapHollowSim({ seed: 0x1a1100, ticksPerDay: 20 });
    expect(sim.getSnapshot().tick).toBe(0);

    for (let i = 0; i < 100; i++) sim.tick();

    expect(sim.getSnapshot().tick).toBe(100);
  });

  it("is deterministic: two sims with the same seed advance identically and their Rng streams match", () => {
    const a = bootstrapHollowSim({ seed: 42, ticksPerDay: 20 });
    const b = bootstrapHollowSim({ seed: 42, ticksPerDay: 20 });

    for (let i = 0; i < 50; i++) {
      a.tick();
      b.tick();
    }

    expect(a.getSnapshot().tick).toBe(b.getSnapshot().tick);
    for (let i = 0; i < 10; i++) {
      expect(a.rng.nextU32()).toBe(b.rng.nextU32());
    }
  });

  it("world and bus are freshly constructed per bootstrap call (no shared state leaks)", () => {
    const a = bootstrapHollowSim({ seed: 1, ticksPerDay: 20 });
    const b = bootstrapHollowSim({ seed: 1, ticksPerDay: 20 });
    expect(a.world).not.toBe(b.world);
    expect(a.bus).not.toBe(b.bus);
    expect(a.scheduler).not.toBe(b.scheduler);
  });
});

describe("bootstrapHollowSim — tickCount getter (chunk audit-04)", () => {
  it("equals getSnapshot().tick at tick 0, mid-run, and across day boundaries", () => {
    const sim = bootstrapHollowSim({ seed: 0x1a1100, ticksPerDay: 20 });

    expect(sim.tickCount).toBe(sim.getSnapshot().tick);
    expect(sim.tickCount).toBe(0);

    for (let i = 1; i <= 45; i++) {
      sim.tick();
      expect(sim.tickCount).toBe(sim.getSnapshot().tick);
      expect(sim.tickCount).toBe(i);
      if (i % 20 === 0) {
        expect(sim.tickCount % 20).toBe(0);
        expect(sim.getSnapshot().tick % 20).toBe(0);
      }
    }
  });

  it("never touches the Rng (reading it draws nothing, unlike Rng.fork)", () => {
    const sim = bootstrapHollowSim({ seed: 7, ticksPerDay: 20 });
    for (let i = 0; i < 10; i++) sim.tick();
    const before = sim.rng.snapshot();
    void sim.tickCount;
    void sim.tickCount;
    void sim.tickCount;
    expect(sim.rng.snapshot()).toEqual(before);
  });

  function oldTickBatch(sim: ReturnType<typeof bootstrapHollowSim>, count: number): void {
    for (let i = 0; i < count; i++) {
      sim.tick();
      const tick = sim.getSnapshot().tick;
      void tick;
    }
  }
  function newTickBatch(sim: ReturnType<typeof bootstrapHollowSim>, count: number): void {
    for (let i = 0; i < count; i++) {
      sim.tick();
      const tick = sim.tickCount;
      void tick;
    }
  }

  it("before fix: costs count+1 getSnapshot() builds per interval fire (speed 1 and speed 8)", () => {
    for (const speed of [1, 8]) {
      const sim = bootstrapHollowSim({ seed: 3, ticksPerDay: 20 });
      const spy = vi.spyOn(sim, "getSnapshot");
      oldTickBatch(sim, speed);
      sim.getSnapshot();
      expect(spy).toHaveBeenCalledTimes(speed + 1);
    }
  });

  it("after fix: costs exactly 1 getSnapshot() build per interval fire (speed 1 and speed 8)", () => {
    for (const speed of [1, 8]) {
      const sim = bootstrapHollowSim({ seed: 3, ticksPerDay: 20 });
      const spy = vi.spyOn(sim, "getSnapshot");
      newTickBatch(sim, speed);
      sim.getSnapshot();
      expect(spy).toHaveBeenCalledTimes(1);
    }
  });
});
