import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    // Node 26 has a localStorage of its own, which is undefined and hides jsdom's.
    execArgv: ["--no-experimental-webstorage"],
  },
});
