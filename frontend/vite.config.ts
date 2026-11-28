import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig(({ mode }) => ({
  // GitHub Pages serves the site from /<repo>/, so the demo build needs that
  // prefix. A normal dev or self-hosted build stays at the root.
  base: process.env.VITE_BASE ?? (mode === 'demo' ? '/oona/' : '/'),
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: {
    port: 5173,
    // the API runs separately; proxying keeps the frontend origin-clean
    proxy: { '/api': { target: 'http://localhost:8000', changeOrigin: true } },
  },
}))
