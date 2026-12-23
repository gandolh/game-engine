import { describe, expect, it } from "vitest";
import { isGameKey, isLanguageKey } from "./game-key";

describe("isGameKey", () => {
  const plain = { ctrlKey: false, altKey: false, metaKey: false };

  it("takes a plain key and leaves one held with a modifier to the browser", () => {
    expect(isGameKey(plain)).toBe(true);
    expect(isGameKey({ ...plain, ctrlKey: true })).toBe(false);
    expect(isGameKey({ ...plain, altKey: true })).toBe(false);
    expect(isGameKey({ ...plain, metaKey: true })).toBe(false);
  });
});

describe("isLanguageKey", () => {
  it("takes L, in either case, while the map shows", () => {
    expect(isLanguageKey("l", "map")).toBe(true);
    expect(isLanguageKey("L", "map")).toBe(true);
    expect(isLanguageKey("m", "map")).toBe(false);
  });

  it("leaves L alone in a fight, on the other screens and before the first snapshot", () => {
    expect(isLanguageKey("l", "combat")).toBe(false);
    expect(isLanguageKey("l", "choose_class")).toBe(false);
    expect(isLanguageKey("l", "loot")).toBe(false);
    expect(isLanguageKey("l", undefined)).toBe(false);
  });
});
