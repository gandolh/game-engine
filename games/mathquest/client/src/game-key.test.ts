import { describe, expect, it } from "vitest";
import { isGameKey } from "./game-key";

describe("isGameKey", () => {
  const plain = { ctrlKey: false, altKey: false, metaKey: false };

  it("takes a plain key and leaves one held with a modifier to the browser", () => {
    expect(isGameKey(plain)).toBe(true);
    expect(isGameKey({ ...plain, ctrlKey: true })).toBe(false);
    expect(isGameKey({ ...plain, altKey: true })).toBe(false);
    expect(isGameKey({ ...plain, metaKey: true })).toBe(false);
  });
});
