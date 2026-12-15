import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: '/dizy-crm/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'dizy.id — CRM Workshop',
        short_name: 'dizy.id',
        description: 'CRM komunitas workshop kreatif dizy.id',
        theme_color: '#8064bd',
        background_color: '#f8f7fa',
        display: 'standalone',
        start_url: '/dizy-crm/',
        icons: [{ src: '/dizy-crm/pwa-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
    }),
  ],
})
