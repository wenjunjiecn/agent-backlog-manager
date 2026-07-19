import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
    // In dev mode, proxy /api to the backend so the frontend can call it
    // without CORS issues (same as the production nginx reverse-proxy).
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        // SSE / long-lived connections need this
        ws: true,
      },
    },
  },
  build: {
    // Output the built SPA directly into the backend's public dir so the
    // Express server can serve it in production (no nginx needed).
    outDir: '../backend/public',
    emptyOutDir: true,
  },
})
