import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'KL Trip Planner',
        short_name: 'KL Planner',
        start_url: '.',
        display: 'standalone',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        icons: []
      }
    })
  ],
})
