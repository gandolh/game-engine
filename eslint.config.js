import { houseStyle } from "./vendor/house-style/eslint.config.js";

const SCRIPTS = [
  "scripts",
  "engine/core/scripts",
  "engine/ui/scripts",
  "portal/scripts",
  "examples",
  "tools/*/src",
  "tools/world-preview",
];

export default [
  ...houseStyle({
    root: import.meta.dirname,
    scripts: SCRIPTS,
    console: ["games/*/server/src/index.ts"],
    assertFunctionNames: [
      "expect",
      "expectTypeOf",
      "expectMatClose",
      "assertAscending",
      "assertFitsViewport",
      "assertNoWallCrossing",
      "verifyProblem",
    ],
    defaultExports: ["games/farm/atlas-recipes/src/**", "games/mathquest/atlas-recipes/src/assets/**"],
    untyped: ["engine/ui/tools/**", "portal/scripts/**", "scripts/*.ts"],
    ignores: [
      "docs/**",
      "engine/wasm-modules/**",
      "engine/ui/vendor/**",
      "engine/ui/src/text/glyphs/unscii8.ts",
      "engine/ui/src/text/glyphs/unscii16.ts",
      "**/public/**",
      "**/*.d.ts",
      "corpus/**",
      "inspirations/**",
      ".turbo/**",
    ],
  }),
  {
    name: "game-engine/tests-non-null",
    files: [
      "**/*.test.{ts,tsx,mts,cts}",
      "**/*.spec.{ts,tsx,mts,cts}",
      "**/*-spec.{ts,tsx,mts,cts}",
      "**/{test,tests,__tests__,testing,e2e}/**",
    ],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
  {
    name: "game-engine/rules",
    files: ["**/*.{ts,tsx,js,mjs,cjs}"],
    rules: {
      "@typescript-eslint/no-unused-vars": "off",
      "no-warning-comments": ["error", { terms: ["todo:", "fixme", "xxx"], location: "start" }],
    },
  },
  {
    name: "game-engine/console",
    files: ["**/*.{ts,tsx,js,mjs,cjs}"],
    ignores: [...SCRIPTS.map((dir) => `${dir}/**`), "games/*/server/src/index.ts", "engine/ui/tools/**"],
    rules: { "no-console": ["error", { allow: ["warn", "error"] }] },
  },
  {
    name: "game-engine/tools",
    files: ["engine/ui/tools/**"],
    rules: { "no-console": "off", "n/no-process-env": "off" },
  },
];
