import { defineConfig } from "vite";

export default defineConfig({
  publicDir: "harness/public",
  server: { port: 5180, fs: { allow: ["../.."] } },
});
