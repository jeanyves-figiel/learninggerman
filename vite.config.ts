import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

// DEV: the client runs on localhost:7443 and forwards /api to the API on 7444.
export default defineConfig({
  root: "client",
  plugins: [preact()],
  server: {
    port: 7443,
    strictPort: true,
    proxy: { "/api": "http://localhost:7444" },
  },
  build: { outDir: "../dist/client", emptyOutDir: true },
});
