// @vitest-environment node
import { describe, it, expect } from "vitest";
import { safeLocalStorage } from "./storage";

describe("safeLocalStorage (no window)", () => {
  it("returns null instead of throwing when window is undefined", () => {
    expect(typeof window).toBe("undefined");
    expect(() => safeLocalStorage()).not.toThrow();
    expect(safeLocalStorage()).toBeNull();
  });
});
