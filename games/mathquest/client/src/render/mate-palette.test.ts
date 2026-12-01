import { describe, it, expect } from "vitest";
import { EDG } from "@engine/core";
import { RESURRECT64 as ENGINE_RESURRECT64 } from "@engine/core/render";
import { RESURRECT64, RESURRECT64_SET, MATE_PAL, nearestResurrect64 } from "./mate-palette";

describe("MateQuest Resurrect-64 palette", () => {
  it("re-exports the engine's Resurrect-64 list unchanged", () => {
    expect(RESURRECT64).toHaveLength(64);
    expect(new Set(RESURRECT64).size).toBe(64);
    expect(RESURRECT64).toBe(ENGINE_RESURRECT64);
  });

  it("every MATE_PAL role value is one of the 64 Resurrect-64 swatches", () => {
    for (const [name, hex] of Object.entries(MATE_PAL)) {
      expect(RESURRECT64_SET.has(hex), `MATE_PAL.${name} (${hex}) not in RESURRECT64`).toBe(true);
    }
  });

  it("MATE_PAL keys deep-equal the engine EDG keys (no role drift)", () => {
    expect(Object.keys(MATE_PAL).sort()).toEqual(Object.keys(EDG).sort());
  });

  it("nearestResurrect64 behaves", () => {
    expect(nearestResurrect64("#91db69")).toBe("#91db69");
    expect(nearestResurrect64("#91DB69")).toBe("#91db69");
    expect(nearestResurrect64("#90da68")).toBe("#91db69");
  });
});
