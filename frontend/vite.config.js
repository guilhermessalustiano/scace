import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'


// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  server: {
    proxy: {
      // No Docker (compose.dev.yaml) aponta para http://backend:3001
      '/api': process.env.API_PROXY_TARGET || 'http://localhost:3001'
    },
    watch: {
      // Polling para detectar mudanças em volumes montados no Docker
      usePolling: process.env.VITE_USE_POLLING === 'true',
    },
  }
})

