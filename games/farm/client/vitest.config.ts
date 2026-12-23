import { defineConfig } from "vitest/config";

const DOM_FILES = [
  "src/ui/canvas/home-screen.test.ts",
  "src/ui/canvas/hotbar.test.ts",
  "src/ui/canvas/inventory.test.ts",
  "src/ui/canvas/ui-host.test.ts",
  "src/net/sim-client/client.visibility.test.ts",
  "src/net/sim-client/client.fault.test.ts",
  "src/net/sim-client/client.connection.test.ts",
  "src/main/juice.test.ts",
  "src/main/audio.test.ts",
  "src/main/bench.test.ts",
  "src/main/connection-banner.test.ts",
  "src/main/restart.test.ts",
];

export default defineConfig({
  test: {
    maxWorkers: 4,
    minWorkers: 1,
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: DOM_FILES,
        },
      },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          // Node 26 has a localStorage of its own, which is undefined and hides jsdom's.
          execArgv: ["--no-experimental-webstorage"],
          include: DOM_FILES,
        },
      },
    ],
  },
});
