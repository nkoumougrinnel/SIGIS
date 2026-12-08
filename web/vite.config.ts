import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// En développement (npm run dev), /api est relayé vers Django comme le fait nginx.
const cibleApi = process.env.VITE_PROXY_API ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  server: {
    host: true,
    proxy: { "/api": { target: cibleApi, changeOrigin: true } },
  },
});
