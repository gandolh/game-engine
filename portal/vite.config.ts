import { defineConfig } from "vite";

const base = process.env.PORTAL_BASE ?? "/";

export default defineConfig({
  base,
  server: {
    port: 5177,
  },
  build: {
    target: "es2022",
    sourcemap: true,
  },
});
