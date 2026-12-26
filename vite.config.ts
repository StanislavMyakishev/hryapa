import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  build: {
    modulePreload: false,
    rollupOptions: {
      output: {
        manualChunks: {
          engine: ["three", "three/examples/jsm/utils/BufferGeometryUtils.js"],
        },
      },
    },
  },
});
