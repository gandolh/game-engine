import { describe, expect, it, vi } from "vitest";
import { pickSeed } from "./seed";

describe("pickSeed", () => {
  it("takes a whole-number seed from the URL", () => {
    const draw = vi.fn(() => 9);
    expect(pickSeed("?seed=42", draw)).toBe(42);
    expect(pickSeed("?seed=0", draw)).toBe(0);
    expect(pickSeed("?seed=4294967295", draw)).toBe(4294967295);
    expect(draw).not.toHaveBeenCalled();
  });

  it("falls through to draw for anything else", () => {
    for (const search of ["?seed=-1", "?seed=1.5", "?seed=abc", "?seed=4294967296", "?seed="]) {
      const draw = vi.fn(() => 77);
      expect(pickSeed(search, draw)).toBe(77);
      expect(draw).toHaveBeenCalledTimes(1);
    }
  });

  it("keeps the bench on seed 1", () => {
    const draw = vi.fn(() => 5);
    expect(pickSeed("?bench", draw)).toBe(1);
    expect(draw).not.toHaveBeenCalled();
  });

  it("draws once for an empty search and coerces to uint32", () => {
    const draw = vi.fn(() => -1);
    expect(pickSeed("", draw)).toBe(4294967295);
    expect(draw).toHaveBeenCalledTimes(1);
  });
});
