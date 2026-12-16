import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// Sur GitHub Pages, l'app est servie sous /lesdeliresdaurelie/.
// En local, BASE_PATH n'est pas défini et l'app est servie à la racine.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: "Les délires d'Aurélie",
        short_name: 'Aurélie',
        description: "L'application des délires d'Aurélie",
        lang: 'fr',
        theme_color: '#c2185b',
        background_color: '#f4f5f9',
        display: 'standalone',
        start_url: base,
        scope: base,
        // Sur Android, l'app installée apparaît dans le menu « Partager » (Instagram, Pinterest…).
        share_target: {
          action: base,
          method: 'GET',
          params: { title: 'share-title', text: 'share-text', url: 'share-url' },
        },
        // Appui long sur l'icône de l'app : accès direct à l'ajout d'une dépense.
        shortcuts: [
          {
            name: 'Ajouter une dépense',
            short_name: 'Dépense',
            url: `${base}#depenses/new`,
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,webmanifest,wasm}'],
        // Le lecteur PDF et la 3D (lecteur IFC) pèsent plusieurs Mo : on les accepte dans le cache pour qu'ils marchent hors ligne.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        // La reconnaissance de texte (≈ 8 Mo) n'est pas préchargée : elle est mise en cache à sa première utilisation.
        globIgnores: ['ocr/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/ocr/'),
            handler: 'CacheFirst',
            options: { cacheName: 'ocr', expiration: { maxEntries: 10 } },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
  },
})
