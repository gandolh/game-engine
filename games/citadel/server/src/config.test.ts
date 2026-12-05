import { describe, expect, it } from "vitest";
import { readConfig } from "./config";

describe("the Citadel server's config", () => {
  it("listens on 8788 when PORT is missing or empty", () => {
    expect(readConfig({})).toEqual({ port: 8788 });
    expect(readConfig({ PORT: "" })).toEqual({ port: 8788 });
  });

  it("takes PORT", () => {
    expect(readConfig({ PORT: "9002" }).port).toBe(9002);
  });

  it.each(["abc", "0", "65536", "80.5", "-1"])("refuses PORT=%s", (port) => {
    expect(() => readConfig({ PORT: port })).toThrow(`PORT must be a whole number from 1 to 65535, not "${port}"`);
  });
});
