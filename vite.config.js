import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// PWA plugin is disabled while running tests (process.env.VITEST) so the
// service-worker build never interferes with unit tests.
export default defineConfig(({ mode }) => {
  const isTest = !!process.env.VITEST

  return {
    plugins: [
      !isTest &&
        VitePWA({
          registerType: 'autoUpdate',
          manifest: {
            name: '溫習音樂計時',
            short_name: '溫習計時',
            description: '個人專用離線溫習計時與音樂 App',
            lang: 'zh-HK',
            theme_color: '#6c5ce7',
            background_color: '#ffffff',
            display: 'standalone',
            orientation: 'portrait',
            start_url: '.',
            icons: [
              { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
            ]
          },
          workbox: {
            globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2,mp3}'],
            cleanupOutdatedCaches: true,
            // Allow the pixel-anime background (≈2.4 MB) to be precached.
            maximumFileSizeToCacheInBytes: 3 * 1024 * 1024
          },
          devOptions: { enabled: false }
        })
    ].filter(Boolean),

    // Relative base so the PWA works when served from a GitHub Pages
    // subpath (e.g. https://user.github.io/study-timer/) and keeps
    // service-worker + asset URLs resolving correctly offline.
    base: './',

    build: {
      target: 'es2018'
    },

    // Vitest reads this `test` block.
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./vitest.setup.js'],
      include: ['src/**/*.test.js']
    }
  }
})
