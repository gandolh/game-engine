import preset from "./vendor/house-style/knip.json" with { type: "json" };

export default {
  ...preset,
  ignore: [...preset.ignore, "corpus/verify/**"],
  ignoreBinaries: ["codegraph", "agent-browser"],
  ignoreDependencies: [
    "@easyops-cn/docusaurus-theme-docusaurus-search-local",
    "@easyops-cn/docusaurus-search-local",
    "@docusaurus/plugin-content-docs",
    "prism-react-renderer",
    "tsx",
    "jsdom",
    "@types/jsdom",
    "@farm/client",
    "ws",
    "domutils",
  ],
  workspaces: {
    ".": { entry: ["inspirations/fetch.mjs", "scripts/*.mjs", "scripts/*.ts", "vendor/house-style/bin/*.mjs"] },
    "engine/core": { entry: ["src/node-import-check.ts"] },
    "engine/ui": { entry: ["tools/*.ts"] },
    "engine/wasm-modules": { entry: ["build/*.mjs", "src/*.ts"] },
    "examples/library-consumer": { entry: ["smoke*.mjs"] },
    "games/hollow/client": { entry: ["src/render3d-demo.ts"] },
    "tools/citadel-sim": { entry: ["src/**/*.mts"] },
    "tools/hollow-sim": { entry: ["src/rationalizer/index.ts"] },
    "tools/image-patches": { entry: ["src/harness/main.ts"] },
    "tools/run-sim": { entry: ["src/probes/*.ts"] },
    docs: { entry: ["src/pages/*.mdx", "src/components/*.tsx"] },
  },
};
