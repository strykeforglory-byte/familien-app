import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

const demo = Boolean(process.env.VITE_DEMO)

// Served from https://<user>.github.io/familien-app/
export default defineConfig({
  base: '/familien-app/',
  // The demo is a single HTML file without service worker.
  build: demo ? { outDir: 'dist-demo' } : {},
  plugins: [
    react(),
    VitePWA({
      disable: demo,
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      workbox: { importScripts: ['push-sw.js'], globIgnores: ['push-sw.js'], globPatterns: ['**/*.{js,css,html,woff2}'] },
      manifest: {
        lang: 'de',
        name: 'Familien-App',
        short_name: 'Familie',
        description: 'Kalender, Aufgaben, Wochenplan und Einkaufsliste',
        theme_color: '#14532d',
        background_color: '#14532d',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
    ...(demo ? [viteSingleFile()] : []),
  ],
})
