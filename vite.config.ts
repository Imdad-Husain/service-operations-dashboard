import tailwind from "@tailwindcss/vite";
import { defineConfig } from "vite";
export default defineConfig({
  root: "client",
  plugins: [tailwind()],
  server: {
    proxy: { "/api": "http://127.0.0.1:" + (process.env.PORT || 3100) },
  },
  build: {
    outDir: "../dist/client",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: { charts: ["recharts"] },
      },
    },
  },
});
