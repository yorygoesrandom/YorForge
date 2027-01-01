import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  build: {
    rollupOptions: {
      output: {
        // Keep shared React dependencies out of the lazy 3D chunks.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (id.includes("/src/data/") && id.endsWith(".json")) return "catalog-data";
          if (id.endsWith("/three/build/three.core.js")) return "three-core";
          if (id.endsWith("/three/build/three.module.js")) return "three-webgl";
          if (id.includes("/node_modules/@react-three/fiber/")) return "three-react";
        },
      },
    },
  },
});
