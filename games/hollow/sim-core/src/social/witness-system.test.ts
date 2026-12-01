import { describe, it, expect } from "vitest";
import { World, MessageBus, createRng } from "@engine/core";
import { makeNeed } from "@engine/core/agent";
import type { HollowEntity, Genome } from "../components";
import { NEED_WEALTH, GOOD_FOOD } from "../economy";
import { CommunityRegistry } from "../community";
import { ResourceWorld } from "../world";
import { HollowSocialActSystem } from "./act-system";
import { HollowSocialWitnessSystem } from "./witness-system";
import { RUMOR_TRUST_DELTA, RUMOR_CONNECTED_FACTOR, STEAL_WITNESS_TRUST_DELTA } from "./constants";

type Agent = HollowEntity & { id: number };

function flatGenome(): Genome {
  return {
    behavior: {},
    aptitude: { food: 0, material: 1 },
    appearance: { height: 1, build: 1, skinTone: "skin", hairTone: "hairBlack" },
  };
}

function spawnAgent(world: World<HollowEntity>, gx: number, gy: number): Agent {
  return world.spawn({
    agent: { gx, gy, moveTarget: null },
    needs: { byKind: { [NEED_WEALTH]: makeNeed({ value: 0, decayPerTick: 0 }) } },
    inventory: { goods: {} },
    fsm: { current: "ACT", enteredTick: 0 },
    beliefs: { data: {}, revision: 0 },
    intentions: { queue: [] },
    relationships: { byId: new Map() },
    communityId: null,
    genome: flatGenome(),
    skills: { byKind: { food: 0, material: 0 } },
  } satisfies HollowEntity) as Agent;
}

function makeHarness() {
  const world = new World<HollowEntity>();
  const bus = new MessageBus();
  const resources = new ResourceWorld(createRng(9), {
    foodNodeCount: 0,
    materialNodeCount: 0,
    foodNodeMaxStock: 0,
    foodNodeRegenPerTick: 0,
    materialNodeMaxStock: 0,
    materialNodeRegenPerTick: 0,
  });
  const communities = new CommunityRegistry();
  const rng = createRng(9);
  const act = new HollowSocialActSystem(
    world,
    resources,
    communities,
    bus,
    rng.fork("steal-detection"),
    rng.fork("attack"),
    rng.fork("sabotage-detection"),
    { stealDetectionProb: 1 },
  );
  const witness = new HollowSocialWitnessSystem(world, bus);
  return {
    world,
    spawn: (gx: number, gy: number) => spawnAgent(world, gx, gy),
    step(tick: number): void {
      witness.run({ tick });
      act.run({ tick });
      bus.flush();
      bus.notifySubscribers();
    },
  };
}

describe("HollowSocialWitnessSystem", () => {
  it("rumor: a nearby third party's trust-toward-target drops after the rumor propagates; a distant, unconnected agent is unaffected", () => {
    const h = makeHarness();
    const spreader = h.spawn(0, 0);
    const target = h.spawn(5, 5);
    const nearbyWitness = h.spawn(1, 1);
    const distantUnconnectedWitness = h.spawn(50, 50);
    const distantConnectedWitness = h.spawn(50, 50);
    distantConnectedWitness.relationships!.byId.set(spreader.id, 0.5);

    spreader.intentions!.queue = [{ kind: "rumor", data: { targetId: target.id }, priority: 1 }];
    h.step(0);
    h.step(1);

    expect(nearbyWitness.relationships!.byId.get(target.id)!).toBeCloseTo(0.5 - RUMOR_TRUST_DELTA, 6);
    expect(distantConnectedWitness.relationships!.byId.get(target.id)!).toBeCloseTo(
      0.5 - RUMOR_TRUST_DELTA * RUMOR_CONNECTED_FACTOR,
      6,
    );
    expect(0.5 - distantConnectedWitness.relationships!.byId.get(target.id)!).toBeLessThan(
      0.5 - nearbyWitness.relationships!.byId.get(target.id)!,
    );
    expect(distantUnconnectedWitness.relationships!.byId.get(target.id) ?? 0.5).toBe(0.5);
    expect(target.relationships!.byId.get(spreader.id) ?? 0.5).toBe(0.5);
  });

  it("steal: a detected theft's trust hit reaches a nearby witness, not just the direct victim", () => {
    const h = makeHarness();
    const thief = h.spawn(0, 0);
    const victim = h.spawn(0, 0);
    victim.inventory!.goods[GOOD_FOOD] = 10;
    const witness = h.spawn(1, 0);

    thief.intentions!.queue = [
      { kind: "steal", data: { targetId: victim.id, good: GOOD_FOOD, amount: 5 }, priority: 1 },
    ];
    h.step(0);
    expect(victim.relationships!.byId.get(thief.id)!).toBeLessThan(0.5);
    h.step(1);

    expect(witness.relationships!.byId.get(thief.id)!).toBeCloseTo(0.5 - STEAL_WITNESS_TRUST_DELTA, 6);
  });
});
