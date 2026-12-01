import { defineConfig } from "vite";

const base = process.env.MATHQUEST_BASE ?? "/";

export default defineConfig({
  base,
  server: {
    port: 5176,
  },
  build: {
    target: "es2022",
    sourcemap: true,
  },
});
