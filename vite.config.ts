import { defineConfig } from "vite";
export default defineConfig({
  base: process.env.PAGES_BASE_PATH || "/",
  worker: { format: "es" },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          pdf: ["pdf-lib"],
          preview: ["pdfjs-dist"],
          react: ["react", "react-dom"],
        },
      },
    },
  },
});
