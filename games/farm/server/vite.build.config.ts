import { defineConfig } from "vite";

export default defineConfig({
  envDir: false,
  publicDir: false,
  build: {
    ssr: "src/index.ts",
    outDir: "dist",
    emptyOutDir: true,
    target: "node24",
    minify: false,
    sourcemap: false,
    rolldownOptions: {
      output: { entryFileNames: "index.mjs" },
    },
  },
  ssr: { noExternal: true },
});
