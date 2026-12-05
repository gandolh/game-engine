import { describe, expect, it } from "vitest";
import { readConfig } from "./config";

describe("the Farm server's config", () => {
  it("listens on 8787 and lets a missing wasm through when nothing is set", () => {
    expect(readConfig({})).toEqual({ port: 8787, requireWasm: false });
  });

  it("takes PORT, and an empty PORT is the default", () => {
    expect(readConfig({ PORT: "9001" }).port).toBe(9001);
    expect(readConfig({ PORT: "" }).port).toBe(8787);
  });

  it.each(["abc", "0", "65536", "80.5", "-1"])("refuses PORT=%s", (port) => {
    expect(() => readConfig({ PORT: port })).toThrow(`PORT must be a whole number from 1 to 65535, not "${port}"`);
  });

  it("requires the pathfinder wasm in production", () => {
    expect(readConfig({ NODE_ENV: "production" }).requireWasm).toBe(true);
    expect(readConfig({ NODE_ENV: "development" }).requireWasm).toBe(false);
  });
});
