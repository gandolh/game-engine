import { defineConfig, type UserConfig } from "vite";

const base = process.env.HOLLOW_BASE ?? "/";

const page: UserConfig = {
  base,
  server: {
    port: 5175,
  },
  build: {
    target: "es2022",
    sourcemap: true,
  },
};

const os: UserConfig = {
  base: "./",
  build: {
    target: "es2022",
    sourcemap: true,
    outDir: "dist/os",
    emptyOutDir: true,
    lib: {
      entry: "src/os-entry.ts",
      formats: ["es"],
      fileName: () => "hollow.mjs",
    },
  },
  worker: { format: "es" },
};

export default defineConfig(({ mode }) => (mode === "os" ? os : page));
