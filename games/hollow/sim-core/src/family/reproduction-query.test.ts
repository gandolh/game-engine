import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { World, createRng } from "@engine/core";
import type { HollowEntity } from "../components";
import { spawnPopulation } from "../population";
import { LineageRegistry } from "../lineage";

const SRC = readFileSync(fileURLToPath(new URL("./reproduction-system.ts", import.meta.url)), "utf8");

function queryKeys(): string[] {
  const at = SRC.indexOf("this.world.query(");
  expect(at, "reproduction-system.ts no longer calls this.world.query(...)").toBeGreaterThan(-1);
  const call = SRC.slice(at, SRC.indexOf(")", at));
  return [...call.matchAll(/"([a-zA-Z]+)"/g)].map((m) => m[1]!);
}

describe("the reproduction query names only components the system reads", () => {
  it("still queries a non-trivial component set (tripwire)", () => {
    expect(queryKeys().length).toBeGreaterThan(3);
  });

  it("every queried component is actually dereferenced somewhere in the file", () => {
    const body = SRC.slice(SRC.indexOf("export class"));
    const unread = queryKeys().filter((k) => {
      const used = new RegExp(`\\.${k}\\b`).test(body) || new RegExp(`\\b${k}:`).test(body);
      return !used;
    });
    expect(
      unread,
      unread.length
        ? `\nreproduction-system.ts REQUIRES component(s) it never reads: ${unread.join(", ")}.\n` +
            `An agent spawned without one is silently sterile — it just never appears in the query.\n` +
            `Either read it, or drop it from the query.\n`
        : "",
    ).toEqual([]);
  });

  it("does not require `ownership` — the component is gone (audit-56)", () => {
    expect(queryKeys()).not.toContain("ownership");
    expect(SRC).not.toContain("ownerId");
  });
});

describe("every agent a real spawn path produces is reproduction-eligible", () => {
  it("spawnPopulation's agents all satisfy the reproduction query", () => {
    const world = new World<HollowEntity>();
    spawnPopulation(world, createRng(11), { population: 12, lineage: new LineageRegistry() });

    const all = [...world.query("agent")];
    const eligible = [...world.query(...(queryKeys() as ["agent"]))];

    expect(all.length).toBe(12);
    expect(eligible.length).toBe(all.length);
  });

  it("an agent is NOT silently dropped for lacking a component nobody reads", () => {
    const world = new World<HollowEntity>();
    spawnPopulation(world, createRng(3), { population: 1, lineage: new LineageRegistry() });
    const [template] = [...world.query("agent")];
    expect(template).toBeDefined();

    const minimal: Record<string, unknown> = {};
    for (const k of queryKeys()) {
      minimal[k] = (template as unknown as Record<string, unknown>)[k];
    }
    const spawned = world.spawn(minimal);

    const eligible = [...world.query(...(queryKeys() as ["agent"]))];
    expect(eligible.some((e) => e.id === spawned.id)).toBe(true);
  });
});
