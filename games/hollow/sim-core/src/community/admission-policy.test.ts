import { describe, it, expect } from "vitest";
import { World, MessageBus, type SimContext } from "@engine/core";
import { makeNeed } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { NEED_BELONGING } from "../economy";
import { CommunityRegistry } from "./registry";
import { HollowTrustAccrualSystem } from "./trust-accrual-system";
import { HollowCommunitySystem } from "./crystallize-system";
import {
  admissionJoinThreshold,
  COMMUNITY_DEFAULT_ADMISSION_POLICY,
  COMMUNITY_JOIN_TRUST_THRESHOLD,
  COMMUNITY_LEAVE_TRUST_THRESHOLD,
  COMMUNITY_ADMISSION_OPEN_THRESHOLD,
  COMMUNITY_ADMISSION_CLOSED_THRESHOLD,
} from "./constants";

const TEST_TICKS_PER_DAY = 20;

function spawnAgent(world: World<HollowEntity>, gx: number, gy: number): HollowEntity & { id: number } {
  return world.spawn({
    agent: { gx, gy, moveTarget: null },
    needs: { byKind: { [NEED_BELONGING]: makeNeed({ value: 50, decayPerTick: 0 }) } },
    inventory: { goods: {} },
    intentions: { queue: [] },
    relationships: { byId: new Map() },
    communityId: null,
  } satisfies HollowEntity) as HollowEntity & { id: number };
}

function admittedUnderPolicy(admissionPolicy: number | undefined): number {
  const world = new World<HollowEntity>();
  const bus = new MessageBus();
  const registry = new CommunityRegistry();
  const trust = new HollowTrustAccrualSystem(world, { ticksPerDay: TEST_TICKS_PER_DAY });
  const community = new HollowCommunitySystem(world, registry, bus, { checkIntervalTicks: 50 });

  const founders = [0, 1, 2, 3].map(() => spawnAgent(world, 5, 5));
  const newcomers = [
    [40, 10],
    [10, 40],
  ].map(([x, y]) => spawnAgent(world, x!, y!));

  let tick = 0;
  const step = (): void => {
    const ctx: SimContext = { tick };
    trust.run(ctx);
    community.run(ctx);
    bus.flush();
    bus.notifySubscribers();
    tick++;
    for (const c of registry.all()) {
      if (admissionPolicy !== undefined) c.norms.admissionPolicy = admissionPolicy;
    }
  };

  for (let i = 0; i < 300; i++) step();
  expect(registry.all().length).toBeGreaterThan(0);
  expect(newcomers.every((n) => n.communityId === null)).toBe(true);
  expect(founders.every((f) => f.communityId !== null)).toBe(true);

  for (const n of newcomers) {
    n.agent!.gx = 5;
    n.agent!.gy = 5;
  }
  for (let i = 0; i < 900; i++) step();

  return newcomers.filter((n) => n.communityId !== null).length;
}

describe("admissionJoinThreshold — the norm→threshold dial", () => {
  it("the DEFAULT policy returns the unchanged join threshold, exactly", () => {
    expect(admissionJoinThreshold(COMMUNITY_DEFAULT_ADMISSION_POLICY)).toBe(COMMUNITY_JOIN_TRUST_THRESHOLD);
  });

  it("fully open demands the least trust, fully closed the most", () => {
    expect(admissionJoinThreshold(0)).toBe(COMMUNITY_ADMISSION_OPEN_THRESHOLD);
    expect(admissionJoinThreshold(1)).toBe(COMMUNITY_ADMISSION_CLOSED_THRESHOLD);
    expect(admissionJoinThreshold(0)).toBeLessThan(admissionJoinThreshold(1));
  });

  it("never dips below the LEAVE threshold — the hysteresis invariant", () => {
    for (let i = 0; i <= 100; i++) {
      expect(admissionJoinThreshold(i / 100)).toBeGreaterThanOrEqual(COMMUNITY_LEAVE_TRUST_THRESHOLD);
    }
  });

  it("is monotonically non-decreasing in the policy", () => {
    let prev = -Infinity;
    for (let i = 0; i <= 100; i++) {
      const v = admissionJoinThreshold(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it("clamps out-of-range policies rather than extrapolating", () => {
    expect(admissionJoinThreshold(-5)).toBe(admissionJoinThreshold(0));
    expect(admissionJoinThreshold(99)).toBe(admissionJoinThreshold(1));
  });
});

describe("the norm is BINDING: same seed, different admission rates", () => {
  it("a fully CLOSED community admits strictly fewer newcomers than a fully OPEN one", () => {
    const open = admittedUnderPolicy(0);
    const closed = admittedUnderPolicy(1);

    expect(open).toBeGreaterThan(closed);
    expect(closed).toBe(0);
  });

  it("a community that voted itself CLOSED admits fewer than one left at the default", () => {
    expect(admittedUnderPolicy(1)).toBeLessThan(admittedUnderPolicy(undefined));
  });

  it("leaving the norm at its default reproduces the pre-coupling behaviour exactly", () => {
    expect(admittedUnderPolicy(COMMUNITY_DEFAULT_ADMISSION_POLICY)).toBe(admittedUnderPolicy(undefined));
  });

  it("is deterministic — the same policy gives the same count every run", () => {
    for (const p of [0, 0.5, 1]) {
      expect(admittedUnderPolicy(p)).toBe(admittedUnderPolicy(p));
    }
  });
});
